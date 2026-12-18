// The Android app includes FoodSpeech. Expo Go can still use typed search.
import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

const speech = requireOptionalNativeModule('FoodSpeech');

export async function canListen(locale) {
  if (Platform.OS !== 'android' || Platform.Version < 33 || !speech?.canListen) return false;
  try {
    return (await speech.canListen(locale)) === true;
  } catch {
    return false;
  }
}

export async function listen(locale, signal) {
  if (signal.aborted) throw new Error('ERR_CANCELLED');
  if (!(await canListen(locale))) throw new Error('ERR_UNAVAILABLE');
  if (signal.aborted) throw new Error('ERR_CANCELLED');
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (signal.aborted) throw new Error('ERR_CANCELLED');
  if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('ERR_PERMISSION');
  const cancel = () => speech.cancel().catch(() => {});
  signal.addEventListener('abort', cancel, { once: true });
  try {
    return await speech.listen(locale);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}
