import { BackHandler } from '@amazon-devices/react-native-kepler';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import FocusableCard from './components/FocusableCard';
import { CARTOONS } from './cartoons';
import { CARTOONS_OPTION, FAVORITES_OPTION, PLAYLISTS, PlaylistOption } from './config';
import { favorites } from './favorites';
import { Channel, FAVORITES_CATEGORY, loadPlaylist } from './m3u';
import { prefetchPlaylists } from './playlistCache';
import { livePlayer } from './player/LivePlayer';
import { INTERNATIONAL } from './international';
import { YOUTUBE_NEWS } from './youtube';
import ChannelListScreen from './screens/ChannelListScreen';
import LanguageScreen from './screens/LanguageScreen';
import PlayerScreen from './screens/PlayerScreen';
import { COLORS } from './theme';
import { s } from './scale';

type PlayingState = { list: Channel[]; index: number; category: string };

export default function App() {
  const [playlist, setPlaylist] = useState<PlaylistOption | null>(null);
  const [lastPlaylistId, setLastPlaylistId] = useState<string | undefined>();
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<PlayingState | null>(null);
  const [lastCategory, setLastCategory] = useState(FAVORITES_CATEGORY);
  const [lastChannelId, setLastChannelId] = useState<string | undefined>();

  // Shortly after start, download the channel lists in the background so they open instantly
  useEffect(() => {
    const timer = setTimeout(() => prefetchPlaylists(), 1500);
    return () => clearTimeout(timer);
  }, []);

  const load = useCallback((p: PlaylistOption) => {
    setLoadError(null);
    setChannels(null);
    const task =
      p.id === FAVORITES_OPTION.id
        ? loadAllFavorites()
        : (p.id === CARTOONS_OPTION.id ? Promise.resolve(CARTOONS) : loadLanguage(p)).then(async (list) => {
            // Load saved favorites (and default Geo favorites) before showing the list
            await favorites.init(list);
            return list;
          });
    task
      .then(setChannels)
      .catch((e: Error) => setLoadError(e.message || 'Could not load the channel list'));
  }, []);

  const openPlaylist = useCallback(
    (p: PlaylistOption) => {
      setPlaylist(p);
      setLastPlaylistId(p.id);
      setLastCategory(FAVORITES_CATEGORY);
      setLastChannelId(undefined);
      load(p);
    },
    [load],
  );

  const backToLanguages = useCallback(() => {
    livePlayer.stop();
    setPlaylist(null);
    setChannels(null);
    setLoadError(null);
  }, []);

  // Back button: player → channel list → language screen → exit app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (playing) {
        setLastChannelId(playing.list[playing.index]?.id);
        setLastCategory(playing.category);
        setPlaying(null);
        return true;
      }
      if (playlist) {
        backToLanguages();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [playing, playlist, backToLanguages]);

  if (!playlist) {
    return <LanguageScreen initialId={lastPlaylistId} onSelect={openPlaylist} />;
  }

  if (loadError) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Could not load {playlist.name} channels</Text>
        <Text style={styles.message}>{loadError}</Text>
        <Text style={styles.message}>Check the Fire TV's internet connection and try again.</Text>
        <FocusableCard style={styles.button} hasTVPreferredFocus onPress={() => load(playlist)}>
          {() => <Text style={styles.buttonText}>Try again</Text>}
        </FocusableCard>
      </View>
    );
  }

  if (channels && channels.length === 0 && playlist.id === FAVORITES_OPTION.id) {
    return (
      <View style={styles.center}>
        <Text style={styles.brand}>★</Text>
        <Text style={styles.title}>No favorites yet</Text>
        <Text style={styles.message}>
          Open a language, highlight a channel and press ⏯ Play/Pause to add it.
        </Text>
        <Text style={styles.message}>Press Back to choose a language.</Text>
      </View>
    );
  }

  if (!channels) {
    return (
      <View style={styles.center}>
        <Text style={styles.brand}>SanLive</Text>
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.message}>Loading {playlist.name} channels…</Text>
      </View>
    );
  }

  if (playing) {
    return (
      <PlayerScreen
        channels={playing.list}
        index={playing.index}
        onChangeIndex={(index) => setPlaying({ ...playing, index })}
      />
    );
  }

  return (
    <ChannelListScreen
      key={playlist.id}
      title={playlist.name}
      channels={channels}
      initialCategory={lastCategory}
      focusChannelId={lastChannelId}
      onPlay={(list, index, category) => setPlaying({ list, index, category })}
    />
  );
}

/** A language's channels. Urdu also gets the YouTube Live Pakistani news and international channels, first. */
async function loadLanguage(p: PlaylistOption): Promise<Channel[]> {
  const list = await loadPlaylist(p.url);
  return p.id === 'urd' ? [...YOUTUBE_NEWS, ...INTERNATIONAL, ...list] : list;
}

/**
 * Favorites from every language in one list: loads all playlists and keeps the
 * favorite channels (duplicates across languages shown once).
 */
async function loadAllFavorites(): Promise<Channel[]> {
  const results = await Promise.allSettled(PLAYLISTS.map(loadLanguage));
  // YouTube Live news first, so they lead the Favorites grid
  const all = [...YOUTUBE_NEWS, ...INTERNATIONAL, ...CARTOONS, ...results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))];
  if (all.length === 0) {
    throw new Error('Could not download the channel lists');
  }
  await favorites.init(all);
  const seen = new Set<string>();
  return all.filter((ch) => {
    if (!favorites.isFavorite(ch) || seen.has(ch.key)) {
      return false;
    }
    seen.add(ch.key);
    return true;
  });
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    padding: s(80),
  },
  brand: { color: COLORS.accent, fontSize: s(72), fontWeight: 'bold', marginBottom: s(40) },
  title: { color: COLORS.text, fontSize: s(44), fontWeight: 'bold', marginBottom: s(20) },
  message: { color: COLORS.textMuted, fontSize: s(28), marginTop: s(16), textAlign: 'center' },
  button: { marginTop: s(48), paddingHorizontal: s(48), paddingVertical: s(18) },
  buttonText: { color: COLORS.text, fontSize: s(30), fontWeight: 'bold' },
});
