import { ReactNode, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { COLORS } from '../theme';
import { s } from '../scale';

interface Props {
  onPress: () => void;
  onLongPress?: () => void;
  onFocus?: () => void;
  hasTVPreferredFocus?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  children: (focused: boolean) => ReactNode;
}

/** A Pressable that shows a clear highlight when the remote's focus is on it. */
export default function FocusableCard({
  onPress,
  onLongPress,
  onFocus,
  hasTVPreferredFocus,
  selected,
  style,
  children,
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => setFocused(false)}
      hasTVPreferredFocus={hasTVPreferredFocus}
      style={[
        styles.base,
        style,
        selected && styles.selected,
        focused && styles.focused,
      ]}>
      {children(focused)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: COLORS.surface,
    borderRadius: s(12),
    borderWidth: s(4),
    borderColor: 'transparent',
  },
  selected: {
    borderColor: COLORS.surfaceFocused,
  },
  focused: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceFocused,
    // No scale animation: it would misplace the native video surface inside a tile.
  },
});
