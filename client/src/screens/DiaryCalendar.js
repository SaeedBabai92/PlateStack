// Browse a month of diary entries without loading the entire history.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { monthStart, monthGrid, dailyCalories, nextWeek, toggleDates, readCopyTargets } from '../calendar';
import { shiftDay, validateDay } from '../diary';
import { dayCopyMessages, dayLabel } from '../i18n/dayCopyMessages';
import { readDays, readPlans } from '../storage/diary';
import CopyDay from './CopyDay';
import { themedStyles } from '../ThemeProvider';

export default function DiaryCalendar({ day, today, language, t, onSelect, onClose, initialPlan, startCopy, copyFrom }) {
  const styles = useStyles();
  const [month, setMonth] = useState(() => monthStart(day));
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState(copyFrom?.length ? 'targets' : startCopy ? 'source' : 'browse');
  const [source, setSource] = useState(() => copyFrom?.length ? { date: day, entries: copyFrom } : null);
  const [snapshots, setSnapshots] = useState(null);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState(false);
  const [targets, setTargets] = useState([]);
  const [plan, setPlan] = useState(initialPlan);
  const { first, last, weeks } = monthGrid(month);
  const picking = mode === 'targets';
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

  function selectDates(dates) {
    setReviewError(false);
    setTargets(current => toggleDates(current, dates));
  }

  async function review() {
    if (reviewing || !targets.length) return;
    setReviewing(true);
    setReviewError(false);
    try {
      setSnapshots(await readCopyTargets(targets, today, readDays, readPlans));
    } catch {
      setReviewError(true);
    } finally {
      setReviewing(false);
    }
  }

  function choose(date) {
    if (mode === 'source') {
      setSource({ date, entries: data.days[date] });
      setTargets([]);
      setMonth(monthStart(date < day ? day : date));
      setMode('targets');
    } else if (picking) {
      selectDates([date]);
    } else if (date > today) setPlan(date);
    else onSelect(date);
  }

  function back() {
    if (reviewing) return;
    setReviewError(false);
    if (picking && !copyFrom?.length) {
      setMonth(monthStart(source.date));
      setMode('source');
    } else if (mode === 'source' && !startCopy) setMode('browse');
    else onClose();
  }

  if (snapshots) {
    const destination = targets.includes(day) ? day : targets.find(date => date <= today) ?? day;
    return <CopyDay t={t} language={language} today={today} source={source.date} entries={source.entries}
      targets={targets} snapshots={snapshots} onBack={() => setSnapshots(null)} onDone={() => onSelect(destination)} />;
  }
  if (loaded && plan && data.plans[plan]) {
    return <CopyDay t={t} language={language} today={today} source={plan} entries={data.plans[plan]}
      existing={data.days[plan] ?? []} onBack={() => initialPlan ? onClose() : setPlan(null)} onDone={() => onSelect(day)} />;
  }

  function arrow(step, label, symbol) {
    const target = monthStart(first, step);
    const disabled = reviewing || (mode === 'source' && target > today);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
        style={[styles.arrow, disabled && styles.dim]} onPress={() => setMonth(target)}>
        <Text style={styles.symbol}>{symbol}</Text>
      </Pressable>
    );
  }

  function shortcut(label, dates) {
    const checked = dates.every(date => targets.includes(date));
    const disabled = reviewing || dates.some(date => date <= source.date);
    return (
      <Pressable key={label} accessibilityRole="button" disabled={disabled}
        accessibilityState={{ selected: checked, disabled }} aria-pressed={checked}
        style={[styles.shortcut, checked && styles.selected, disabled && styles.dim]}
        onPress={() => {
          selectDates(dates);
          setMonth(monthStart(dates[0]));
        }}>
        <Text style={[styles.shortText, checked && styles.white]}>{label}</Text>
      </Pressable>
    );
  }

  function cell(date, index) {
    if (!date) return <View key={index} style={styles.column} />;
    const planned = loaded && !!data.plans[date];
    const kcal = loaded ? data.calories[date] : undefined;
    let disabled = date > today && !planned;
    if (mode === 'source') disabled = date > today || kcal === undefined;
    const selected = picking ? targets.includes(date) : mode === 'browse' && date === day;
    if (picking) {
      const futureLog = date > today && kcal !== undefined;
      disabled = reviewing || !loaded || date <= source.date || (futureLog && !selected);
    }
    const energy = kcal === undefined ? '' : Math.round(kcal);
    const label = new Date(date + 'T12:00:00').toLocaleDateString(locale, { dateStyle: 'long' })
      + (planned ? ' · ' + labels.plan : '');
    return (
      <Pressable key={date} accessibilityRole="button" disabled={disabled}
        accessibilityState={{ selected, disabled }} aria-pressed={picking ? selected : undefined}
        accessibilityLabel={kcal === undefined ? label : label + ' · ' + energy + ' kcal'}
        style={[styles.column, styles.cell, date === today && styles.today, selected && styles.selected, disabled && styles.dim]}
        onPress={() => choose(date)}>
        <Text style={[styles.bold, selected && styles.white]}>{Number(date.slice(-2))}</Text>
        <Text style={[styles.energy, selected && styles.white]} numberOfLines={1} adjustsFontSizeToFit>
          {energy > 9999 ? '…' : energy}
        </Text>
        {picking && selected && <Text style={styles.tick} accessible={false}>✓</Text>}
        <View style={styles.dots} accessible={false}>
          {kcal !== undefined && <View style={[styles.dot, styles.logged]} />}
          {planned && <View style={[styles.dot, styles.planned]} />}
        </View>
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={back}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.row}>
            <Text accessibilityRole="header" style={styles.heading}>{mode === 'browse' ? t.calendar : labels.copyDay}</Text>
            {mode === 'browse' && (
              <Pressable accessibilityRole="button" style={[styles.copy, styles.selected]}
                onPress={() => {
                  if (first > today) setMonth(monthStart(today));
                  setMode('source');
                }}>
                <Text style={[styles.bold, styles.white]}>{labels.copyDay}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} disabled={reviewing} onPress={onClose} style={styles.arrow}>
              <Text style={styles.symbol}>×</Text>
            </Pressable>
          </View>
          <ScrollView key={mode} style={styles.scroll}>
            {mode === 'source' && (
              <>
                <Text style={styles.question} accessibilityLiveRegion="polite">{labels.pickSource}</Text>
                {loaded && !Object.keys(data.calories).length && <Text style={styles.note}>{labels.noEntries}</Text>}
              </>
            )}
            {picking && (
              <>
                <Text style={styles.question} accessibilityLiveRegion="polite">{labels.pickTargets}</Text>
                <Text style={styles.note}>{labels.from} · {dayLabel(source.date, language)}</Text>
                <View style={styles.shortcuts}>
                  {shortcut(t.today, [today])}
                  {shortcut(labels.tomorrow, [shiftDay(today, 1)])}
                  {shortcut(labels.nextWeek, nextWeek(today))}
                </View>
              </>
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
            ) : !loaded ? <Text style={styles.note}>{t.loadingDiary}</Text> : (
              <View style={styles.legend}>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, styles.logged]} />
                  <Text style={styles.note}>{labels.dayLog}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, styles.planned]} />
                  <Text style={styles.note}>{labels.plan}</Text>
                </View>
              </View>
            )}
            {picking && <Text style={styles.note}>{labels.targetHint}</Text>}
          </ScrollView>
          {reviewError && <Text accessibilityRole="alert" style={styles.note}>{t.calendarError}</Text>}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={reviewing} style={styles.button}
              onPress={mode === 'browse' ? () => onSelect(today) : back}>
              <Text style={styles.bold}>{mode === 'browse' ? t.today : labels.back}</Text>
            </Pressable>
            {picking && (
              <Pressable accessibilityRole="button" accessibilityLabel={labels.preview} disabled={!targets.length || reviewing}
                onPress={review} style={[styles.button, styles.selected, (!targets.length || reviewing) && styles.dim]}>
                <Text style={[styles.bold, styles.white]} accessibilityLiveRegion="polite">
                  {labels.preview}{targets.length > 0 ? ' (' + targets.length + ')' : ''}
                </Text>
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
  scroll: { flexShrink: 1 },
  copy: { minHeight: 44, flexShrink: 1, borderRadius: 22, justifyContent: 'center', paddingHorizontal: 15 },
  question: { color: colors.primary, fontSize: 17, fontWeight: '700', textAlign: 'center', paddingTop: 6 },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 4 },
  shortcut: { flexGrow: 1, minHeight: 44, paddingHorizontal: 7, justifyContent: 'center', borderRadius: 18, backgroundColor: colors.muted },
  shortText: { color: colors.primary, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tick: { position: 'absolute', top: 0, right: 3, fontSize: 11, color: colors.onPrimary, fontWeight: '700' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 9 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.surface },
  logged: { backgroundColor: '#16834D' },
  planned: { backgroundColor: '#2868DB' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.primary, fontSize: 21, fontWeight: '700', paddingLeft: 6, flex: 1 },
  arrow: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: colors.primary, fontSize: 26 },
  column: { flex: 1, minWidth: 0 },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  note: { color: colors.mutedText, fontSize: 13, textAlign: 'center', paddingVertical: 6 },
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
