// Load the selected day and keep its meals and totals in sync.
import { useEffect, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';

import { layout } from '../theme';
import { dayKey, shiftDay, demoGoals, validateDay, parseGoals } from '../diary';
import { readDay, readGoals, writeDay, writeGoals } from '../storage/diary';
import { nutritionTotal } from '../nutrition';
import { entryName } from '../foodSearch';
import DayActions from './DayActions';
import DayPlan from './DayPlan';
import DailyProgress from './DailyProgress';
import MealList, { Icon } from './MealList';
import DiaryForm from './DiaryForm';
import DiaryCalendar from './DiaryCalendar';
import DiaryTrends from './DiaryTrends';
import BackupPanel from './BackupPanel';
import RecipePanel from './RecipePanel';
import { themedStyles, useTheme } from '../ThemeProvider';

export default function NutritionScreen({ t, language, onBack, action, onAction, onRestore, preparation }) {
  const styles = useStyles();
  const { typography } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 820 && fontScale < 1.4;
  const narrow = width < 540;
  const iconsOnly = width < 390 || fontScale > 1.15;
  const [day, setDay] = useState(dayKey);
  const [today, setToday] = useState(dayKey);
  const [editor, setEditor] = useState(null);
  const [panel, setPanel] = useState(null);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [undo, setUndo] = useState(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  const [notice, setNotice] = useState('');
  const [restored, setRestored] = useState(false);

  // Settings can open a diary action directly from the home screen.
  useEffect(() => {
    if (!action) return;
    if (action === 'goals' || action === 'products') {
      if (failed) {
        onAction(null);
        return;
      }
      if (data?.day !== day) return;
      setEditor(action === 'goals' ? { type: 'goals' } : { meal: t.visibleMeals[0], library: true });
    } else {
      setRestored(false);
      setPanel(action);
    }
    onAction(null);
  }, [action, onAction, data, day, failed, t]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = dayKey();
      if (today !== now && !editor && !panel) {
        setToday(now);
        if (day === today) setDay(now);
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [day, today, editor, panel]);

  function selectDay(date) {
    setPanel(null);
    if (day === date) setAttempt((count) => count + 1);
    else setDay(date);
  }

  useEffect(() => {
    let active = true;
    setUndo(null);
    setNotice('');
    setSaved(null);
    setFailed(false);
    setData(null);
    Promise.all([readDay(day), readGoals()]).then(([entries, savedGoals]) => {
      if (!active) return;
      const goals = savedGoals === undefined ? demoGoals : parseGoals(savedGoals);
      if (!goals) throw new Error('Invalid goals');
      setData({ day, entries: validateDay(entries), goals });
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [day, attempt]);

  function closeEditor(reloadDay = false) {
    setEditor(null);
    if (reloadDay) setAttempt((count) => count + 1);
  }

  async function saveDay(next, message = 'mealCopied') {
    await writeDay(day, validateDay(next), data.entries);
    setUndo({ previous: data.entries, after: next, message });
    setSaved(null);
    setNotice('');
    setPanel(null);
    setData({ ...data, entries: next });
  }

  async function undoChange() {
    if (undoBusy || data.entries !== undo?.after) return;
    setUndoBusy(true);
    try {
      // Check the whole day before replacing it, in case another tab edited it.
      await writeDay(day, undo.previous, undo.after);
      setData(current => current?.entries === undo.after ? { ...current, entries: undo.previous } : current);
      setUndo(null);
      setNotice('');
    } catch (error) {
      if (error.name === 'DayChangedError') {
        setUndo(null);
        setAttempt(n => n + 1);
      } else setNotice('diaryWriteError');
    } finally {
      setUndoBusy(false);
    }
  }

  // Show the new values only after the device confirms the write.
  async function save(value, addNext, productToRemember, nextFood) {
    if (editor.type === 'goals') {
      await writeGoals(value, data.goals);
      setData({ ...data, goals: value });
    } else {
      const entries = [...data.entries];
      if (editor.index === undefined) entries.push(value);
      else if (value === null) entries.splice(editor.index, 1);
      else entries[editor.index] = value;
      await writeDay(day, validateDay(entries), data.entries, productToRemember);
      setSaved(value);
      setUndo(value === null ? { previous: data.entries, after: entries, message: 'deleted' } : null);
      setNotice('');
      setData({ ...data, entries });
      if (addNext) {
        setEditor({ meal: value.meal, query: nextFood });
        return;
      }
    }
    setEditor(null);
  }

  // Translate the display name only. The saved nutrients stay as logged.
  const entries = data?.entries.map((entry) => {
    return { ...entry, name: entryName(entry, language) };
  });
  const current = day === today;
  const date = new Date(day + 'T12:00:00').toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-GB',
    { day: 'numeric', month: 'short', year: 'numeric' });
  const label = current ? t.today : day === shiftDay(today, -1) ? t.yesterday : '';
  const shownDate = label ? label + ' · ' + date : date;

  return (
    <View style={styles.page}>
      <View style={styles.top}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t.home} style={styles.back}>
          <Icon path="M20 12H4m7-7-7 7 7 7" size={18} />
          {width >= 375 && fontScale < 1.15 && <Text style={styles.bold}>{t.home}</Text>}
        </Pressable>
        <View style={styles.date}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.previousDay} style={styles.arrow}
            onPress={() => setDay(shiftDay(day, -1))}>
            <Icon path="m15 6-6 6 6 6" size={18} />
          </Pressable>
          <Pressable disabled={current} accessibilityRole="button" accessibilityLabel={current ? shownDate : t.toToday + ' · ' + shownDate}
            onPress={() => setDay(today)} style={styles.dateLabel}>
            <Text style={styles.bold}>{shownDate}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t.nextDay} disabled={current}
            style={[styles.arrow, current && styles.disabled]} onPress={() => setDay(shiftDay(day, 1))}>
            <Icon path="m9 6 6 6-6 6" size={18} />
          </Pressable>
        </View>
      </View>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[typography.heading, narrow && styles.title, width < 340 && styles.smallTitle]}>{t.diary}</Text>
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.calendar} onPress={() => setPanel('calendar')} style={[styles.tool, narrow && styles.shortTool]}>
            <Icon path="M4 5h16v16H4zM4 10h16M8 3v4m8-4v4" size={18} />
            {!iconsOnly && <Text style={[styles.bold, narrow && styles.caption]}>{t.calendar}</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t.trends} onPress={() => setPanel('trends')} style={[styles.tool, narrow && styles.shortTool]}>
            <Icon path="M4 20h16M6 16v-5m6 5V4m6 12V8" size={18} />
            {!iconsOnly && <Text style={[styles.bold, narrow && styles.caption]}>{t.trends}</Text>}
          </Pressable>
        </View>
      </View>
      {['calendar', 'dayPlan', 'copyFrom', 'copyTo'].includes(panel) && (
        <DiaryCalendar startCopy={panel === 'copyFrom'} copyFrom={panel === 'copyTo' ? data?.entries : undefined}
          initialPlan={panel === 'dayPlan' ? day : null} day={day} today={today} language={language} t={t}
          onSelect={selectDay} onClose={() => setPanel(null)} />
      )}
      {panel === 'trends' && (
        <DiaryTrends day={day} language={language} t={t} onSelect={selectDay} onClose={() => setPanel(null)} />
      )}
      {panel === 'recipes' && <RecipePanel language={language} t={t} onClose={() => setPanel(null)} />}
      {panel === 'backup' && (
        <BackupPanel language={language} onClose={() => setPanel(null)} onRestored={() => {
          onRestore();
          setRestored(true);
          selectDay(day);
        }} />
      )}
      {failed ? (
        <View style={styles.notice}>
          <Text accessibilityRole="alert" style={styles.note}>{t.diaryReadError}</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt(attempt + 1)} style={styles.back}>
            <Text style={styles.bold}>{t.retry}</Text>
          </Pressable>
        </View>
      ) : data?.day !== day ? <Text style={styles.note}>{t.loadingDiary}</Text> : (
        <>
          {panel === 'dayActions' && (
            <DayActions t={t} date={shownDate} entries={data.entries}
              copyTo={() => setPanel('copyTo')} copyFrom={() => setPanel('copyFrom')}
              onClear={() => saveDay([], 'dayCleared')}
              onClose={reload => reload ? selectDay(day) : setPanel(null)} />
          )}
          <View style={[styles.columns, wide && styles.wide]}>
            <View style={[styles.left, wide && styles.column]}>
              <DayPlan key={day + ':' + attempt} day={day} language={language} onOpen={() => setPanel('dayPlan')} />
              <DailyProgress total={nutritionTotal(data.entries)} goals={data.goals} t={t} language={language}
                onEditGoals={() => setEditor({ type: 'goals' })} />
            </View>
            <View style={wide && styles.column}>
              {!!notice && <Text accessibilityLiveRegion="polite" style={styles.note}>{t[notice]}</Text>}
              {undo?.after === data.entries && (
                <View style={styles.confirmed}>
                  <Text style={styles.bold}>{t[undo.message]}</Text>
                  <Pressable accessibilityRole="button" disabled={undoBusy} style={styles.back} onPress={undoChange}>
                    <Text style={styles.link}>{t.undoCopy}</Text>
                  </Pressable>
                </View>
              )}
              <MealList saved={saved} key={day + ':' + attempt} t={t} language={language} entries={entries} open={setEditor}
                rawEntries={data.entries} goals={data.goals} day={day} onCopy={saveDay}
                onDayActions={() => setPanel('dayActions')}
                onReload={() => setAttempt(n => n + 1)} />
            </View>
          </View>
          {editor && (
            <DiaryForm preparation={preparation} key={data.entries.length} t={t} language={language} editor={editor} goals={data.goals} entries={data.entries}
              date={shownDate} close={closeEditor} save={save} />
          )}
        </>
      )}
      <View style={styles.bottom}>
        <Pressable style={styles.tool} accessibilityRole="button" onPress={() => setPanel('recipes')}>
          <Icon path="M5 4h14v16H5zM9 8h6M9 12h6M9 16h3" size={18} />
          <Text style={styles.bold}>{t.myRecipes}</Text>
        </Pressable>
      </View>
      {restored && <Text accessibilityLiveRegion="polite" style={styles.bold}>{t.restored}</Text>}
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  page: { gap: 9 },
  bottom: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'center', marginTop: 6 },
  confirmed: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.highlight, borderRadius: 16, paddingHorizontal: 14, marginBottom: 8 },
  link: { fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },
  title: { fontSize: 23, letterSpacing: -0.8 },
  smallTitle: { fontSize: 21 },
  caption: { fontSize: 12 },
  shortTool: { flexDirection: 'column', minWidth: 46, justifyContent: 'center', gap: 3, paddingHorizontal: 6, borderRadius: 14 },
  tools: { flexDirection: 'row', gap: 7 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 13,
    backgroundColor: colors.muted, borderRadius: 22 },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  back: { flexDirection: 'row', alignItems: 'center', minWidth: 44, minHeight: 44, gap: 6 },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  date: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.surface, maxWidth: '100%' },
  dateLabel: { flexShrink: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  columns: { gap: 15 },
  wide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  column: { flex: 1, minWidth: 0 },
  left: { gap: layout.gap },
  note: { color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  notice: { backgroundColor: colors.warning, gap: 7, borderRadius: 15, padding: 16 },
}));
