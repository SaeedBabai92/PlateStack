// Group entries by meal but keep their original positions for edits.
import { Animated, PanResponder, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useEffect, useState } from 'react';
import { dayKey, defaultMeals, meals, shiftDay, validateDay } from '../diary';
import { diaryMeals } from '../mealPreferences';
import { isEditSwipe, mealRow } from '../mealRows';
import { servingLabel } from '../servings';
import { nutritionTotal } from '../nutrition';
import { readDay } from '../storage/diary';
import { copyMessages } from '../i18n/copyMessages';
import CopyMeal from './CopyMeal';
import { themedStyles, useTheme } from '../ThemeProvider';

const icons = {
  breakfast: ['#FFEBC8', 'M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 4v3M4 8l2 2M20 8l-2 2'],
  lunch: ['#DEF0CF', 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'],
  dinner: ['#EDE6FF', 'M20 15A9 9 0 1 1 9 3a9 9 0 0 0 11 12ZM17 3v5m-2.5-2.5h5'],
  snack: ['#FFE5D4', 'M12 8C2 3 2 15 7 20c2 2 3 0 5 0s3 2 5 0c5-5 5-17-5-12Zm0 0q0-5 5-6M12 7 8 3'],
  custom: ['#D7F2EF', 'M3 12h18a9 9 0 0 1-18 0ZM8 21h8M9 8V5m6 3V3'],
};

function swipeToEdit(edit) {
  if (Platform.OS !== 'android') return {};
  return PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => dx < -20 && Math.abs(dy) < 14,
    onPanResponderRelease: (_, { dx, dy }) => {
      if (isEditSwipe(dx, dy)) edit();
    },
  }).panHandlers;
}

export function Icon({ path, size = 21, color }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path d={path} fill="none" stroke={color ?? colors.primary} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// Briefly mark the meal that was saved, even when it is collapsed.
function SavedMark({ entry }) {
  const styles = useStyles();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    opacity.setValue(1);
    const fade = Animated.timing(opacity, { toValue: 0, delay: 750, duration: 300, useNativeDriver: Platform.OS !== 'web' });
    fade.start();
    return () => fade.stop();
  }, [entry, opacity]);
  return (
    <Animated.View pointerEvents="none" style={[styles.saved, { opacity }]}>
      <Icon path="M5 12l5 5L20 6" color="#143E34" />
    </Animated.View>
  );
}

