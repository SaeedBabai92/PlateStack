import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { parseLabel } from './labelOcr.js';

const reader = requireOptionalNativeModule('FoodBarcode');

export async function canScanLabel() {
  if (Platform.OS !== 'android' || !reader?.scanLabel || !reader?.canScanLabel) return false;
  try {
    return (await reader.canScanLabel()) === true;
  } catch {
    return false;
  }
}

export async function scanLabel() {
  if (!(await canScanLabel())) throw new Error('ERR_UNAVAILABLE');
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('ERR_PERMISSION');
  const lines = await reader.scanLabel();
  return lines === null ? null : parseLabel(lines);
}
