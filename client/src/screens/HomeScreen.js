/** @file Renders the Home cards and the empty state for each section. */

import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { sections } from '../navigation';
import { Plate, Weights } from './Illustrations';

const themes = {
  nutrition: { backgroundColor: '#DBF3BE', ink: '#123E2E', Art: Plate },
  training: { backgroundColor: '#E1DFFB', ink: '#302955', Art: Weights },
};

function Arrow({ back = false }) {
  return (
    <Svg width={23} height={23} viewBox="0 0 24 24" aria-hidden>
      <Path d={back ? 'M20 12H4m7-7-7 7 7 7' : 'M4 12h16m-7-7 7 7-7 7'}
        stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Stacks the cards on narrow screens or when large text needs more room. */
export function SectionPicker({ t, open }) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 720 && fontScale < 1.6;
  return (
    <View style={styles.group}>
      <Text style={[styles.heading, wide && styles.large]} accessibilityRole="header">{t.choose}</Text>
      <View style={[styles.cards, wide && styles.row]}>
        {sections.map((key) => {
          const { backgroundColor, ink, Art } = themes[key];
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
                <Text style={[styles.title, { color: ink }]}>{t[key]}</Text>
                <View style={[styles.arrow, { backgroundColor: ink }]}><Arrow /></View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Shares the same layout and return action across both sections. */
export function SectionView({ page, t, onBack }) {
  const { backgroundColor, ink, Art } = themes[page];
  return (
    <View style={[styles.section, { backgroundColor }]}>
      <View style={styles.art}><Art /></View>
      <Text style={[styles.heading, { color: ink }]} accessibilityRole="header">{t[page]}</Text>
      <Text style={styles.note}>{t[page + 'Note']}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t.home} onPress={onBack}
        style={({ pressed }) => [styles.back, { backgroundColor: ink }, pressed && styles.pressed]}>
        <Arrow back />
        <Text style={styles.backLabel}>{t.home}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 24 },
  heading: { color: '#143E34', fontWeight: '800', fontSize: 32, letterSpacing: -1.3 },
  large: { fontSize: 46, letterSpacing: -2 },
  cards: { gap: 16 },
  row: { flexDirection: 'row', gap: 24 },
  card: { padding: 20, borderRadius: 28, borderWidth: 2, borderColor: 'transparent', gap: 10 },
  column: { flex: 1, padding: 28, gap: 24 },
  art: { width: '100%', height: 128 },
  wideArt: { height: 210 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, fontSize: 26, fontWeight: '700', letterSpacing: -1 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  pressed: { opacity: 0.8 },
  section: { padding: 24, borderRadius: 28, alignItems: 'center', gap: 14 },
  note: { color: '#293631', textAlign: 'center', fontSize: 17, lineHeight: 25 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 22, minHeight: 52, borderRadius: 28, marginTop: 10 },
  backLabel: { fontSize: 17, color: '#FFFFFF', fontWeight: '600' },
});
