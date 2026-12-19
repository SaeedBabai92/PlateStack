import { Pressable, StyleSheet, Text, View } from 'react-native';

import Arrow from './Arrow';
import { layout } from '../theme';
import { useTheme } from '../ThemeProvider';

// Only the content between the title and the back button changes by section.
export default function SectionLayout({ section, title, backLabel, onBack, children }) {
  const { dark, typography } = useTheme();
  const { Art } = section;
  const { backgroundColor, ink } = dark ? section.dark : section;
  return (
    <View style={[styles.section, { backgroundColor }]}>
      <View style={styles.art}><Art /></View>
      <Text style={[typography.heading, { color: ink }]} accessibilityRole="header">{title}</Text>
      {children}
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack}
        style={({ pressed }) => [styles.back, { backgroundColor: ink }, pressed && styles.pressed]}>
        <Arrow back color={backgroundColor} />
        <Text style={[styles.backLabel, { color: backgroundColor }]}>{backLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { padding: layout.largeGap, borderRadius: layout.cardRadius, alignItems: 'center', gap: 14 },
  art: { width: '100%', height: 128 },
  back: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 22,
    minHeight: 52, borderRadius: 28, marginTop: 10,
  },
  pressed: { opacity: 0.8 },
  backLabel: { fontSize: 17, fontWeight: '600' },
});
