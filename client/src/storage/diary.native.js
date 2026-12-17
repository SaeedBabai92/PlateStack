import { openDatabaseAsync } from 'expo-sqlite';
import { createSqlDiary } from './diarySql';

export const { readDay, writeDay, readGoals, writeGoals } = createSqlDiary(
  () => openDatabaseAsync('platestack.db')
);
