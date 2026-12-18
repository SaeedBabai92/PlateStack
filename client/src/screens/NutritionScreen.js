// Load the selected day and keep its meals and totals in sync.
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { colors, layout, typography } from '../theme';
import { dayKey, shiftDay, demoGoals, validateDay, parseGoals } from '../diary';
import { readDay, readGoals, readProducts, writeDay, writeGoals } from '../storage/diary';
import { updatedRecipe } from '../products';
import { nutritionTotal } from '../nutrition';
import { entryName, recentFoods } from '../foodSearch';
import { servingLabel } from '../servings';
import DailyProgress from './DailyProgress';
import MealList, { Icon } from './MealList';
import DiaryForm from './DiaryForm';
import DiaryCalendar from './DiaryCalendar';
import DiaryTrends from './DiaryTrends';
import BackupPanel from './BackupPanel';
import RecipePanel from './RecipePanel';

const recipeLabels = {
  fi: { previous: 'Aiempi kirjaus', current: 'Päivitetty resepti' },
  en: { previous: 'Previous entry', current: 'Updated recipe' },
};

export default function NutritionScreen({ t, language, onBack }) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 820 && fontScale < 1.4;
  const narrow = width < 540;
  const [day, setDay] = useState(dayKey);
  const [today, setToday] = useState(dayKey);
  const [editor, setEditor] = useState(null);
  const [panel, setPanel] = useState(null);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [undo, setUndo] = useState(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [restored, setRestored] = useState(false);
  const [recipes, setRecipes] = useState([]);

  // The recipe editor can update a batch without writing a new meal.
  useEffect(() => {
    if (panel || !data?.entries.some(entry => entry.recipe)) return;
    let active = true;
    readProducts().then(products => {
      if (active) setRecipes(products.filter(item => item.recipe));
    }).catch(() => {
      if (active) setRecipes(null);
    });
    return () => { active = false; };
  }, [data?.entries, panel]);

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

  async function copyMeal(next) {
    await writeDay(day, validateDay(next), data.entries);
    setUndo({ previous: data.entries, copied: next });
    setData({ ...data, entries: next });
  }

  async function undoCopy() {
    if (undoBusy || data.entries !== undo?.copied) return;
    setUndoBusy(true);
    try {
      // Check the whole day before replacing it, in case another tab edited it.
      await writeDay(day, undo.previous, undo.copied);
      setData(current => current?.entries === undo.copied ? { ...current, entries: undo.previous } : current);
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
      setUndo(null);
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
  function shortcut(entry, i, version) {
    const kcal = version && nutritionTotal([entry]).kcal.toLocaleString(language, { maximumFractionDigits: 1 });
    const detail = version ? ' · ' + recipeLabels[language][version] + ' · ' + kcal + ' kcal' : '';
    return (
      <Pressable key={i} style={styles.pill} onPress={() => setEditor({ entry })}
        accessibilityRole="button" accessibilityLabel={t.repeat + ' · ' + entry.name + ' · ' + t[entry.preparation] + detail}>
        <Text style={styles.note}>+ {entry.name} · {servingLabel(entry, t, language)}{detail}</Text>
      </Pressable>
    );
  }

  const shortcuts = entries?.length > 0 && (
    <View style={styles.copy}>
      <Text style={styles.bold}>{t.repeat}</Text>
      {recipes === null && <Text style={styles.note}>{t.productsError}</Text>}
      <View style={styles.pills}>
        {recentFoods(entries, 4).map((entry, i) => {
          const updated = updatedRecipe(entry, recipes ?? []);
          if (!updated) return shortcut(entry, i);
          return [shortcut(entry, i, 'previous'), shortcut(updated, i + '-updated', 'current')];
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.page}>
      <View style={styles.top}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t.home} style={styles.back}>
          <Icon path="M20 12H4m7-7-7 7 7 7" size={18} />
          {width >= 340 && <Text style={styles.bold}>{t.home}</Text>}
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
          <Pressable accessibilityRole="button" onPress={() => setPanel('calendar')} style={[styles.tool, narrow && styles.shortTool]}>
            <Icon path="M4 5h16v16H4zM4 10h16M8 3v4m8-4v4" size={18} />
            <Text style={[styles.bold, narrow && styles.caption]}>{t.calendar}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setPanel('trends')} style={[styles.tool, narrow && styles.shortTool]}>
            <Icon path="M4 20h16M6 16v-5m6 5V4m6 12V8" size={18} />
            <Text style={[styles.bold, narrow && styles.caption]}>{t.trends}</Text>
          </Pressable>
        </View>
      </View>
      {panel === 'calendar' && (
        <DiaryCalendar day={day} today={today} language={language} t={t}
          onSelect={selectDay} onClose={() => setPanel(null)} />
      )}
      {panel === 'trends' && (
        <DiaryTrends day={day} language={language} t={t} onSelect={selectDay} onClose={() => setPanel(null)} />
      )}
      {panel === 'recipes' && <RecipePanel language={language} t={t} onClose={() => setPanel(null)} />}
      {panel === 'backup' && (
        <BackupPanel language={language} onClose={() => setPanel(null)} onRestored={() => {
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
          <View style={[styles.columns, wide && styles.wide]}>
            <View style={[styles.left, wide && styles.column]}>
              <DailyProgress total={nutritionTotal(data.entries)} goals={data.goals} t={t} language={language}
                onEditGoals={() => setEditor({ type: 'goals' })} />
              {wide && shortcuts}
            </View>
            <View style={wide && styles.column}>
              {!!notice && <Text accessibilityLiveRegion="polite" style={styles.note}>{t[notice]}</Text>}
              {undo?.copied === data.entries && (
                <View style={styles.confirmed}>
                  <Text style={styles.bold}>{t.mealCopied}</Text>
                  <Pressable accessibilityRole="button" disabled={undoBusy} style={styles.back} onPress={undoCopy}>
                    <Text style={styles.link}>{t.undoCopy}</Text>
                  </Pressable>
                </View>
              )}
              <MealList key={day + ':' + attempt} t={t} language={language} entries={entries} open={setEditor}
                rawEntries={data.entries} goals={data.goals} day={day} onCopy={copyMeal}
                onReload={() => setAttempt(n => n + 1)} />
            </View>
            {!wide && shortcuts}
          </View>
          {editor && (
            <DiaryForm key={data.entries.length} t={t} language={language} editor={editor} goals={data.goals} entries={data.entries}
              date={shownDate} close={closeEditor} save={save} />
          )}
        </>
      )}
      <View style={styles.bottom}>
        <Pressable style={styles.tool} accessibilityRole="button" onPress={() => setPanel('recipes')}>
          <Icon path="M5 4h14v16H5zM9 8h6M9 12h6M9 16h3" size={18} />
          <Text style={styles.bold}>{t.myRecipes}</Text>
        </Pressable>
        <Pressable style={styles.back} accessibilityRole="button"
          onPress={() => { setRestored(false); setPanel('backup'); }}>
          <Icon path="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" size={18} />
          <Text style={styles.bold}>{t.backup}</Text>
        </Pressable>
      </View>
      {restored && <Text accessibilityLiveRegion="polite" style={styles.bold}>{t.restored}</Text>}
      <Text style={styles.storage}>{Platform.OS === 'web' ? t.webOnly : t.localOnly}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 11 },
  bottom: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'center', marginTop: 6 },
  confirmed: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#E1F1D1', borderRadius: 16, paddingHorizontal: 14, marginBottom: 8 },
  link: { fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },
  title: { fontSize: 23, letterSpacing: -0.8 },
  smallTitle: { fontSize: 21 },
  caption: { fontSize: 12 },
  shortTool: { flexDirection: 'column', justifyContent: 'center', gap: 3, paddingHorizontal: 5, borderRadius: 12 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 13,
    backgroundColor: colors.muted, borderRadius: 22 },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  back: { flexDirection: 'row', alignItems: 'center', minWidth: 44, minHeight: 44, gap: 6 },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  date: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, borderWidth: 1, borderColor: colors.divider, backgroundColor: '#FFF', maxWidth: '100%' },
  dateLabel: { flexShrink: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  arrow: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  columns: { gap: 15 },
  wide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  column: { flex: 1, minWidth: 0 },
  left: { gap: layout.gap },
  copy: { gap: 6, flexShrink: 1 },
  note: { color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  pill: { maxWidth: '100%', minHeight: 44, borderRadius: 20, backgroundColor: '#EAF3DF', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  storage: { color: '#52695C', fontSize: 13 },
  notice: { backgroundColor: colors.warning, gap: 7, borderRadius: 15, padding: 16 },
});
