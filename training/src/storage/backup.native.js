import { Directory } from 'expo-file-system';

export async function saveFile(name, text) {
  const folder = await Directory.pickDirectoryAsync();
  const file = folder.createFile(name, 'application/json');
  file.write(text);
  if (await file.text() !== text) throw new Error('Workout export verification failed');
}
