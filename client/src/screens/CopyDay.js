import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { copyDay, occupiedTargets, logPlan, removePlan, undoChanges } from '../dayCopy';
import { meals } from '../diary';
import { entryName } from '../foodSearch';
import { dayCopyMessages, dayLabel } from '../i18n/dayCopyMessages';
import { copyConflictMessages } from '../i18n/copyConflictMessages';
import { nutritionTotal } from '../nutrition';
import { servingLabel } from '../servings';
import { updateDays } from '../storage/diary';
import { themedStyles } from '../ThemeProvider';

export default function CopyDay({ t, language, today, source, entries, targets = [], snapshots, existing, onBack, onDone }) {
  const styles = useStyles();
  // For a plan we know which meals were already logged on that day.
  const plan = existing !== undefined;
  const future = plan && source > today;
  const groups = meals.filter(meal => entries.some(entry => entry.meal === meal));
  const taken = meal => existing?.some(entry => entry.meal === meal);
  const [selected, setSelected] = useState(() => groups.filter(meal => !taken(meal) && !future));
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const labels = dayCopyMessages[language];
  const conflict = copyConflictMessages[language];
  const format = date => dayLabel(date, language);
  const logged = targets.filter(date => date <= today);
  const planned = targets.filter(date => date > today);
  const additions = entries.filter(entry => future || selected.includes(entry.meal));
  const total = nutritionTotal(additions);
  const occupied = occupiedTargets(targets, snapshots, today, additions);
  const hasDiary = occupied.some(row => !row.planned);
  const hasPlan = occupied.some(row => row.planned);
  const keepPlan = logged.some(date => snapshots[date].plan.length);
  const kcal = value => value.toLocaleString(language, { maximumFractionDigits: 1 }) + ' kcal';
  const stale = error === labels.stale;

  function warning() {
    if (mode === 'append' && occupied.some(row => row.duplicate)) return conflict.duplicate;
    if (mode !== 'replace') return '';
    if (hasDiary && hasPlan) return conflict.replaceBoth;
    return hasPlan ? conflict.replacePlan : conflict.replaceDiary;
  }

  const notice = error || (!result && warning());

  function confirmLabel() {
    if (removing) return labels.remove;
    if (plan) return labels.log;
    if (mode === 'append') return conflict.appendConfirm;
    if (mode === 'replace') return conflict.replaceConfirm;
    return labels.confirm;
  }

  function toggle(meal) {
    setError('');
    setSelected(current => current.includes(meal) ? current.filter(key => key !== meal) : [...current, meal]);
  }

  async function save(buildChanges, message) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      // Build changes inside the error handler too. A combined portion can
      // exceed the supported total even when the two days were valid.
      const changes = buildChanges();
      await updateDays(changes);
      setResult({ message, undo: result ? null : undoChanges(changes) });
      setRemoving(false);
    } catch (failure) {
      setError(failure.name === 'DayChangedError' ? labels.stale : t.diaryWriteError);
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!plan) {
      return save(() => copyDay({ source, entries, targets, selected, today, snapshots, mode }), labels.saved);
    }
    if (removing) return save(() => removePlan(source, entries), labels.removed);
    return save(() => logPlan({ date: source, plan: entries, entries: existing, selected, today }), labels.logged);
  }

  function back() {
    if (busy) return;
    if (result || stale) return onDone();
    if (removing) setRemoving(false);
    else onBack();
  }

  function button(label, action, primary = false, disabled = false) {
    return (
      <Pressable accessibilityRole="button" onPress={action} disabled={disabled || busy}
        style={[styles.button, primary && styles.primary, (disabled || busy) && styles.dim]}>
        <Text style={[styles.bold, primary && styles.inverse]}>{label}</Text>
      </Pressable>
    );
  }

  function choice(key) {
    const checked = mode === key;
    return (
      <Pressable accessibilityRole="button" accessibilityState={{ selected: checked }} aria-pressed={checked} disabled={busy || stale}
        style={[styles.button, checked && styles.primary]} onPress={() => {
          setError('');
          setMode(key);
        }}>
        <Text style={[styles.bold, checked && styles.inverse]}>{conflict[key]}</Text>
      </Pressable>
    );
  }

  function conflictPreview() {
    if (!occupied.length) return null;
    return (
      <View style={styles.conflicts}>
        <Text style={styles.bold}>{conflict.title}</Text>
        {occupied.map(row => (
          <View key={row.date} style={styles.row}>
            <Text style={styles.text}>
              {format(row.date)} · {row.planned ? labels.plan : conflict.entries} ({row.count})
            </Text>
            <Text style={styles.text}>
              {kcal(row.kcal)}{mode && ' → ' + kcal(mode === 'append' ? row.kcal + total.kcal : total.kcal)}
            </Text>
          </View>
        ))}
        <View style={styles.row}>{choice('append')}{choice('replace')}</View>
      </View>
    );
  }

  function mealRow(meal) {
    const foods = entries.filter(entry => entry.meal === meal);
    const checked = selected.includes(meal);
    const disabled = future || !!taken(meal) || busy || stale;
    return (
      <Pressable key={meal} disabled={disabled} onPress={() => toggle(meal)}
        accessibilityRole={future ? undefined : 'checkbox'} aria-checked={future ? undefined : checked}
        accessibilityState={future ? undefined : { checked, disabled }}
        style={[styles.meal, checked && styles.checked]}>
        <View style={styles.row}>
          <Text style={styles.bold}>{future ? '' : checked ? '✓  ' : '○  '}{t[meal]}</Text>
          <Text style={styles.text}>{kcal(nutritionTotal(foods).kcal)}</Text>
        </View>
        {foods.map((food, i) => (
          <Text key={i} style={styles.text}>{entryName(food, language)} · {servingLabel(food, t, language)}</Text>
        ))}
        {taken(meal) && <Text style={styles.text}>{labels.taken}</Text>}
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={back}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text accessibilityRole="header" style={styles.heading}>{plan ? labels.plan : labels.confirmation}</Text>
          <ScrollView key={result ? 'result' : removing ? 'delete' : 'preview'} contentContainerStyle={styles.body}>
            {result ? (
              <Text style={styles.bold} accessibilityLiveRegion="polite">{result.message}</Text>
            ) : removing ? (
              <Text accessibilityRole="alert" style={styles.text}>{format(source)} · {labels.removePrompt}</Text>
            ) : (
              <>
                <Text style={styles.bold}>{plan ? format(source) : labels.from + ' · ' + format(source)}</Text>
                {!!logged.length && <Text style={styles.text}>{labels.logDates} · {logged.map(format).join(', ')}</Text>}
                {!!planned.length && <Text style={styles.text}>{labels.planDates} · {planned.map(format).join(', ')}</Text>}
                {future && <Text style={styles.text}>{labels.upcoming}</Text>}
                {keepPlan && <Text style={styles.text}>{conflict.keepPlan}</Text>}
                {conflictPreview()}
                {groups.map(mealRow)}
                <Text style={styles.bold}>{labels.perDay} · {kcal(total.kcal)}</Text>
                {plan && !stale && button(labels.remove, () => setRemoving(true))}
              </>
            )}
          </ScrollView>
          {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
          {result || stale ? (
            <View style={styles.row}>
              {result?.undo && !stale && button(t.undoCopy, () => save(() => result.undo, labels.undone))}
              {button(labels.done, back, true)}
            </View>
          ) : (
            <View style={styles.row}>
              {button(removing ? t.cancel : labels.back, back)}
              {(!future || removing) && button(confirmLabel(), confirm, true,
                !removing && (!selected.length || (occupied.length > 0 && !mode)))}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 10 },
  sheet: { width: '100%', maxWidth: 450, maxHeight: '94%', borderRadius: 24, backgroundColor: colors.surface, padding: 16, gap: 12 },
  heading: { color: colors.primary, fontSize: 22, fontWeight: '700' },
  body: { gap: 10 },
  conflicts: { gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: colors.divider },
  meal: { gap: 5, padding: 12, borderWidth: 1, borderColor: colors.divider, borderRadius: 16, minHeight: 48 },
  checked: { backgroundColor: colors.highlight, borderColor: colors.primary },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' },
  button: { flexGrow: 1, minHeight: 48, borderRadius: 22, backgroundColor: colors.muted, padding: 10,
    justifyContent: 'center', alignItems: 'center', maxWidth: '100%' },
  primary: { backgroundColor: colors.primary },
  dim: { opacity: 0.4 },
  text: { color: colors.mutedText, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  bold: { color: colors.primary, fontWeight: '700', fontSize: 15, flexShrink: 1 },
  inverse: { color: colors.onPrimary },
  error: { color: colors.warningText, backgroundColor: colors.warning, padding: 10, borderRadius: 12 },
}));
