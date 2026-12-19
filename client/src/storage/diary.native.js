// Open the same local database for meals, favorites and goals.
import { openDatabaseAsync } from 'expo-sqlite';
import { createSqlDiary } from './diarySql';

export const {
  readDay, readDays, writeDay, readProducts, writeProduct,
  readGoals, writeGoals, readFavorites, writeFavorites,
  readPlans, updateDays, readMeals, writeMeals,
} = createSqlDiary(() => openDatabaseAsync('platestack.db'));
