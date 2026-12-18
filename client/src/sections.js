// Each section defines its home card and the screen it opens.
import { Plate, Weights } from './components/Illustrations';
import NutritionScreen from './screens/NutritionScreen';
import TrainingScreen from './screens/TrainingScreen';

// Each key is also its URL fragment and translation key. Order sets the Home card order.
export const sections = {
  nutrition: {
    Screen: NutritionScreen,
    fullPage: true,
    Art: Plate,
    backgroundColor: '#DBF3BE',
    ink: '#123E2E',
  },
  training: {
    Screen: TrainingScreen,
    Art: Weights,
    backgroundColor: '#E1DFFB',
    ink: '#302955',
  },
};

export const sectionIds = Object.keys(sections);
