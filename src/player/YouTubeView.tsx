import { WebView } from '@amazon-devices/webview';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { DIRECT_PLAYER, STREAM_START_TIMEOUT_MS } from '../config';
import { COLORS } from '../theme';
import { youtubePlayerUrl } from '../youtube';
import { s } from '../scale';
import { DIRECT_PLAYER_SCRIPT, directPlayerUrl } from './directPlayer';

export interface YouTubeViewHandle {
  /** Skip the ad that is showing (direct player only). */
  skipAd(): void;
}

/** An ad is showing (showing) and whether YouTube offers its Skip button yet (skippable). */
export interface AdInfo {
  showing: boolean;
  skippable: boolean;
}

interface Props {
  channelId: string;
  style?: StyleProp<ViewStyle>;
  /** Smaller text for the tile preview. */
  compact?: boolean;
  /** An ad started or ended. */
  onAd?: (ad: AdInfo) => void;
}

type Status = 'loading' | 'playing' | 'error';

/**
 * Plays a YouTube channel's live stream. YouTube's player only works inside a real
 * website, so this opens the SanLive player page (youtube-player/index.html, hosted
 * on GitHub Pages), which embeds YouTube's official player and reports back
 * {state: 'playing'} or {error}.
 * First it tries the direct player (YouTube's own page with the app's ad blocker inside,
 * see directPlayer.ts); if YouTube refuses that before the stream starts, it uses the page.
 * The web view never takes remote focus, so ▲/▼, ☰ and Back keep working in the app.
 */
export const YouTubeView = forwardRef<YouTubeViewHandle, Props>(function YouTubeView(
  { channelId, style, compact, onAd },
  ref,
) {
  const uri = youtubePlayerUrl(channelId);
  const web = useRef<any>(null);
  const [direct, setDirect] = useState(DIRECT_PLAYER);
  const playing = useRef(false);

  useImperativeHandle(ref, () => ({
    skipAd: () => web.current?.injectJavaScript('try { window.sl && window.sl.skipAd(); } catch (e) {} true;'),
  }));

  // Give the direct player a while to start, then use the page instead
  useEffect(() => {
    if (!direct) {
      return;
    }
    const t = setTimeout(() => {
      if (!playing.current) {
        console.info(`[YouTubeView] ${channelId}: direct player did not start, using the player page`);
        setDirect(false);
      }
    }, DIRECT_START_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [direct, channelId]);

  const fallBack = () => {
    onAd?.({ showing: false, skippable: false });
    setDirect(false);
  };
  const [status, setStatus] = useState<Status>(uri ? 'loading' : 'error');
  const [error, setError] = useState<string | null>(
    uri ? null : 'Player page not set up yet (see youtube-player/SETUP.md)',
  );

  // Give up if YouTube never starts
  useEffect(() => {
    if (status !== 'loading') {
      return;
    }
    const timer = setTimeout(() => {
      setError('YouTube did not start. Check the internet connection.');
      setStatus('error');
    }, STREAM_START_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [status, direct]); // starts again when the app falls back to the player page

  const onMessage = (event: any) => {
    try {
      const msg = JSON.parse(event?.nativeEvent?.data ?? '{}');
      if (msg.type === 'ad') {
        onAd?.({ showing: !!msg.showing, skippable: !!msg.skippable });
      } else if (msg.type === 'hello') {
        console.info(`[YouTubeView] ${channelId}: direct player running on ${msg.url}`);
      } else if (msg.error && msg.direct && !playing.current) {
        console.info(`[YouTubeView] ${channelId}: direct player refused (${msg.error}), using the player page`);
        fallBack();
      } else if (msg.error) {
        console.warn(`[YouTubeView] ${channelId}: ${msg.error}`);
        setError(msg.error);
        setStatus('error');
      } else if (msg.state === 'playing') {
        playing.current = true;
        console.info(`[YouTubeView] ${channelId}: playing`);
        setStatus('playing');
      }
    } catch {
      // ignore messages that are not ours
    }
  };

  return (
    <View style={[style, styles.container]} focusable={false} pointerEvents="none">
      {uri !== '' && (
        <WebView
          key={direct ? 'direct' : 'page'}
          ref={web}
          style={StyleSheet.absoluteFill}
          source={{ uri: direct ? directPlayerUrl(uri) : uri }}
          injectedJavaScriptBeforeContentLoaded={direct ? DIRECT_PLAYER_SCRIPT : undefined}
          javaScriptEnabled
          domStorageEnabled
          mediaPlaybackRequiresUserAction={false}
          allowSystemKeyEvents={false}
          allowsDefaultMediaControl={false}
          onMessage={onMessage}
          focusable={false}
          onError={() => {
            if (playing.current) {
              return; // something on the page failed, but the stream is playing
            }
            if (direct) {
              fallBack();
              return;
            }
            setError('Could not open the player page. Check the internet connection.');
            setStatus('error');
          }}
          onHttpError={(e: any) => {
            if (e?.nativeEvent?.isMainFrame === false || playing.current) {
              return;
            }
            if (direct) {
              fallBack();
              return;
            }
            setError(`Player page error (HTTP ${e?.nativeEvent?.statusCode}). Check the address in src/config.ts.`);
            setStatus('error');
          }}
        />
      )}
      {status === 'loading' && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          {!compact && <Text style={styles.text}>Loading YouTube Live…</Text>}
        </View>
      )}
      {status === 'error' && (
        <View style={styles.overlay}>
          <Text style={[styles.error, compact && styles.errorCompact]}>
            {compact ? 'Unavailable' : `YouTube: ${error}`}
          </Text>
        </View>
      )}
    </View>
  );
});

/** Give the direct player this long to start before falling back to the hosted page. */
const DIRECT_START_TIMEOUT_MS = 12000;

const styles = StyleSheet.create({
  container: { backgroundColor: '#000', overflow: 'hidden' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  text: { color: COLORS.text, fontSize: s(28), marginTop: s(16) },
  error: { color: COLORS.error, fontSize: s(28), textAlign: 'center', paddingHorizontal: s(40) },
  errorCompact: { fontSize: s(22) },
});
