// Show the selected nutrient for each day and compare the two daily averages.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { nutrients, shiftDay } from '../diary';
import { readDays } from '../storage/diary';
import { diaryTrends } from '../trends';
import { themedStyles } from '../ThemeProvider';

const accents = { kcal: '#CAF78B', protein: '#C4B6FF', carbs: '#FFBD75', fat: '#67DDC5' };

function Options({ items, selected, onChange, label }) {
  const styles = useStyles();
  return (
    <View style={styles.options}>
      {items.map(item => (
        <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === selected }}
          onPress={() => onChange(item)} style={[styles.option, styles.choice, item === selected && styles.active]}>
          <Text style={[styles.bold, item === selected && styles.white]}>{label(item)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Summary({ data, metric, language, t, onSelect }) {
  const styles = useStyles();
  const { current, previous } = data;
  const average = current.average[metric];
  const before = previous.average[metric];
  const unit = metric === 'kcal' ? ' kcal' : ' g';
  const amount = value => value.toLocaleString(language, { maximumFractionDigits: 1 }) + unit;
  const date = key => new Date(key + 'T12:00:00').toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-GB',
    { day: 'numeric', month: 'short' });
  const peak = Math.max(...current.rows.map(row => row.total?.[metric] ?? 0));
  const length = current.rows.length;

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.muted}>{t[metric]} · {t.dailyAverage}</Text>
        <View style={styles.row}>
          <Text style={styles.number}>{average === null ? t.noEntries : amount(average)}</Text>
          {average !== null && before !== null && (
            <Text style={[styles.bold, styles.chartLabel]}>{average > before ? '+' : ''}{amount(average - before)}</Text>
          )}
        </View>
        <Text style={styles.muted}>{t.loggedDays} {current.count}/{length}</Text>
        <View style={styles.plot} aria-hidden>
          {current.rows.map(({ date, total }) => (
            <View key={date} style={styles.column}>
              {total ? (
                <View style={[styles.bar, { height: peak ? 100 * total[metric] / peak : 0, backgroundColor: accents[metric] }]} />
              ) : <View style={styles.missing} />}
            </View>
          ))}
        </View>
        <View style={styles.row}>
          <Text style={styles.muted}>{date(current.rows[0].date)}</Text>
          <Text style={styles.muted}>{date(current.rows[length - 1].date)}</Text>
        </View>
        <View style={styles.comparison}>
          <Text style={styles.muted}>{t.previousPeriod} · {date(previous.rows[0].date)} – {date(previous.rows[length - 1].date)}</Text>
          <View style={styles.row}>
            <Text style={[styles.bold, styles.chartLabel]}>{before === null ? t.noEntries : amount(before)}</Text>
            <Text style={styles.muted}>{t.loggedDays} {previous.count}/{length}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.note}>{t.averageHint}</Text>
      <View>
        <Text style={styles.header} accessibilityRole="header">{t.history}</Text>
        {current.rows.slice().reverse().map(({ date: key, total }) => (
          <Pressable key={key} accessibilityRole="button" onPress={() => onSelect(key)}
            style={({ pressed }) => [styles.row, styles.day, pressed && styles.pressed]}>
            <Text style={styles.bold}>{date(key)}</Text>
            <Text style={styles.note}>{total ? amount(total[metric]) : t.noEntries}  ›</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

export default function DiaryTrends({ day, language, t, onSelect, onClose }) {
  const styles = useStyles();
  const [length, setLength] = useState(7);
  const [metric, setMetric] = useState('kcal');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setFailed(false);
    // Both endpoints are included. Fetch the preceding period in the same read.
    readDays(shiftDay(day, 1 - 2 * length), day).then(days => {
      if (active) setData(diaryTrends(days, day, length));
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [day, length, attempt]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={[styles.row, styles.head]}>
            <Text accessibilityRole="header" style={styles.header}>{t.trends}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.option}>
              <Text style={styles.bold}>{t.close}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>
            <Options items={[7, 30]} selected={length} onChange={setLength}
              label={size => size === 7 ? t.weekView : t.monthView} />
            <Options items={nutrients} selected={metric} onChange={setMetric} label={key => t[key]} />
            {failed ? (
              <>
                <Text accessibilityRole="alert" style={styles.note}>{t.diaryReadError}</Text>
                <Pressable accessibilityRole="button" style={styles.option} onPress={() => setAttempt(n => n + 1)}>
                  <Text style={styles.bold}>{t.retry}</Text>
                </Pressable>
              </>
            ) : data ? (
              <Summary data={data} metric={metric} language={language} t={t} onSelect={onSelect} />
            ) : <Text style={styles.note}>{t.loadingDiary}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 12 },
  sheet: { backgroundColor: colors.surface, width: '100%', maxWidth: 520, maxHeight: '94%', borderRadius: 24, overflow: 'hidden' },
  body: { padding: 16, gap: 12 },
  head: { paddingHorizontal: 16, paddingTop: 14 },
  header: { color: colors.primary, fontSize: 21, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderRadius: 16, backgroundColor: colors.muted },
  choice: { flexBasis: '43%', flexGrow: 1, paddingHorizontal: 6 },
  active: { backgroundColor: colors.primary },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  white: { color: colors.onPrimary },
  card: { padding: 16, gap: 6, backgroundColor: colors.brand, borderRadius: 20 },
  muted: { color: '#C5DCD2', fontSize: 14 },
  chartLabel: { color: colors.onBrand },
  number: { color: colors.onBrand, fontSize: 25, fontWeight: '700' },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 100, marginTop: 8 },
  column: { flex: 1, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 30, minHeight: 3, borderRadius: 4 },
  missing: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#8AA79A' },
  comparison: { borderTopWidth: 1, borderColor: '#FFFFFF33', paddingTop: 10, marginTop: 6, gap: 5 },
  note: { color: colors.mutedText, fontSize: 15, lineHeight: 21 },
  day: { minHeight: 48, borderBottomWidth: 1, borderColor: colors.divider },
  pressed: { backgroundColor: colors.muted },
}));
