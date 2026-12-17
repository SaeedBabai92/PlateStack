/** @file Keeps the language switcher visible while the user moves between screens. */

import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { messages } from './src/i18n/messages';
import { useLanguage } from './src/i18n/useLanguage';
import { useNavigation } from './src/navigation';
import { SectionPicker, SectionView } from './src/screens/HomeScreen';

const languages = { fi: 'Suomi', en: 'English' };

/** Shows short language codes with full names for screen readers. */
function Header({ language, onSelect, label }) {
  return (
    <View style={styles.header}>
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

/** Updates the visible screen and the browser title from the same translation. */
function Shell() {
  const { language, select, error, retry } = useLanguage();
  const { page, open } = useNavigation();
  const t = messages[language];

  useEffect(() => {
    if (Platform.OS === 'web') {
      document.documentElement.lang = language;
      document.title = t[page] + ' · PlateStack';
    }
  }, [language, page, t]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.layout}>
        <Header language={language} onSelect={select} label={t.language} />
        {error && (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.warning}>{t[error]}</Text>
            <Pressable onPress={retry} accessibilityRole="button" style={styles.retry}>
              <Text style={styles.retryLabel}>{t.retry}</Text>
            </Pressable>
          </View>
        )}
        <View style={styles.content} key={page}>
          {page === 'home'
            ? <SectionPicker t={t} open={open} />
            : <SectionView t={t} page={page} onBack={() => open('home')} />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Provides screen insets so the header stays clear of system controls. */
export default function App() {
  return <SafeAreaProvider><Shell /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8F9F4' },
  layout: { flexGrow: 1, width: '100%', maxWidth: 1024, alignSelf: 'center', paddingHorizontal: 20 },
  header: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1, borderColor: '#DFE4DA',
  },
  brand: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  name: { fontSize: 22, fontWeight: '800', letterSpacing: -1, color: '#143E34' },
  mark: {
    width: 36, height: 36, backgroundColor: '#143E34', borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', gap: 3,
  },
  plate: { width: 19, height: 4, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: '#FAFFF8' },
  topPlate: { backgroundColor: '#C4F37A' },
  switcher: { flexDirection: 'row', borderRadius: 28, padding: 3, backgroundColor: '#E8EDE5' },
  option: { minWidth: 48, minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 24 },
  active: { backgroundColor: '#143E34' },
  pressed: { opacity: 0.7 },
  label: { fontWeight: '700', fontSize: 15, color: '#355347' },
  selected: { color: '#FFFFFF' },
  notice: { marginTop: 16, paddingHorizontal: 16, paddingTop: 14, borderRadius: 16, backgroundColor: '#FFEBD7' },
  warning: { color: '#623315', fontSize: 16 },
  retry: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  retryLabel: { fontWeight: '700', fontSize: 16, textDecorationLine: 'underline', color: '#623315' },
  content: { flexGrow: 1, justifyContent: 'center', paddingTop: 32, paddingBottom: 52 },
});
