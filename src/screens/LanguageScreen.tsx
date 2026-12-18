import { StyleSheet, Text, View } from 'react-native';
import FocusableCard from '../components/FocusableCard';
import { CARTOONS_OPTION, FAVORITES_OPTION, PLAYLISTS, PlaylistOption } from '../config';
import { COLORS } from '../theme';

const CARD_WIDTH = 440;

interface Props {
  /** Language to highlight first (the last one chosen). */
  initialId?: string;
  onSelect: (playlist: PlaylistOption) => void;
}

/** Start screen: choose which language's channels to watch. */
// Favorites first, then the languages: shown 2 per row
const OPTIONS: PlaylistOption[] = [FAVORITES_OPTION, ...PLAYLISTS, CARTOONS_OPTION];

export default function LanguageScreen({ initialId, onSelect }: Props) {
  const focusIndex = Math.max(
    0,
    OPTIONS.findIndex((p) => p.id === initialId),
  );

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>SanLive</Text>
      <Text style={styles.subtitle}>Choose your favorites, a language or cartoons</Text>

      <View style={styles.row}>
        {OPTIONS.map((p, i) => (
          <FocusableCard
            key={p.id}
            style={styles.card}
            hasTVPreferredFocus={i === focusIndex}
            onPress={() => onSelect(p)}>
            {(focused) => (
              <View style={styles.cardInner}>
                <Text
                  style={[
                    styles.native,
                    focused && styles.nativeFocused,
                    p.id === FAVORITES_OPTION.id && styles.star,
                  ]}>
                  {p.nativeName}
                </Text>
                <Text style={[styles.name, focused && styles.nameFocused]}>{p.name}</Text>
              </View>
            )}
          </FocusableCard>
        ))}
      </View>

      <Text style={styles.hint}>Arrows to choose, OK to open</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { color: COLORS.accent, fontSize: 88, fontWeight: 'bold' },
  subtitle: { color: COLORS.textMuted, fontSize: 34, marginTop: 8, marginBottom: 50 },
  // 2 buttons per row; an odd last button is centred
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 40,
    width: CARD_WIDTH * 2 + 40,
  },
  card: { width: CARD_WIDTH, height: 200 },
  cardInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  native: { color: COLORS.textMuted, fontSize: 64, marginBottom: 12 },
  nativeFocused: { color: COLORS.text },
  star: { color: '#FACC15' },
  name: { color: COLORS.textMuted, fontSize: 36 },
  nameFocused: { color: COLORS.accent, fontWeight: 'bold' },
  hint: { color: COLORS.textMuted, fontSize: 24, marginTop: 50 },
});
