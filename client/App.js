// Connect the selected language and screen to the shared layout.
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import Header from './src/components/Header';
import SectionLayout from './src/components/SectionLayout';
import { messages } from './src/i18n/messages';
import { useLanguage } from './src/i18n/useLanguage';
import { useNavigation } from './src/navigation';
import HomeScreen from './src/screens/HomeScreen';
import { sections } from './src/sections';
import { layout } from './src/theme';
import { ThemeProvider, useTheme, themedStyles } from './src/ThemeProvider';
import { usePreferences } from './src/usePreferences';
import { withMealNames } from './src/mealPreferences';
import Settings from './src/screens/Settings';

import { AllowLookup } from './src/useBarcodeLookup';

function Shell({ settings }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const [showSettings, setShowSettings] = useState(false);
  const [action, setAction] = useState(null);
  const { language, select, error, retry } = useLanguage();
  const { page, open } = useNavigation();
  const t = useMemo(() => withMealNames(messages[language], settings.values.meals, language),
    [language, settings.values.meals]);
  const section = sections[page];
  const Screen = section?.Screen;

  useEffect(() => {
    if (Platform.OS === 'web') {
      document.documentElement.lang = language;
      document.title = t[page] + ' · PlateStack';
    }
  }, [language, page, t]);

  function openDiary(action) {
    setShowSettings(false);
    setAction(action);
    if (page !== 'nutrition') open('nutrition');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {showSettings && <Settings t={t} language={language} select={select} settings={settings}
        onClose={() => setShowSettings(false)} openDiary={openDiary} />}
      <ScrollView contentContainerStyle={[styles.layout, page === 'nutrition' && styles.diary]} keyboardShouldPersistTaps="handled">
        <Header onSettings={() => setShowSettings(true)} label={t.settings} compact={page === 'nutrition'} />
        {error && (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.warning}>{t[error]}</Text>
            <Pressable onPress={retry} accessibilityRole="button" style={styles.retry}>
              <Text style={styles.retryLabel}>{t.retry}</Text>
            </Pressable>
          </View>
        )}
        <View style={[styles.content, section?.fullPage && styles.fullPage]} key={page}>
          {page === 'home' ? (
            <HomeScreen t={t} open={open} />
          ) : section.fullPage ? (
            <Screen t={t} language={language} onBack={() => { setAction(null); open('home'); }}
              action={action} onAction={setAction} onRestore={settings.reload} preparation={settings.values.preparation} />
          ) : (
            <SectionLayout section={section} title={t[page]} backLabel={t.home} onBack={() => open('home')}>
              <Screen t={t} />
            </SectionLayout>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  const settings = usePreferences();
  return (
    <SafeAreaProvider>
      <ThemeProvider mode={settings.values.theme}>
        <AllowLookup.Provider value={!settings.busy && !settings.error && !settings.values.localOnly}>
          <Shell settings={settings} />
        </AllowLookup.Provider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const useStyles = themedStyles(colors => ({
  safe: { flex: 1, backgroundColor: colors.background },
  layout: {
    flexGrow: 1, width: '100%', maxWidth: 1024, alignSelf: 'center', paddingHorizontal: layout.pageInset,
  },
  notice: {
    marginTop: layout.gap, paddingHorizontal: layout.gap, paddingTop: 14,
    borderRadius: 16, backgroundColor: colors.warning,
  },
  warning: { color: colors.warningText, fontSize: 16 },
  retry: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  retryLabel: { fontWeight: '700', fontSize: 16, textDecorationLine: 'underline', color: colors.warningText },
  diary: { paddingHorizontal: 14 },
  fullPage: { justifyContent: 'flex-start', paddingTop: 10 },
  content: { flexGrow: 1, justifyContent: 'center', paddingTop: 32, paddingBottom: 52 },
}));
