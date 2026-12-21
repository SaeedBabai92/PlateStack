import { useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/ThemeProvider';
import Training from './src/training/Training';

function TrainingApp() {
  const { colors, dark } = useTheme();
  const [language, setLanguage] = useState('fi');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <View style={styles.screen}>
        <Training language={language} onLanguage={setLanguage} onBack={() => BackHandler.exitApp()} />
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider mode="system"><TrainingApp /></ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 850, alignSelf: 'center', paddingHorizontal: 14 },
});
