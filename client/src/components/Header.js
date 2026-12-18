import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

const languages = { fi: 'Suomi', en: 'English' };

/** Shows short language codes with full names for screen readers. */
export default function Header({ language, onSelect, label, compact }) {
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
      <View style={styles.switcher} role="group" accessibilityLabel={label}>
        {Object.entries(languages).map(([code, name]) => {
          const selected = language === code;
          return (
            <Pressable key={code} onPress={() => onSelect(code)}
              accessibilityRole="button" accessibilityLabel={name}
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.option, selected && styles.active, pressed && styles.pressed]}>
              <Text style={[styles.label, selected && styles.selected]}>{code.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1, borderColor: colors.divider,
  },
  compact: { paddingVertical: 8 },
  brand: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  name: { fontSize: 22, fontWeight: '800', letterSpacing: -1, color: colors.primary },
  mark: {
    width: 36, height: 36, backgroundColor: colors.primary, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', gap: 3,
  },
  plate: { width: 19, height: 4, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: '#FAFFF8' },
  topPlate: { backgroundColor: '#C4F37A' },
  switcher: { flexDirection: 'row', borderRadius: 28, padding: 3, backgroundColor: colors.muted },
  option: { minWidth: 48, minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 24 },
  active: { backgroundColor: colors.primary },
  pressed: { opacity: 0.7 },
  label: { fontWeight: '700', fontSize: 15, color: colors.mutedText },
  selected: { color: colors.onPrimary },
});
