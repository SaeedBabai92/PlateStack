/** @file Displays the PlateStack launch screen on both platforms. */

import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.screen}>
      <View style={styles.stack} accessible={false}>
        <View style={[styles.plate, styles.topPlate]} />
        <View style={styles.plate} />
        <View style={styles.plate} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        PlateStack
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F6F8F1',
    padding: 20,
    gap: 20,
  },
  stack: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: '#123C32',
    gap: 5,
  },
  plate: {
    width: 38,
    height: 7,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: '#F6F8F1',
  },
  topPlate: {
    backgroundColor: '#C4F37A',
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    letterSpacing: -1.5,
    textAlign: 'center',
    color: '#123C32',
  },
});
