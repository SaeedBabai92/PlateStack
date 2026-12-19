// Browse a month of diary entries without loading the entire history.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { monthStart, monthGrid, dailyCalories } from '../calendar';
import { validateDay } from '../diary';
import { dayCopyMessages, dayLabel } from '../i18n/dayCopyMessages';
import { readDays, readPlans } from '../storage/diary';
import CopyDay from './CopyDay';
import { themedStyles } from '../ThemeProvider';

export default function DiaryCalendar({ day, today, language, t, onSelect, onClose, initialPlan }) {
  const styles = useStyles();
  const [month, setMonth] = useState(() => monthStart(day));
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState('browse');
  const [source, setSource] = useState(null);
  const [targets, setTargets] = useState([]);
  const [plan, setPlan] = useState(initialPlan);
  const { first, last, weeks } = monthGrid(month);
  const loaded = data?.first === first;
  const labels = dayCopyMessages[language];
  const locale = language === 'fi' ? 'fi-FI' : 'en-GB';
  const title = new Date(first + 'T12:00:00').toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  useEffect(() => {
    // A previous month may finish loading after the user has moved on.
    let active = true;
    setData(null);
    setFailed(false);
    Promise.all([readDays(first, last), readPlans(first, last)]).then(([days, plans]) => {
      if (!active) return;
      Object.values(plans).forEach(validateDay);
      setData({ first, days, plans, calories: dailyCalories(days) });
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [first, last, attempt]);

  function choose(date) {
    if (mode === 'source') {
      setSource({ date, entries: data.days[date] });
      setTargets([]);
      setMonth(monthStart(date < day ? day : date));
      setMode('targets');
    } else if (mode === 'targets') {
      setTargets(current => current.includes(date) ? current.filter(key => key !== date) : [...current, date].sort());
    } else if (date > today) setPlan(date);
    else onSelect(date);
  }

  function back() {
    if (mode === 'targets') {
      setMonth(monthStart(source.date));
      setMode('source');
    } else if (mode === 'source') setMode('browse');
    else onClose();
  }

  if (mode === 'preview') {
    const destination = targets.includes(day) ? day : targets.find(date => date <= today) ?? day;
    return <CopyDay t={t} language={language} today={today} source={source.date} entries={source.entries}
      targets={targets} onBack={() => setMode('targets')} onDone={() => onSelect(destination)} />;
  }
  if (loaded && plan && data.plans[plan]) {
    return <CopyDay t={t} language={language} today={today} source={plan} entries={data.plans[plan]}
      existing={data.days[plan] ?? []} onBack={() => initialPlan ? onClose() : setPlan(null)} onDone={() => onSelect(day)} />;
  }

  function arrow(step, label, symbol) {
    const target = monthStart(first, step);
    const disabled = mode === 'source' && target > today;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
        style={[styles.arrow, disabled && styles.dim]} onPress={() => setMonth(target)}>
        <Text style={styles.symbol}>{symbol}</Text>
      </Pressable>
    );
  }

  function cell(date, index) {
    if (!date) return <View key={index} style={styles.column} />;
    const planned = loaded && !!data.plans[date];
    const kcal = loaded ? data.calories[date] : undefined;
    let disabled = date > today && !planned;
    if (mode === 'source') disabled = date > today || kcal === undefined;
    if (mode === 'targets') disabled = !loaded || date <= source.date || planned || kcal !== undefined;
    const selected = mode === 'targets' ? targets.includes(date) : mode === 'browse' && date === day;
    const energy = kcal === undefined ? '' : Math.round(kcal);
    const label = new Date(date + 'T12:00:00').toLocaleDateString(locale, { dateStyle: 'long' })
      + (planned ? ' · ' + labels.plan : '');
    return (
      <Pressable key={date} accessibilityRole="button" disabled={disabled}
        accessibilityState={{ selected, disabled }} accessibilityLabel={kcal === undefined ? label : label + ' · ' + energy + ' kcal'}
        style={[styles.column, styles.cell, date === today && styles.today, selected && styles.selected, disabled && styles.dim]}
        onPress={() => choose(date)}>
        <Text style={[styles.bold, selected && styles.white]}>{Number(date.slice(-2))}</Text>
        <Text style={[styles.energy, selected && styles.white]} numberOfLines={1} adjustsFontSizeToFit>
          {planned ? '◇ ' : ''}{energy > 9999 ? '●' : energy}
        </Text>
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={back}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.row}>
            <Text accessibilityRole="header" style={styles.heading}>{mode === 'browse' ? t.calendar : labels.copyDay}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} onPress={onClose} style={styles.arrow}>
              <Text style={styles.symbol}>×</Text>
            </Pressable>
          </View>
          <ScrollView key={mode}>
            {mode === 'source' && (
              <Text style={styles.note} accessibilityLiveRegion="polite">
                {loaded && !Object.keys(data.days).length ? labels.noEntries : labels.pickSource}
              </Text>
            )}
            {mode === 'targets' && (
              <View>
                <Text style={styles.bold}>{labels.from} · {dayLabel(source.date, language)}</Text>
                <Text style={styles.note}>{labels.pickTargets} {labels.targetHint}</Text>
              </View>
            )}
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
            ) : (
              <Text style={styles.note} accessibilityLiveRegion="polite">
                {!loaded ? t.loadingDiary : mode === 'targets' ? labels.targets + ' · ' + targets.length
                  : t.dayEnergy + (Object.keys(data.plans).length ? ' · ◇ ' + labels.plan : '')}
              </Text>
            )}
          </ScrollView>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" style={styles.button}
              onPress={mode === 'browse' ? () => onSelect(today) : back}>
              <Text style={styles.bold}>{mode === 'browse' ? t.today : labels.back}</Text>
            </Pressable>
            {mode === 'browse' && (
              <Pressable accessibilityRole="button" style={[styles.button, styles.selected]}
                onPress={() => { setMonth(monthStart(day)); setMode('source'); }}>
                <Text style={[styles.bold, styles.white]}>{labels.copyDay}</Text>
              </Pressable>
            )}
            {mode === 'targets' && (
              <Pressable accessibilityRole="button" disabled={!targets.length} onPress={() => setMode('preview')}
                style={[styles.button, styles.selected, !targets.length && styles.dim]}>
                <Text style={[styles.bold, styles.white]}>{labels.preview}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 10 },
  sheet: { width: '100%', maxWidth: 450, maxHeight: '94%', borderRadius: 24, backgroundColor: colors.surface, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.primary, fontSize: 22, fontWeight: '700', paddingLeft: 8, flexShrink: 1 },
  arrow: { width: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: colors.primary, fontSize: 26 },
  column: { flex: 1, minWidth: 0 },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  note: { color: colors.mutedText, fontSize: 13, textAlign: 'center', paddingVertical: 9 },
  cell: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 14, margin: 1 },
  today: { borderWidth: 1, borderColor: colors.primary },
  selected: { backgroundColor: colors.primary },
  energy: { color: colors.mutedText, fontSize: 11, minHeight: 14 },
  white: { color: colors.onPrimary },
  dim: { opacity: 0.46 },
  warning: { backgroundColor: colors.warning, borderRadius: 12, padding: 8 },
  actions: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, minHeight: 46, justifyContent: 'center', backgroundColor: colors.muted, borderRadius: 23, marginTop: 6 },
}));
