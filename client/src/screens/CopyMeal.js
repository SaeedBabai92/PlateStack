// Review the previous day's portions together, then save them in one operation.
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { remainingAmount } from '../diary';
import { macrosTooHigh } from '../foodChecks';
import { entryName } from '../foodSearch';
import { copyMessages } from '../i18n/copyMessages';
import { mealRows, copyPortion, copyPreview } from '../mealCopy';
import { themedStyles } from '../ThemeProvider';

export default function CopyMeal({ t, language, meal, previous, current, sourceDay, day, goals, onCopy, close, onReload }) {
  const styles = useStyles();
  const [rows, setRows] = useState(() => mealRows(previous, meal, language));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const copy = copyMessages[language];
  const preview = copyPreview(current, rows);
  const badLabel = rows.some(row => row.selected && macrosTooHigh(row.entry));
  const left = preview && remainingAmount(goals.kcal, preview.dayKcal);
  const conflict = error === 'dayChanged';
  const date = key => new Date(key + 'T12:00:00').toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-GB');
  const energy = value => value.toLocaleString(language, { maximumFractionDigits: 1 });

  function change(index, patch) {
    setRows(list => list.map((row, i) => i === index ? { ...row, ...patch } : row));
    if (!conflict) setError(null);
  }

  function cancel() {
    if (saving.current) return;
    close();
    if (conflict) onReload();
  }

  async function submit() {
    if (!preview || saving.current || conflict) return;
    saving.current = true;
    setBusy(true);
    try {
      await onCopy(preview.next);
      close();
    } catch (failure) {
      setError(failure.name === 'DayChangedError' ? 'dayChanged' : 'diaryWriteError');
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title} accessibilityRole="header">{t[meal]}</Text>
          <Text style={styles.note}>{date(sourceDay)}  →  {date(day)}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            {rows.map((row, i) => {
              const { selected, entry, amount } = row;
              const name = entryName(entry, language);
              const unit = t[entry.serving?.unit ?? entry.basis ?? 'g'].toLowerCase();
              const portion = selected && copyPortion(row);
              return (
                <View key={i} style={styles.item}>
                  <Pressable style={styles.food} accessibilityRole="checkbox" accessibilityLabel={name}
                    accessibilityState={{ checked: selected }} disabled={busy || conflict}
                    onPress={() => change(i, { selected: !selected })}>
                    <View style={[styles.tick, selected && styles.green]}>
                      <Text style={styles.white}>{selected ? '✓' : ''}</Text>
                    </View>
                    <View style={styles.info}>
                      <Text style={styles.label}>{name}</Text>
                      <Text style={styles.note}>{t[entry.preparation]}
                        {portion?.serving ? ' · ' + portion.grams.toLocaleString(language) + ' g' : ''}
                      </Text>
                    </View>
                  </Pressable>
                  {selected && (
                    <View style={styles.amount}>
                      <TextInput value={amount} inputMode="decimal" selectTextOnFocus editable={!busy && !conflict}
                        accessibilityLabel={t.amount + ' · ' + name + ' (' + unit + ')'}
                        style={[styles.input, !portion && styles.invalid]} onChangeText={value => change(i, { amount: value })} />
                      <Text style={styles.note}>{unit}</Text>
                    </View>
                  )}
                </View>
              );
            })}
            {preview ? (
              <View style={styles.total} accessibilityLiveRegion="polite">
                <Text style={styles.label}>{copy.total} · {energy(preview.addedKcal)} kcal</Text>
                <Text style={styles.note}>{energy(Math.abs(left))} {left < 0 ? t.kcalOver : t.kcalLeft}</Text>
              </View>
            ) : (
              <Text style={styles.warning}>{badLabel ? copy.badLabel : rows.some(row => row.selected) ? copy.invalid : copy.select}</Text>
            )}
          </ScrollView>
          {(error || preview?.duplicate) && (
            <Text accessibilityRole="alert" style={styles.warning}>{error ? t[error] : copy.duplicate}</Text>
          )}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={cancel} style={styles.button}>
              <Text style={styles.label}>{conflict ? t.close : t.cancel}</Text>
            </Pressable>
            {!conflict && (
              <Pressable accessibilityRole="button" disabled={busy || !preview} onPress={submit}
                style={[styles.button, styles.green, styles.save, (busy || !preview) && styles.dim]}>
                <Text style={[styles.label, styles.white]}>
                  {busy ? t.saving : preview?.duplicate ? copy.anyway : preview ? copy.add(preview.count) : t.save}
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
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 12 },
  sheet: { backgroundColor: colors.surface, width: '100%', maxWidth: 490, maxHeight: '96%', borderRadius: 24, padding: 16, gap: 8 },
  title: { color: colors.primary, fontSize: 22, fontWeight: '700' },
  note: { color: colors.mutedText, fontSize: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingVertical: 9,
    borderTopColor: colors.divider, borderTopWidth: 1 },
  food: { flex: 1, minWidth: 132, flexDirection: 'row', gap: 9, alignItems: 'center', minHeight: 48 },
  info: { flex: 1, gap: 3 },
  tick: { backgroundColor: colors.muted, width: 23, height: 23, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 6,
    minHeight: 48, width: 74, textAlign: 'center', color: colors.text, fontSize: 16 },
  invalid: { borderColor: colors.danger },
  total: { gap: 4, padding: 12, borderRadius: 14, backgroundColor: colors.highlight },
  warning: { padding: 10, borderRadius: 12, backgroundColor: colors.warning, color: colors.warningText },
  actions: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted },
  save: { flex: 1.65 },
  green: { backgroundColor: colors.primary },
  white: { color: colors.onPrimary, textAlign: 'center' },
  dim: { opacity: 0.6 },
}));
