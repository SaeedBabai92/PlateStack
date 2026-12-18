// Connect the selected language and screen to the shared layout.
import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import Header from './src/components/Header';
import SectionLayout from './src/components/SectionLayout';
import { messages } from './src/i18n/messages';
import { useLanguage } from './src/i18n/useLanguage';
import { useNavigation } from './src/navigation';
import HomeScreen from './src/screens/HomeScreen';
import { sections } from './src/sections';
import { colors, layout } from './src/theme';

function Shell() {
  const { language, select, error, retry } = useLanguage();
  const { page, open } = useNavigation();
  const t = messages[language];
  const section = sections[page];
  const Screen = section?.Screen;

  useEffect(() => {
    if (Platform.OS === 'web') {
      document.documentElement.lang = language;
      document.title = t[page] + ' · PlateStack';
    }
  }, [language, page, t]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={[styles.layout, page === 'nutrition' && styles.diary]} keyboardShouldPersistTaps="handled">
        <Header language={language} onSelect={select} label={t.language} compact={page === 'nutrition'} />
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
            <Screen t={t} language={language} onBack={() => open('home')} />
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
  return <SafeAreaProvider><Shell /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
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
});
