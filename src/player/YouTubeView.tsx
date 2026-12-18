import { WebView } from '@amazon-devices/webview';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { STREAM_START_TIMEOUT_MS } from '../config';
import { COLORS } from '../theme';
import { youtubePlayerUrl } from '../youtube';
import { s } from '../scale';

interface Props {
  channelId: string;
  style?: StyleProp<ViewStyle>;
  /** Smaller text for the tile preview. */
  compact?: boolean;
}

type Status = 'loading' | 'playing' | 'error';

/**
 * Plays a YouTube channel's live stream. YouTube's player only works inside a real
 * website, so this opens the SanLive player page (youtube-player/index.html, hosted
 * on GitHub Pages), which embeds YouTube's official player and reports back
 * {state: 'playing'} or {error}.
 * The web view never takes remote focus, so ▲/▼, ☰ and Back keep working in the app.
 */
export function YouTubeView({ channelId, style, compact }: Props) {
  const uri = youtubePlayerUrl(channelId);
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
  }, [status]);

  const onMessage = (event: any) => {
    try {
      const msg = JSON.parse(event?.nativeEvent?.data ?? '{}');
      if (msg.error) {
        console.warn(`[YouTubeView] ${channelId}: ${msg.error}`);
        setError(msg.error);
        setStatus('error');
      } else if (msg.state === 'playing') {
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
          style={StyleSheet.absoluteFill}
          source={{ uri }}
          javaScriptEnabled
          domStorageEnabled
          mediaPlaybackRequiresUserAction={false}
          allowSystemKeyEvents={false}
          allowsDefaultMediaControl={false}
          onMessage={onMessage}
          focusable={false}
          onError={() => {
            setError('Could not open the player page. Check the internet connection.');
            setStatus('error');
          }}
          onHttpError={(e: any) => {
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
}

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
