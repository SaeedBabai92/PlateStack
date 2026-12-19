import { Text } from 'react-native';

import { useTheme } from '../ThemeProvider';

export default function TrainingScreen({ t }) {
  const { typography } = useTheme();
  return <Text style={typography.note}>{t.trainingNote}</Text>;
}