export default function MealList({ t, language, entries, open, day, rawEntries, goals, onCopy, onReload, saved, onDayActions }) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(meals);
  const [previous, setPrevious] = useState([]);
  const [copyMeal, setCopyMeal] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const sourceDay = shiftDay(day, -1);
  const copy = copyMessages[language];
  const copyLabel = day === dayKey() ? copy.yesterday : copy.previous;
  const visible = t.visibleMeals ?? defaultMeals;

  useEffect(() => {
    let active = true;
    readDay(sourceDay).then(entries => {
      if (active) setPrevious(validateDay(entries));
    }).catch(() => {
      if (active) setPrevious(null);
    });
    return () => { active = false; };
  }, [sourceDay, attempt]);

  const energy = (items) => nutritionTotal(items).kcal.toLocaleString(language, { maximumFractionDigits: 1 }) + ' kcal';
  const toggle = (meal) => setExpanded((prev) => prev.includes(meal)
    ? prev.filter((key) => key !== meal) : [...prev, meal]);

  return (
    <View style={styles.list}>
      <View style={styles.row}>
        <Text style={styles.heading} accessibilityRole="header">{t.dayMeals}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.dayActions} style={styles.actions} onPress={onDayActions}>
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </Pressable>
      </View>
      {previous === null && (
        <View style={styles.row}>
          <Text accessibilityRole="alert" style={styles.note}>{copy.readError}</Text>
          <Pressable accessibilityRole="button" style={styles.copy} onPress={() => setAttempt(n => n + 1)}>
            <Text style={styles.bold}>{t.retry}</Text>
          </Pressable>
        </View>
      )}
      {diaryMeals(visible, entries).map((meal) => {
        const items = entries.map((entry, index) => ({ ...entry, index })).filter((entry) => entry.meal === meal);
        const [backgroundColor, path] = icons[meal] ?? icons.custom;
        const shown = expanded.includes(meal);
        const canAdd = visible.includes(meal);
        const add = () => open({ meal });
        return (
          <View key={meal} style={styles.card}>
            <View style={styles.row}>
              <Pressable style={styles.meal} accessibilityRole="button"
                accessibilityState={items.length ? { expanded: shown } : {}}
                onPress={items.length ? () => toggle(meal) : add}>
                <View style={[styles.icon, { backgroundColor }]}><Icon path={path} color="#143E34" />
                  {saved?.meal === meal && <SavedMark entry={saved} />}
                </View>
                <View style={styles.fill}>
                  <Text style={styles.name}>{t[meal]}</Text>
                  <Text style={styles.note}>{items.length ? energy(items) : t.noEntries}</Text>
                </View>
                {!!items.length && <Icon size={16} path={shown ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />}
              </Pressable>
              {canAdd && (
                <Pressable style={({ pressed }) => [styles.plus, pressed && styles.pressed]}
                  accessibilityRole="button" accessibilityLabel={t.addFood + ' · ' + t[meal]} onPress={add}>
                  <Icon path="M5 12h14M12 5v14" />
                </Pressable>
              )}
            </View>
            {shown && items.map((entry) => {
              const index = entry.index;
              const edit = () => open({ index, entry });
              const row = mealRow(entry, t, language);
              const amount = servingLabel(entry, t, language);
              const kcal = energy([entry]);
              return (
                <View key={index} {...swipeToEdit(edit)}>
                  <Pressable accessibilityRole="button" onPress={edit}
                    accessibilityLabel={[entry.name, amount, t[entry.preparation], kcal].join(' · ')}
                    style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
                    <View style={styles.fill}>
                      <Text style={styles.bold}>{row.name}</Text>
                      <Text style={styles.note}>{[amount, row.preparation].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <Text style={styles.note}>{kcal}</Text>
                    <Icon size={16} path="m5 15 11-11 4 4L9 19l-5 1Z M13 7l4 4" />
                  </Pressable>
                </View>
              );
            })}
            {canAdd && (shown || !items.length) && previous?.some(entry => entry.meal === meal) && (
              <Pressable accessibilityRole="button" onPress={() => setCopyMeal(meal)}
                style={({ pressed }) => [styles.copy, pressed && styles.pressed]}>
                <Icon size={17} path="M8 8h12v13H8zM15 5V3H4v13h1" />
                <Text style={styles.copyText}>{copyLabel} {t[meal].toLowerCase()}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      {copyMeal && (
        <CopyMeal t={t} language={language} meal={copyMeal} previous={previous} current={rawEntries}
          sourceDay={sourceDay} day={day} goals={goals} onCopy={onCopy}
          close={() => setCopyMeal(null)} onReload={onReload} />
      )}
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  actions: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.muted,
    justifyContent: 'center', alignItems: 'center', gap: 3 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
  heading: { color: colors.primary, fontSize: 21, fontWeight: '700', letterSpacing: -0.6 },
  copy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted,
    gap: 8, paddingHorizontal: 12, marginBottom: 12, minHeight: 48, borderRadius: 15 },
  copyText: { flexShrink: 1, color: colors.primary, fontSize: 15, fontWeight: '600' },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  card: { backgroundColor: colors.surface, borderColor: colors.divider, borderWidth: 1, borderRadius: 21, paddingHorizontal: 14 },
  meal: { flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 78, paddingVertical: 11 },
  saved: { position: 'absolute', width: 43, height: 43, alignItems: 'center', justifyContent: 'center',
    borderRadius: 15, backgroundColor: '#C4F37A' },
  icon: { width: 43, height: 43, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  fill: { flex: 1, minWidth: 0, gap: 3 },
  name: { color: colors.primary, fontSize: 17, fontWeight: '700' },
  note: { color: colors.mutedText, fontSize: 14 },
  plus: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: colors.muted },
  pressed: { opacity: 0.65 },
  item: { borderTopWidth: 1, borderTopColor: colors.divider, flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 13 },
}));
