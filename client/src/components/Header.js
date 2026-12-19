import { Pressable, Text, View } from 'react-native';

import Svg, { Circle, Path } from 'react-native-svg';
import { themedStyles, useTheme } from '../ThemeProvider';

export default function Header({ onSettings, label, compact }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.header, compact && styles.compact]}>
      <View style={styles.brand}>
        <View style={styles.mark} accessible={false}>
          <View style={[styles.plate, styles.topPlate]} />
          <View style={styles.plate} />
          <View style={styles.plate} />
        </View>
        <Text style={styles.name}>PlateStack</Text>
      </View>
      <Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel={label}
        style={({ pressed }) => [styles.settings, pressed && styles.pressed]}>
        <Svg width={23} height={23} viewBox="0 0 24 24" fill="none" stroke={colors.primary} strokeWidth={1.8} aria-hidden>
          <Path strokeLinejoin="round" d="M19.9 10.2 22.4 10.3 22.4 13.7 19.9 13.8 18.9 16.3 20.5 18.1 18.1 20.5 16.3 18.9 13.8 19.9 13.7 22.4 10.3 22.4 10.2 19.9 7.7 18.9 5.9 20.5 3.5 18.1 5.1 16.3 4.1 13.8 1.6 13.7 1.6 10.3 4.1 10.2 5.1 7.7 3.5 5.9 5.9 3.5 7.7 5.1 10.2 4.1 10.3 1.6 13.7 1.6 13.8 4.1 16.3 5.1 18.1 3.5 20.5 5.9 18.9 7.7Z" />
          <Circle cx={12} cy={12} r={3.5} />
        </Svg>
      </Pressable>
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  header: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1, borderColor: colors.divider,
  },
  compact: { paddingVertical: 8 },
  brand: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  name: { fontSize: 22, fontWeight: '800', letterSpacing: -1, color: colors.primary },
  mark: {
    width: 36, height: 36, backgroundColor: colors.brand, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', gap: 3,
  },
  plate: { width: 19, height: 4, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: '#FAFFF8' },
  topPlate: { backgroundColor: '#C4F37A' },
  settings: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: colors.muted },
  pressed: { opacity: 0.7 },
}));
