// Browse a month of diary entries without loading the entire history.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { monthStart, monthGrid, dailyCalories } from '../calendar';
import { readDays } from '../storage/diary';
import { colors } from '../theme';

export default function DiaryCalendar({ day, today, language, t, onSelect, onClose }) {
  const [month, setMonth] = useState(() => monthStart(day));
  const [calories, setCalories] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { first, last, weeks } = monthGrid(month);
  const until = last < today ? last : today;
  const locale = language === 'fi' ? 'fi-FI' : 'en-GB';
  const title = new Date(first + 'T12:00:00').toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  useEffect(() => {
    // A previous month may finish loading after the user has moved on.
    let active = true;
    setCalories(null);
    setFailed(false);
    readDays(first, until).then((days) => {
      if (active) setCalories(dailyCalories(days));
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [first, until, attempt]);

  function arrow(step, label, symbol) {
    const target = monthStart(first, step);
    const disabled = target > today;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
        style={[styles.arrow, disabled && styles.dim]} onPress={() => setMonth(target)}>
        <Text style={styles.symbol}>{symbol}</Text>
      </Pressable>
    );
  }

  function cell(date, index) {
    if (!date) return <View key={index} style={styles.column} />;
    const disabled = date > today;
    const selected = date === day;
    const kcal = calories?.[date];
    const energy = kcal === undefined ? '' : Math.round(kcal);
    const label = new Date(date + 'T12:00:00').toLocaleDateString(locale, { dateStyle: 'long' });
    return (
      <Pressable key={date} accessibilityRole="button" disabled={disabled}
        accessibilityState={{ selected, disabled }} accessibilityLabel={kcal === undefined ? label : label + ' · ' + energy + ' kcal'}
        style={[styles.column, styles.cell, date === today && styles.today, selected && styles.selected, disabled && styles.dim]}
        onPress={() => onSelect(date)}>
        <Text style={[styles.bold, selected && styles.white]}>{Number(date.slice(-2))}</Text>
        <Text style={[styles.energy, selected && styles.white]} numberOfLines={1} adjustsFontSizeToFit>
          {energy > 9999 ? '●' : energy}
        </Text>
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.row}>
            <Text accessibilityRole="header" style={styles.heading}>{t.calendar}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} onPress={onClose} style={styles.arrow}>
              <Text style={styles.symbol}>×</Text>
            </Pressable>
          </View>
          <ScrollView>
            <View style={styles.row}>
              {arrow(-12, t.previousYear, '«')}
              {arrow(-1, t.previousMonth, '‹')}
              <Text style={[styles.column, styles.bold]} accessibilityLiveRegion="polite">{title}</Text>
              {arrow(1, t.nextMonth, '›')}
              {arrow(12, t.nextYear, '»')}
            </View>
            <View style={styles.row}>
              {/* The second week always has seven dates, starting on Monday. */}
              {weeks[1].map((date) => (
                <Text key={date} style={[styles.column, styles.note]}>
                  {new Date(date + 'T12:00:00').toLocaleDateString(locale, { weekday: 'short' })}
                </Text>
              ))}
            </View>
            {weeks.map((week, i) => <View key={i} style={styles.row}>{week.map(cell)}</View>)}
            {failed ? (
              <View style={styles.warning}>
                <Text accessibilityRole="alert" style={styles.note}>{t.calendarError}</Text>
                <Pressable accessibilityRole="button" style={styles.button} onPress={() => setAttempt(attempt + 1)}>
                  <Text style={styles.bold}>{t.retry}</Text>
                </Pressable>
              </View>
            ) : <Text style={styles.note}>{calories ? t.dayEnergy : t.loadingDiary}</Text>}
          </ScrollView>
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => onSelect(today)}>
            <Text style={styles.bold}>{t.today}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0A251D77', justifyContent: 'center', alignItems: 'center', padding: 10 },
  sheet: { width: '100%', maxWidth: 450, maxHeight: '94%', borderRadius: 24, backgroundColor: '#FFF', padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.primary, fontSize: 22, fontWeight: '700', paddingLeft: 8 },
  arrow: { width: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: colors.primary, fontSize: 26 },
  column: { flex: 1, minWidth: 0 },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  note: { color: colors.mutedText, fontSize: 13, textAlign: 'center', paddingVertical: 9 },
  cell: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 14, marginVertical: 1 },
  today: { borderWidth: 1, borderColor: colors.primary },
  selected: { backgroundColor: colors.primary },
  energy: { color: colors.mutedText, fontSize: 11, minHeight: 14 },
  white: { color: colors.onPrimary },
  dim: { opacity: 0.3 },
  warning: { backgroundColor: colors.warning, borderRadius: 12, padding: 8 },
  button: { minHeight: 44, justifyContent: 'center', backgroundColor: colors.muted, borderRadius: 22, marginTop: 6 },
});
