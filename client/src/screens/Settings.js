import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { themedStyles } from '../ThemeProvider';
import { reviewCount } from '../packageReview';
import { foods, packageInfo } from '../foodSearch';
import { pikaInfo } from '../packageCatalog';
import { catalogMessages } from '../i18n/catalogMessages';
import { localBuild } from '../useBarcodeLookup';
import MealSettings from './MealSettings';

export default function Settings({ t, language, select, settings, onClose, openDiary }) {
  const styles = useStyles();
  const { values, update, error, busy, reload } = settings;
  const catalog = catalogMessages[language];
  const [details, setDetails] = useState(false);
  const disabled = busy || error;

  function choices(title, options, value, change) {
    return (
      <View style={styles.block}>
        <Text style={styles.label}>{title}</Text>
        <View style={styles.choices} accessibilityLabel={title} role="group">
          {Object.entries(options).map(([key, name]) => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value }}
              disabled={change !== select && disabled} onPress={() => change(key)}
              style={[styles.option, Object.keys(options).length === 4 && styles.pair, key === value && styles.selected]}>
              <Text style={[styles.optionText, key === value && styles.activeText]}>{name}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  function link(label, action) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy}
        onPress={() => openDiary(action)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.link}>{label}</Text>
        <Text style={styles.arrow}>›</Text>
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{t.settings}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} onPress={onClose} style={styles.close}>
              <Text style={styles.arrow}>×</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            {error && (
              <Pressable accessibilityRole="button" onPress={reload} style={styles.row}>
                <Text accessibilityRole="alert" style={styles.label}>{t.optionsError} {t.retry}</Text>
              </Pressable>
            )}
            {choices(t.language, { fi: 'Suomi', en: 'English' }, language, select)}
            {choices(t.theme, { system: t.system, light: t.light, dark: t.dark }, values.theme,
              theme => update({ theme }))}
            <View>
              <Text accessibilityRole="header" style={styles.section}>{t.diarySettings}</Text>
              {link(t.goals, 'goals')}
              <MealSettings t={t} language={language} value={values.meals} disabled={disabled}
                onChange={meals => update({ meals })} />
            </View>
            {choices(t.preferredPreparation,
              { all: t.all, raw: t.raw, cooked: t.cooked, last: t.lastPreparation },
              values.preparation, preparation => update({ preparation }))}
            {!localBuild && choices(catalog.mode, { online: catalog.online, local: catalog.local },
              values.localOnly ? 'local' : 'online', option => update({ localOnly: option === 'local' }))}
            <Text style={styles.note}>{localBuild || values.localOnly ? catalog.offline : catalog.privacy + ' ' + catalog.manual}</Text>
            <View>
              {link(t.myProducts, 'products')}
              {link(t.settingsRecipes, 'recipes')}
              {link(t.backup, 'backup')}
              <Pressable accessibilityRole="button" accessibilityLabel={t.sources} accessibilityState={{ expanded: details }}
                onPress={() => setDetails(!details)} style={styles.row}>
                <Text style={styles.link}>{t.sources}</Text>
                <Text style={styles.arrow}>{details ? '−' : '+'}</Text>
              </Pressable>
              {details && (
                <View style={styles.block}>
                  <Text style={styles.note}>{t.foodSource} ({foods.size})</Text>
                  <Text style={styles.note} selectable>{packageInfo.count
                    ? t.packages + ' · ' + packageInfo.count + ' · ' + packageInfo.updated
                      + (reviewCount ? '\n' + t.partialPackages + ' · ' + reviewCount : '') + '\n© Open Food Facts contributors · ODbL 1.0\nhttps://world.openfoodfacts.org\nhttps://opendatacommons.org/licenses/odbl/1-0/'
                    : t.noCatalog}</Text>
                  <Text style={styles.note} selectable>
                    {pikaInfo.source} · {pikaInfo.count} · {pikaInfo.updated}{'\n'}
                    {pikaInfo.added} {catalog.extra} · {pikaInfo.license}{'\n'}https://pikaproteiini.fi/agenteille
                  </Text>
                </View>
              )}
              <Text style={styles.note}>{Platform.OS === 'web' ? t.webOnly : t.localOnly}</Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 24, backgroundColor: colors.scrim },
  card: { width: '100%', maxWidth: 470, maxHeight: '100%', borderRadius: 24, backgroundColor: colors.surface, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 19, paddingRight: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderColor: colors.divider },
  title: { color: colors.primary, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted, borderRadius: 22 },
  content: { padding: 18, gap: 18 },
  block: { gap: 7 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 3, borderRadius: 17, backgroundColor: colors.muted },
  option: { flexGrow: 1, minHeight: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  pair: { flexBasis: '46%' },
  selected: { backgroundColor: colors.primary },
  optionText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  activeText: { color: colors.onPrimary },
  section: { fontSize: 19, fontWeight: '800', color: colors.primary, paddingTop: 4, paddingBottom: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 51, gap: 8,
    borderBottomWidth: 1, borderColor: colors.divider },
  pressed: { opacity: 0.6 },
  link: { color: colors.primary, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  arrow: { fontSize: 24, color: colors.primary },
  note: { color: colors.mutedText, fontSize: 14, lineHeight: 20, marginTop: 12 },
}));
