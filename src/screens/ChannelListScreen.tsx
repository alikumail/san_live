import { HWEvent, useTVEventHandler } from '@amazon-devices/react-native-kepler';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import FocusableCard from '../components/FocusableCard';
import { channelHealth, useChannelHealthVersion } from '../channelHealth';
import { PREVIEW_DELAY_MS } from '../config';
import { favorites, useFavoritesVersion } from '../favorites';
import { ALL_CATEGORY, Channel, FAVORITES_CATEGORY, getCategories } from '../m3u';
import { livePlayer } from '../player/LivePlayer';
import { VideoSurface, useLivePlayerState } from '../player/VideoSurface';
import { YouTubeView } from '../player/YouTubeView';
import { COLORS } from '../theme';
import { s } from '../scale';

const COLUMNS = 3;
const SIDEBAR_WIDTH = s(340);
const GRID_PADDING = s(40);
const CARD_GAP = s(28);

interface Props {
  /** Language name shown in the header, e.g. "Urdu". */
  title: string;
  channels: Channel[];
  initialCategory: string;
  /** Channel to focus when the screen opens (e.g. the one just watched). */
  focusChannelId?: string;
  onPlay: (visibleChannels: Channel[], index: number, category: string) => void;
}

function ChannelLogo({ channel, size }: { channel: Channel; size: { width: number; height: number } }) {
  const [failed, setFailed] = useState(false);
  if (channel.logo && !failed) {
    return (
      <Image
        source={{ uri: channel.logo }}
        style={{ width: size.width * 0.6, height: size.height * 0.6 }}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    );
  }
  const initials = channel.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return <Text style={styles.logoFallbackText}>{initials}</Text>;
}

