import { Text } from 'react-native';

import { typography } from '../theme';

export default function TrainingScreen({ t }) {
  return <Text style={typography.note}>{t.trainingNote}</Text>;
}
