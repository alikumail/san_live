import { HWEvent, useTVEventHandler } from '@amazon-devices/react-native-kepler';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BANNER_TIMEOUT_MS, CHANNEL_SWITCH_DELAY_MS } from '../config';
import { favorites, useFavoritesVersion } from '../favorites';
import { Channel } from '../m3u';
import { livePlayer } from '../player/LivePlayer';
import { VideoSurface, useLivePlayerState } from '../player/VideoSurface';
import { AdInfo, YouTubeView, YouTubeViewHandle } from '../player/YouTubeView';
import { COLORS } from '../theme';
import { s } from '../scale';

const KEY_DOWN = 0;

interface Props {
  channels: Channel[];
  index: number;
  /** Called when the user zaps to another channel with Up/Down. */
  onChangeIndex: (index: number) => void;
}

/**
 * Full-screen view of the shared live player. If the channel was already playing
 * as a preview in its tile, it just keeps playing here, without reloading.
 */
export default function PlayerScreen({ channels, index, onChangeIndex }: Props) {
  const channel = channels[index];
  const { width, height } = useWindowDimensions();
  const player = useLivePlayerState();
  useFavoritesVersion(); // re-render when favorites change

  const isYouTube = !!channel.youtubeChannelId;

  // YouTube ad showing: OK / ▶ / ⏯ / ⏩ skip it
  const youtube = useRef<YouTubeViewHandle>(null);
  const [ad, setAd] = useState<AdInfo | null>(null);
  const onAd = useCallback((a: AdInfo) => setAd(a.showing ? a : null), []);

  // Start (or keep) this channel playing. YouTube channels play in their own
  // web view, so the shared live player is stopped for them.
  useEffect(() => {
    setAd(null);
    if (channel.youtubeChannelId) {
      livePlayer.stop();
    } else {
      livePlayer.play(channel);
    }
  }, [channel]);

  // Channel banner (also used as a preview while zapping)
  const [bannerIndex, setBannerIndex] = useState(index);
  const [bannerVisible, setBannerVisible] = useState(true);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingIndex = useRef(index);

  const showBanner = useCallback((i: number) => {
    setBannerIndex(i);
    setBannerVisible(true);
    if (bannerTimer.current) {
      clearTimeout(bannerTimer.current);
    }
    bannerTimer.current = setTimeout(() => setBannerVisible(false), BANNER_TIMEOUT_MS);
  }, []);

  useEffect(() => {
    pendingIndex.current = index;
    showBanner(index);
  }, [index, showBanner]);

  useEffect(
    () => () => {
      if (bannerTimer.current) {
        clearTimeout(bannerTimer.current);
      }
      if (zapTimer.current) {
        clearTimeout(zapTimer.current);
      }
    },
    [],
  );

  const zap = useCallback(
    (step: number) => {
      const next = (pendingIndex.current + step + channels.length) % channels.length;
      pendingIndex.current = next;
      showBanner(next);
      if (zapTimer.current) {
        clearTimeout(zapTimer.current);
      }
      zapTimer.current = setTimeout(() => onChangeIndex(next), CHANNEL_SWITCH_DELAY_MS);
    },
    [channels.length, onChangeIndex, showBanner],
  );

  useTVEventHandler((evt: HWEvent) => {
    if (!evt || evt.eventKeyAction !== KEY_DOWN) {
      return;
    }
    if (ad && isYouTube) {
      switch (evt.eventType) {
        case 'select':
        case 'right':
        case 'playpause':
        case 'play':
        case 'fastforward':
        case 'skip_forward':
          youtube.current?.skipAd();
          return;
      }
    }
    switch (evt.eventType) {
      case 'up':
      case 'page_up':
        zap(-1);
        break;
      case 'down':
      case 'page_down':
        zap(1);
        break;
      case 'select':
        // OK on an offline channel tries it again
        if (livePlayer.getState().status === 'error') {
          livePlayer.play(channels[pendingIndex.current], { retry: true });
        }
        showBanner(pendingIndex.current);
        break;
      case 'menu': {
        // ☰ Menu adds/removes the channel shown in the banner
        const ch = channels[pendingIndex.current];
        if (ch) {
          favorites.toggle(ch);
        }
        showBanner(pendingIndex.current);
        break;
      }
      case 'info':
      case 'left':
      case 'right':
        showBanner(pendingIndex.current);
        break;
      case 'playpause':
      case 'play':
      case 'pause':
        livePlayer.togglePause();
        showBanner(pendingIndex.current);
        break;
    }
  });

  const isThisChannel = player.channel?.id === channel.id;
  const loading = !isYouTube && (!isThisChannel || player.status === 'loading' || player.status === 'idle');
  const error = !isYouTube && isThisChannel && player.status === 'error' ? player.error : null;
  const bannerChannel = channels[bannerIndex] ?? channel;

  return (
    <View style={[styles.container, { width, height }]}>
      {/* New surface per channel: the previous player's surface can't be reused */}
      {isYouTube ? (
        <YouTubeView
          key={channel.id}
          ref={youtube}
          channelId={channel.youtubeChannelId as string}
          style={{ width, height }}
          onAd={onAd}
        />
      ) : (
        <VideoSurface key={player.channel?.id ?? 'none'} style={{ width, height }} />
      )}

      {loading && !error && (
        <View style={styles.center} pointerEvents="none">
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.loadingText}>Loading {channel.name}…</Text>
        </View>
      )}

      {error && (
        <View style={styles.center} pointerEvents="none">
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>{channel.name}</Text>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.hint}>OK to try again · ▲ / ▼ another channel · Back for the list</Text>
          </View>
        </View>
      )}

      {player.paused && !error && !isYouTube && (
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.pausedText}>❚❚ Paused</Text>
        </View>
      )}

      {ad && isYouTube && (
        <View style={styles.adBanner} pointerEvents="none">
          <Text style={styles.adLabel}>Ad</Text>
          <Text style={styles.adText}>OK / ▶ skip ad</Text>
        </View>
      )}

      {bannerVisible && (
        <View style={styles.banner} pointerEvents="none">
          {bannerChannel.logo ? (
            <Image source={{ uri: bannerChannel.logo }} style={styles.bannerLogo} resizeMode="contain" />
          ) : null}
          <View style={styles.bannerTextBox}>
            <Text style={styles.bannerNumber}>
              {bannerIndex + 1} / {channels.length}
            </Text>
            <Text style={styles.bannerName} numberOfLines={1}>
              {favorites.isFavorite(bannerChannel) ? '★ ' : ''}
              {bannerChannel.name}
            </Text>
            <Text style={styles.bannerCategory}>{bannerChannel.categories.join(' · ')}</Text>
          </View>
          <Text style={styles.bannerHint}>▲ ▼ channel   ⏯ pause   ☰ favorite   ↩ back</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#000' },
  adBanner: {
    position: 'absolute',
    right: s(60),
    top: s(60),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.overlay,
    borderRadius: s(12),
    paddingHorizontal: s(28),
    paddingVertical: s(18),
    zIndex: 4,
  },
  adLabel: {
    color: '#000',
    backgroundColor: COLORS.accent,
    fontSize: s(26),
    fontWeight: 'bold',
    borderRadius: s(6),
    paddingHorizontal: s(12),
    paddingVertical: s(4),
    marginRight: s(20),
  },
  adText: { color: COLORS.text, fontSize: s(32), fontWeight: 'bold' },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  loadingText: { color: COLORS.text, fontSize: s(28), marginTop: s(20) },
  pausedText: {
    color: COLORS.text,
    fontSize: s(40),
    backgroundColor: COLORS.overlay,
    paddingHorizontal: s(40),
    paddingVertical: s(20),
    borderRadius: s(12),
  },
  errorBox: {
    backgroundColor: COLORS.overlay,
    padding: s(48),
    borderRadius: s(16),
    maxWidth: s(1100),
    alignItems: 'center',
  },
  errorTitle: { color: COLORS.text, fontSize: s(40), fontWeight: 'bold', marginBottom: s(16) },
  errorText: { color: COLORS.error, fontSize: s(28), textAlign: 'center' },
  hint: { color: COLORS.textMuted, fontSize: s(24), marginTop: s(28) },
  banner: {
    position: 'absolute',
    left: s(60),
    right: s(60),
    bottom: s(50),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.overlay,
    borderRadius: s(16),
    padding: s(24),
    zIndex: 3,
  },
  bannerLogo: { width: s(140), height: s(90), marginRight: s(28) },
  bannerTextBox: { flex: 1 },
  bannerNumber: { color: COLORS.accent, fontSize: s(24), fontWeight: 'bold' },
  bannerName: { color: COLORS.text, fontSize: s(40), fontWeight: 'bold' },
  bannerCategory: { color: COLORS.textMuted, fontSize: s(22), marginTop: s(4) },
  bannerHint: { color: COLORS.textMuted, fontSize: s(22), marginLeft: s(20) },
});
