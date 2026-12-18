// @ts-nocheck
/**
 * Small wrapper around Amazon's Vega build of Shaka Player, for live HLS.
 *
 * Based on the Shaka integration in Amazon's vega-video-sample (MIT-0).
 * `npm install` runs shaka-setup/, which builds Shaka and copies
 * ./dist and ../polyfills next to this file.
 */
import { HTMLMediaElement } from '@amazon-devices/react-native-w3cmedia/dist/headless';
import shaka from './dist/shaka-player.compiled';

import Document from '../polyfills/DocumentPolyfill';
import DOMParserPolyfill from '../polyfills/DOMParserPolyfill';
import Element from '../polyfills/ElementPolyfill';
import MiscPolyfill from '../polyfills/MiscPolyfill';
import TextDecoderPolyfill from '../polyfills/TextDecoderPolyfill';
import W3CMediaPolyfill from '../polyfills/W3CMediaPolyfill';

Document.install();
Element.install();
TextDecoderPolyfill.install();
W3CMediaPolyfill.install();
MiscPolyfill.install();
DOMParserPolyfill.install();

let schemesRegistered = false;

function registerNetworking() {
  if (schemesRegistered) {
    return;
  }
  shaka.polyfill.installAll();
  shaka.net.NetworkingEngine.unregisterScheme('http');
  shaka.net.NetworkingEngine.unregisterScheme('https');
  for (const scheme of ['http', 'https']) {
    shaka.net.NetworkingEngine.registerScheme(
      scheme,
      shaka.net.HttpFetchPlugin.parse,
      shaka.net.NetworkingEngine.PluginPriority.APPLICATION,
      true,
    );
  }
  schemesRegistered = true;
}

function describeError(error: any): string {
  if (!error) {
    return 'Unknown playback error';
  }
  const code = error.code;
  // Shaka error categories: 1 = network, 4 = manifest, 3 = media, 6 = DRM
  switch (error.category) {
    case 1:
      return `This channel is offline or not reachable (network error ${code}).`;
    case 4:
      return `This channel's stream could not be read (manifest error ${code}).`;
    case 3:
      return `This stream format is not supported on this device (media error ${code}).`;
    case 6:
      return `This channel is DRM-protected and cannot be played (error ${code}).`;
    default:
      return `Playback failed (error ${code ?? error.message ?? 'unknown'}).`;
  }
}

export class ShakaPlayer {
  private player: shaka.Player | null = null;
  private readonly mediaElement: HTMLMediaElement;

  constructor(mediaElement: HTMLMediaElement) {
    this.mediaElement = mediaElement;
  }

  async load(
    uri: string,
    headers: Record<string, string>,
    onError: (message: string) => void,
    options: { hlsSequenceMode?: boolean } = {},
  ): Promise<void> {
    registerNetworking();

    this.player = new shaka.Player(this.mediaElement);

    this.player.addEventListener('error', (event: any) => {
      onError(describeError(event?.detail));
    });

    const headerEntries = Object.entries(headers ?? {});
    if (headerEntries.length > 0) {
      this.player.getNetworkingEngine().registerRequestFilter((_type, request) => {
        for (const [key, value] of headerEntries) {
          request.headers[key] = value;
        }
      });
    }

    this.player.configure({
      streaming: {
        lowLatencyMode: false,
        rebufferingGoal: 2,
        bufferingGoal: 10,
        retryParameters: { maxAttempts: 3, timeout: 15000 },
      },
      manifest: {
        // Off as in Amazon's Vega sample; on for streams with separate .aac audio files
        hls: { sequenceMode: options.hlsSequenceMode ?? false },
        retryParameters: { maxAttempts: 2, timeout: 15000 },
      },
      abr: {
        enabled: true,
        // The Fire TV Stick HD outputs 1080p at most
        restrictions: { maxWidth: 1920, maxHeight: 1080 },
      },
    });

    try {
      // Addresses like .../playlist.php don't say what they are: treat them as HLS
      const path = uri.split('?')[0].toLowerCase();
      const known = path.endsWith('.m3u8') || path.endsWith('.mpd');
      await this.player.load(uri, null, known ? undefined : 'application/x-mpegurl');
    } catch (error) {
      onError(describeError(error));
    }
  }

  unload(): void {
    if (!this.player) {
      return;
    }
    try {
      this.player.detach();
      this.player.destroy();
    } catch (e) {
      console.warn('[ShakaPlayer] unload failed', e);
    }
    this.player = null;
  }
}
