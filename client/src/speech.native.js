// The Android app includes FoodSpeech. Expo Go can still use typed search.
import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

const speech = requireOptionalNativeModule('FoodSpeech');

export async function listen(locale, signal) {
  if (!speech || Platform.OS !== 'android' || Platform.Version < 31) {
    throw new Error('ERR_UNAVAILABLE');
  }
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (signal.aborted) throw new Error('ERR_CANCELLED');
  if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('ERR_PERMISSION');
  signal.addEventListener('abort', () => speech.cancel(), { once: true });
  return speech.listen(locale);
}
