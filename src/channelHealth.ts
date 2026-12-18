import { useSyncExternalStore } from 'react';
import { Channel } from './m3u';
import { livePlayer } from './player/LivePlayer';

/**
 * Checks in the background which channels are offline, so their tiles can say so
 * before you wait for them. Kept light for the Fire TV Stick:
 *  - only the stream address is asked for; the connection is closed as soon as the
 *    server answers (no video is downloaded or decoded),
 *  - at most 2 checks at a time, with a short pause between them,
 *  - paused while a video is starting, so it never slows down playback,
 *  - each result is remembered for 15 minutes.
 */
const MAX_PARALLEL = 2;
const TIMEOUT_MS = 8000;
const PAUSE_BETWEEN_MS = 250;
const REMEMBER_MS = 15 * 60 * 1000;

type Health = 'online' | 'offline';

interface Result {
  health: Health;
  at: number;
}

class ChannelHealthChecker {
  private results = new Map<string, Result>();
  private queue: Channel[] = [];
  private running = 0;
  private version = 0;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = () => this.version;

  /** 'offline' only when a recent check (or a failed preview) found the channel not working. */
  get(channel: Channel): Health | undefined {
    const r = this.results.get(channel.url);
    return r && Date.now() - r.at < REMEMBER_MS ? r.health : undefined;
  }

  /** Record what actually happened when the channel was played. */
  report(channel: Channel, health: Health) {
    if (this.results.get(channel.url)?.health !== health) {
      this.results.set(channel.url, { health, at: Date.now() });
      this.changed();
    } else {
      this.results.set(channel.url, { health, at: Date.now() });
    }
  }

  /** Check these channels, in this order (replaces the previous list, e.g. on category change). */
  check(channels: Channel[]) {
    this.queue = channels.filter((c) => !c.youtubeChannelId && this.get(c) === undefined);
    for (let i = this.running; i < MAX_PARALLEL; i++) {
      this.next();
    }
  }

  /** Stop checking (e.g. when the channel list closes). */
  stop() {
    this.queue = [];
  }

  private next() {
    // Leave the network and the processor to the video while it starts
    if (livePlayer.getState().status === 'loading') {
      this.running++;
      setTimeout(() => {
        this.running--;
        this.next();
      }, 1000);
      return;
    }
    const channel = this.queue.shift();
    if (!channel) {
      return;
    }
    if (this.get(channel) !== undefined) {
      this.next();
      return;
    }
    this.running++;
    probe(channel).then((health) => {
      this.results.set(channel.url, { health, at: Date.now() });
      if (health === 'offline') {
        console.info(`[health] offline: ${channel.name}`);
        this.changed();
      }
      setTimeout(() => {
        this.running--;
        this.next();
      }, PAUSE_BETWEEN_MS);
    });
  }

  private changed() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
}

/** Asks the stream's server for the stream and hangs up as soon as it answers. */
function probe(channel: Channel): Promise<Health> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let done = false;
    const finish = (health: Health) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve(health);
        xhr.abort();
      }
    };
    const timer = setTimeout(() => finish('offline'), TIMEOUT_MS);
    xhr.onreadystatechange = () => {
      if (xhr.readyState >= 2 && xhr.status > 0) {
        finish(xhr.status < 400 ? 'online' : 'offline');
      }
    };
    xhr.onerror = () => finish('offline');
    try {
      xhr.open('GET', channel.url);
      for (const [name, value] of Object.entries(channel.headers)) {
        xhr.setRequestHeader(name, value);
      }
      xhr.send();
    } catch {
      finish('offline');
    }
  });
}

export const channelHealth = new ChannelHealthChecker();

/** Re-renders when a channel is found offline. */
export function useChannelHealthVersion(): number {
  return useSyncExternalStore(channelHealth.subscribe, channelHealth.getVersion);
}
