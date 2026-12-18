import { VideoPlayer } from '@amazon-devices/react-native-w3cmedia';
import { STREAM_START_TIMEOUT_MS } from '../config';
import { Channel } from '../m3u';
import { ShakaPlayer } from '../w3cmedia/shakaplayer/ShakaPlayer';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'error';

export interface PlayerState {
  channel: Channel | null;
  status: PlayerStatus;
  error: string | null;
  paused: boolean;
}

const IDLE: PlayerState = { channel: null, status: 'idle', error: null, paused: false };

/**
 * One shared live player for the whole app.
 *
 * The stream lives here, independent of any screen. Screens only decide WHERE the
 * picture is shown by mounting a <VideoSurface/> (inside a channel tile for the
 * preview, or full screen). Moving from tile to full screen therefore keeps the
 * same stream playing instead of reloading it.
 */
class LivePlayer {
  private video: VideoPlayer | null = null;
  private shaka: ShakaPlayer | null = null;
  private videoReady = false;
  private surface: string | null = null;
  private generation = 0;
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private state: PlayerState = IDLE;
  private listeners = new Set<() => void>();

  // ---- state subscription (used by useLivePlayerState) -----------------

  getState = (): PlayerState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private setState(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  // ---- playback ---------------------------------------------------------

  /**
   * Starts playing a channel. Does nothing if that channel is already the current one,
   * unless `retry` is set and it previously failed.
   */
  async play(channel: Channel, options: { retry?: boolean } = {}): Promise<void> {
    if (this.state.channel?.id === channel.id && !(options.retry && this.state.status === 'error')) {
      return;
    }
    this.stop();
    const gen = this.generation;
    this.setState({ channel, status: 'loading', error: null, paused: false });

    const video = new VideoPlayer();
    this.video = video;
    try {
      await video.initialize();
    } catch (e) {
      console.error('[LivePlayer] initialize failed', e);
      if (gen === this.generation) {
        this.video = null;
        this.fail('The video player could not start.');
      }
      return;
    }

    // The user moved on while we were initializing: throw this player away.
    if (gen !== this.generation) {
      safely(() => video.deinitializeSync(1500));
      return;
    }

    this.videoReady = true;
    video.autoplay = false;
    video.addEventListener('playing', this.onPlaying);
    video.addEventListener('waiting', this.onWaiting);
    video.addEventListener('error', this.onVideoError);

    if (this.surface) {
      video.setSurfaceHandle(this.surface);
    }

    const shaka = new ShakaPlayer(video as any);
    this.shaka = shaka;
    shaka.load(
      channel.url,
      channel.headers,
      (message: string) => {
        if (gen === this.generation) {
          this.fail(message);
        }
      },
      { hlsSequenceMode: channel.hlsSequenceMode },
    );

    this.startTimer = setTimeout(() => {
      if (gen === this.generation && this.state.status === 'loading') {
        this.fail('This channel is taking too long to start. It may be offline.');
      }
    }, STREAM_START_TIMEOUT_MS);

    this.maybePlay();
  }

  /** Stops playback and releases the player. */
  stop(): void {
    this.generation++;
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    const video = this.video;
    const shaka = this.shaka;
    const wasReady = this.videoReady;
    this.video = null;
    this.shaka = null;
    this.videoReady = false;

    if (video && wasReady) {
      safely(() => video.pause());
      video.removeEventListener('playing', this.onPlaying);
      video.removeEventListener('waiting', this.onWaiting);
      video.removeEventListener('error', this.onVideoError);
      safely(() => shaka?.unload());
      if (this.surface) {
        safely(() => video.clearSurfaceHandle(this.surface as string));
        // A cleared surface can't be reused by the next player: screens remount
        // their <VideoSurface/> per channel, which attaches a fresh one.
        this.surface = null;
      }
      // Synchronous so the next channel can start immediately
      safely(() => video.deinitializeSync(1500));
    }
    if (this.state !== IDLE) {
      this.setState(IDLE);
    }
  }

  togglePause(): void {
    const video = this.video;
    if (!video || !this.videoReady) {
      return;
    }
    if (this.state.paused) {
      this.setState({ paused: false });
      video.play();
    } else {
      this.setState({ paused: true });
      video.pause();
    }
  }

  // ---- surfaces (where the picture is drawn) ----------------------------

  attachSurface(handle: string): void {
    this.surface = handle;
    if (this.video && this.videoReady) {
      this.video.setSurfaceHandle(handle);
      this.maybePlay();
    }
  }

  detachSurface(handle: string): void {
    if (this.surface !== handle) {
      return;
    }
    if (this.video && this.videoReady) {
      safely(() => this.video?.clearSurfaceHandle(handle));
    }
    this.surface = null;
  }

  // ---- internals ----------------------------------------------------------

  private maybePlay() {
    if (this.video && this.videoReady && this.surface && !this.state.paused) {
      this.video.play();
    }
  }

  private fail(message: string) {
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    console.info(`[LivePlayer] ${this.state.channel?.name}: failed (${message})`);
    this.setState({ status: 'error', error: message });
  }

  private onPlaying = () => {
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    if (this.state.status !== 'playing') {
      console.info(`[LivePlayer] ${this.state.channel?.name}: playing`);
    }
    this.setState({ status: 'playing', error: null });
  };

  private onWaiting = () => {
    if (this.state.status === 'playing') {
      this.setState({ status: 'loading' });
    }
  };

  private onVideoError = () => {
    this.fail('This channel could not be played. It may be offline right now.');
  };
}

function safely(fn: () => void) {
  try {
    fn();
  } catch (e) {
    console.warn('[LivePlayer]', e);
  }
}

export const livePlayer = new LivePlayer();
