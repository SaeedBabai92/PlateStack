import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

const reader = requireOptionalNativeModule('FoodBarcode');

// Checking support must not ask for permission or open the camera.
export async function canScan() {
  if (Platform.OS !== 'android' || !reader?.canScan || !reader?.scan) return false;
  try {
    return (await reader.canScan()) === true;
  } catch {
    return false;
  }
}

export async function scan(prompt = '') {
  if (!(await canScan())) throw new Error('ERR_UNAVAILABLE');
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('ERR_PERMISSION');
  return reader.scan(prompt);
}
