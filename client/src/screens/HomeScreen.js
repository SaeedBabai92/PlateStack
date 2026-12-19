import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import Arrow from '../components/Arrow';
import { sections, sectionIds } from '../sections';
import { layout } from '../theme';
import { useTheme } from '../ThemeProvider';

/** Stacks the cards on narrow screens or when large text needs more room. */
export default function HomeScreen({ t, open }) {
  const { dark, typography } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 720 && fontScale < 1.6;
  return (
    <View style={styles.group}>
      <Text style={[typography.heading, wide && styles.large]} accessibilityRole="header">{t.choose}</Text>
      <View style={[styles.cards, wide && styles.row]}>
        {sectionIds.map((key) => {
          const { Art } = sections[key];
          const { backgroundColor, ink } = dark ? sections[key].dark : sections[key];
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={t[key]}
              onPress={() => open(key)}
              style={({ hovered, pressed, focused }) => [
                styles.card, wide && styles.column, { backgroundColor },
                (hovered || focused) && { borderColor: ink }, pressed && styles.pressed,
              ]}>
              <View style={[styles.art, wide && styles.wideArt]} pointerEvents="none">
                <Art />
              </View>
              <View style={styles.caption}>
                <Text style={[styles.title, width < 380 && styles.compactTitle, { color: ink }]}>{t[key]}</Text>
                <View style={[styles.arrow, { backgroundColor: ink }]}><Arrow color={backgroundColor} /></View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: layout.largeGap },
  large: { fontSize: 46, letterSpacing: -2 },
  cards: { gap: layout.gap },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.largeGap },
  card: { padding: 20, borderRadius: layout.cardRadius, borderWidth: 2, borderColor: 'transparent', gap: 10 },
  column: { flexBasis: '45%', flexGrow: 1, padding: 28, gap: layout.largeGap },
  art: { width: '100%', height: 128 },
  wideArt: { height: 210 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, fontSize: 26, fontWeight: '700', letterSpacing: -1 },
  compactTitle: { fontSize: 21, letterSpacing: -0.7 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  pressed: { opacity: 0.8 },
});
