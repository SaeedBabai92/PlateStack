import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { readPlans } from '../storage/diary';
import { dayCopyMessages } from '../i18n/dayCopyMessages';
import { themedStyles } from '../ThemeProvider';

export default function DayPlan({ day, language, onOpen }) {
  const styles = useStyles();
  const [planned, setPlanned] = useState(false);
  useEffect(() => {
    let active = true;
    setPlanned(false);
    readPlans(day, day).then(plans => {
      if (active) setPlanned(!!plans[day]);
    }).catch(() => {
      // The calendar reports storage errors and offers a retry.
      if (active) setPlanned(false);
    });
    return () => { active = false; };
  }, [day]);

  if (!planned) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={styles.button}>
      <Text style={styles.text}>{dayCopyMessages[language].viewPlan}</Text>
    </Pressable>
  );
}

const useStyles = themedStyles(colors => ({
  button: { minHeight: 46, justifyContent: 'center', backgroundColor: colors.highlight, borderRadius: 16 },
  text: { fontWeight: '700', color: colors.primary, fontSize: 15, textAlign: 'center', padding: 8 },
}));
