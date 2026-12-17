import { Text } from 'react-native';

import { typography } from '../theme';

export default function NutritionScreen({ t }) {
  return <Text style={typography.note}>{t.nutritionNote}</Text>;
}