export default function ChannelListScreen({ title, channels, initialCategory, focusChannelId, onPlay }: Props) {
  const { width } = useWindowDimensions();
  const favVersion = useFavoritesVersion();
  const favoriteChannels = useMemo(
    () => channels.filter((c) => favorites.isFavorite(c)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [channels, favVersion],
  );
  // Favorites is always the very first tab
  const categories = useMemo(() => [FAVORITES_CATEGORY, ...getCategories(channels)], [channels]);
  const [category, setCategory] = useState(() => {
    if (initialCategory === FAVORITES_CATEGORY) {
      // Open on Favorites, unless this language has none yet
      return favoriteChannels.length > 0 ? FAVORITES_CATEGORY : ALL_CATEGORY;
    }
    return categories.includes(initialCategory) ? initialCategory : ALL_CATEGORY;
  });
  const player = useLivePlayerState();
  useChannelHealthVersion();
  // YouTube channels preview in a web view instead of the shared live player
  const [ytPreviewId, setYtPreviewId] = useState<string | null>(null);

  const countFor = (cat: string) =>
    cat === FAVORITES_CATEGORY
      ? favoriteChannels.length
      : cat === ALL_CATEGORY
        ? channels.length
        : channels.filter((c) => c.categories.includes(cat)).length;

  const visible = useMemo(() => {
    if (category === FAVORITES_CATEGORY) {
      return favoriteChannels;
    }
    return category === ALL_CATEGORY ? channels : channels.filter((c) => c.categories.includes(category));
  }, [channels, category, favoriteChannels]);

  // ---- Background check: mark offline channels, those on screen first -------
  useEffect(() => {
    channelHealth.check(visible);
  }, [visible]);
  useEffect(() => () => channelHealth.stop(), []);
  // What a preview shows is the most reliable answer
  useEffect(() => {
    if (player.channel && player.status === 'playing') {
      channelHealth.report(player.channel, 'online');
    } else if (player.channel && player.status === 'error') {
      channelHealth.report(player.channel, 'offline');
    }
  }, [player.channel, player.status]);

  // ---- Favorites: hold OK, or press Menu, on a channel to add/remove it --------
  const focusedChannel = useRef<Channel | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
    },
    [],
  );

  const toggleFavorite = (channel: Channel) => {
    const added = favorites.toggle(channel);
    if (!added && category === FAVORITES_CATEGORY) {
      // Its tile disappears from this tab, so stop its preview too
      clearPreviewTimer();
      livePlayer.stop();
      setYtPreviewId(null);
      focusedChannel.current = null;
    }
    setToast(added ? `★ ${channel.name} added to Favorites` : `${channel.name} removed from Favorites`);
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  useTVEventHandler((evt: HWEvent) => {
    // One press of ⏯ Play/Pause (or ☰ Menu) adds/removes the highlighted channel
    const favKeys = ['playpause', 'play', 'pause', 'menu'];
    if (evt?.eventKeyAction === 0 && favKeys.includes(evt.eventType) && focusedChannel.current) {
      toggleFavorite(focusedChannel.current);
    }
  });

  // Only grab focus when the screen first opens, not every time the category changes
  // (otherwise focus would jump away from the sidebar while browsing categories).
  const isFirstMount = useRef(true);
  useEffect(() => {
    isFirstMount.current = false;
  }, []);

  // ---- Preview: play the highlighted channel inside its tile ----------------
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearPreviewTimer = () => {
    if (previewTimer.current) {
      clearTimeout(previewTimer.current);
      previewTimer.current = null;
    }
  };
  useEffect(() => clearPreviewTimer, []);

  const onChannelFocus = (channel: Channel) => {
    focusedChannel.current = channel;
    clearPreviewTimer();
    if (channel.youtubeChannelId) {
      livePlayer.stop();
      setYtPreviewId(null);
      previewTimer.current = setTimeout(() => setYtPreviewId(channel.id), PREVIEW_DELAY_MS);
      return;
    }
    setYtPreviewId(null);
    if (livePlayer.getState().channel?.id === channel.id) {
      return; // already playing in this tile (e.g. coming back from full screen)
    }
    livePlayer.stop(); // stop the previous tile right away
    // Wait a moment so quickly scrolling past channels doesn't start every stream
    previewTimer.current = setTimeout(() => livePlayer.play(channel), PREVIEW_DELAY_MS);
  };

  const onSidebarFocus = (item: string) => {
    focusedChannel.current = null;
    clearPreviewTimer();
    livePlayer.stop();
    setYtPreviewId(null);
    setCategory(item);
  };

  // ---- Layout --------------------------------------------------------------
  const gridWidth = width - SIDEBAR_WIDTH - GRID_PADDING * 2;
  const cardWidth = Math.floor((gridWidth - CARD_GAP * (COLUMNS - 1)) / COLUMNS);
  // Even pixel sizes: the video decoder works with even dimensions
  const videoWidth = (cardWidth - s(8)) & ~1;
  const videoSize = { width: videoWidth, height: Math.round((videoWidth * 9) / 16 / 2) * 2 };
  const focusIndex = Math.max(
    0,
    visible.findIndex((c) => c.id === focusChannelId),
  );

  return (
    <View style={styles.container}>
      <View style={styles.sidebar}>
        <Text style={styles.appTitle}>SanLive</Text>
        <Text style={styles.subtitle}>
          {title} · {channels.length} channels
        </Text>
        <Text style={styles.backHint}>↩ Back: change language</Text>
        <FlatList
          data={categories}
          keyExtractor={(c) => c}
          renderItem={({ item }) => {
            const count = countFor(item);
            return (
              <FocusableCard
                style={styles.categoryItem}
                selected={item === category}
                onFocus={() => onSidebarFocus(item)}
                onPress={() => onSidebarFocus(item)}>
                {(focused) => (
                  <View style={styles.categoryRow}>
                    <Text
                      style={[
                        styles.categoryText,
                        (focused || item === category) && styles.categoryTextActive,
                      ]}>
                      {item}
                    </Text>
                    <Text style={styles.categoryCount}>{count}</Text>
                  </View>
                )}
              </FocusableCard>
            );
          }}
        />
      </View>

      <View style={styles.gridArea}>
        <Text style={styles.gridTitle}>{category}</Text>
        {visible.length === 0 && category === FAVORITES_CATEGORY && (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No favorites yet</Text>
            <Text style={styles.emptyText}>
              Highlight a channel and press ⏯ Play/Pause to add it here.
            </Text>
          </View>
        )}
        <FlatList
          key={category}
          data={visible}
          numColumns={COLUMNS}
          keyExtractor={(c) => c.id}
          columnWrapperStyle={{ gap: CARD_GAP }}
          contentContainerStyle={{ gap: CARD_GAP, paddingBottom: s(80), paddingTop: s(10) }}
          renderItem={({ item, index }) => {
            const isPreview = player.channel?.id === item.id;
            const showVideo = isPreview && player.status === 'playing';
            const knownOffline = !isPreview && channelHealth.get(item) === 'offline';
            return (
              <FocusableCard
                style={{ width: cardWidth }}
                hasTVPreferredFocus={isFirstMount.current && index === focusIndex}
                onFocus={() => onChannelFocus(item)}
                onLongPress={() => toggleFavorite(item)}
                onPress={() => {
                  clearPreviewTimer();
                  setYtPreviewId(null);
                  onPlay(visible, index, category);
                }}>
                {(focused) => (
                  <View>
                    <View style={[styles.videoBox, videoSize]}>
                      {isPreview && <VideoSurface style={[styles.surface, videoSize]} />}
                      {ytPreviewId === item.id && item.youtubeChannelId && (
                        <YouTubeView compact channelId={item.youtubeChannelId} style={[styles.ytLayer, videoSize]} />
                      )}
                      {!showVideo && (
                        <View style={[styles.logoLayer, videoSize, knownOffline && styles.dimmed]}>
                          <ChannelLogo channel={item} size={videoSize} />
                        </View>
                      )}
                      {isPreview && player.status === 'loading' && (
                        <View style={[styles.statusLayer, videoSize]}>
                          <ActivityIndicator size="large" color={COLORS.accent} />
                        </View>
                      )}
                      {isPreview && player.status === 'error' && (
                        <View style={[styles.statusLayer, videoSize]}>
                          <Text style={styles.offlineText}>Offline</Text>
                        </View>
                      )}
                      {knownOffline && (
                        <View style={styles.offlineBadge}>
                          <Text style={styles.offlineBadgeText}>Offline</Text>
                        </View>
                      )}
                      {(favorites.isFavorite(item) || focused) && (
                        <View style={styles.favBadge}>
                          <Text style={styles.favText}>{favorites.isFavorite(item) ? '★' : '☆'}</Text>
                        </View>
                      )}
                      {item.youtubeChannelId && (
                        <View style={styles.ytBadge}>
                          <Text style={styles.liveText}>▶ YouTube Live</Text>
                        </View>
                      )}
                      {showVideo && (
                        <View style={styles.liveBadge}>
                          <Text style={styles.liveText}>● LIVE</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.cardFooter}>
                      <Text style={[styles.cardName, focused && styles.cardNameFocused]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {focused && (
                        <Text style={styles.cardHint}>
                          OK = full screen · ⏯ = {favorites.isFavorite(item) ? 'remove ★' : 'add ★'}
                        </Text>
                      )}
                    </View>
                  </View>
                )}
              </FocusableCard>
            );
          }}
        />
      </View>

      {toast && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', backgroundColor: COLORS.background },
  sidebar: {
    width: SIDEBAR_WIDTH,
    paddingTop: s(48),
    paddingHorizontal: s(24),
    backgroundColor: '#080E1A',
  },
  appTitle: { color: COLORS.accent, fontSize: s(44), fontWeight: 'bold', marginLeft: s(12) },
  subtitle: { color: COLORS.text, fontSize: s(24), marginLeft: s(12) },
  backHint: { color: COLORS.textMuted, fontSize: s(18), marginLeft: s(12), marginTop: s(4), marginBottom: s(28) },
  categoryItem: { marginBottom: s(10), paddingVertical: s(14), paddingHorizontal: s(18) },
  categoryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  categoryText: { color: COLORS.textMuted, fontSize: s(26) },
  categoryTextActive: { color: COLORS.text, fontWeight: 'bold' },
  categoryCount: { color: COLORS.textMuted, fontSize: s(20) },
  gridArea: { flex: 1, paddingHorizontal: GRID_PADDING, paddingTop: s(48) },
  gridTitle: { color: COLORS.text, fontSize: s(36), fontWeight: 'bold', marginBottom: s(18) },
  videoBox: {
    backgroundColor: '#000',
    borderTopLeftRadius: s(8),
    borderTopRightRadius: s(8),
    overflow: 'hidden',
  },
  surface: { position: 'absolute', top: 0, left: 0, zIndex: 0 },
  logoLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceFocused,
    zIndex: 1,
  },
  statusLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    zIndex: 2,
  },
  logoFallbackText: { color: COLORS.accent, fontSize: s(64), fontWeight: 'bold' },
  dimmed: { opacity: 0.35 },
  offlineBadge: {
    position: 'absolute',
    left: s(10),
    bottom: s(10),
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: s(6),
    paddingHorizontal: s(10),
    paddingVertical: s(4),
  },
  offlineBadgeText: { color: COLORS.error, fontSize: s(18), fontWeight: 'bold' },
  offlineText: { color: COLORS.error, fontSize: s(28), fontWeight: 'bold' },
  liveBadge: {
    position: 'absolute',
    top: s(12),
    left: s(12),
    backgroundColor: '#DC2626',
    borderRadius: s(6),
    paddingHorizontal: s(10),
    paddingVertical: s(4),
    zIndex: 3,
  },
  liveText: { color: '#fff', fontSize: s(18), fontWeight: 'bold' },
  cardFooter: { paddingHorizontal: s(16), paddingVertical: s(12) },
  cardName: { color: COLORS.textMuted, fontSize: s(24) },
  cardNameFocused: { color: COLORS.text, fontWeight: 'bold' },
  cardHint: { color: COLORS.accent, fontSize: s(18), marginTop: s(4) },
  favBadge: {
    position: 'absolute',
    top: s(10),
    right: s(10),
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: s(20),
    width: s(40),
    height: s(40),
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  favText: { color: '#FACC15', fontSize: s(26) },
  ytLayer: { position: 'absolute', top: 0, left: 0, zIndex: 2, backgroundColor: '#000' },
  ytBadge: {
    position: 'absolute',
    bottom: s(10),
    left: s(10),
    backgroundColor: '#FF0000',
    borderRadius: s(6),
    paddingHorizontal: s(10),
    paddingVertical: s(4),
    zIndex: 3,
  },
  empty: { marginTop: s(80), alignItems: 'center' },
  emptyTitle: { color: COLORS.text, fontSize: s(36), fontWeight: 'bold', marginBottom: s(16) },
  emptyText: { color: COLORS.textMuted, fontSize: s(26), textAlign: 'center' },
  toast: {
    position: 'absolute',
    bottom: s(50),
    alignSelf: 'center',
    left: SIDEBAR_WIDTH,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  toastText: {
    backgroundColor: COLORS.overlay,
    color: COLORS.text,
    fontSize: s(26),
    paddingHorizontal: s(32),
    paddingVertical: s(16),
    borderRadius: s(12),
    overflow: 'hidden',
  },
});
