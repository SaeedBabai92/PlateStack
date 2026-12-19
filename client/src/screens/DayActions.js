import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { nutritionTotal } from '../nutrition';
import { themedStyles } from '../ThemeProvider';

export default function DayActions({ t, date, entries, copyTo, copyFrom, onClear, onClose }) {
  const styles = useStyles();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const empty = entries.length === 0;
  const changed = error === 'dayChanged';

  function close() {
    if (!busy) onClose(changed);
  }

  async function clear() {
    if (busy || empty || changed) return;
    setBusy(true);
    try {
      // The parent closes the dialog only after the local write succeeds.
      await onClear();
    } catch (reason) {
      setError(reason.name === 'DayChangedError' ? 'dayChanged' : 'diaryWriteError');
      setBusy(false);
    }
  }

  function button(label, action, disabled = false, danger = false) {
    return (
      <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={action}
        style={({ pressed }) => [styles.button, pressed && styles.pressed, (disabled || busy) && styles.dim]}>
        <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>{confirming ? t.clearPrompt : t.dayActions}</Text>
            <Text style={styles.note}>{date}</Text>
            {confirming ? (
              <>
                <Text style={styles.label}>{t.entryCount} {entries.length} · {Math.round(nutritionTotal(entries).kcal)} kcal</Text>
                <Text style={styles.note}>{t.clearHint}</Text>
                {!!error && <Text accessibilityRole="alert" style={styles.danger}>{t[error]}</Text>}
                {button(t.clearConfirm, clear, changed, true)}
                {button(changed ? t.close : t.cancel, close)}
              </>
            ) : (
              <>
                {button(t.copyThisDay, copyTo, empty)}
                {button(t.copyEarlierDay, copyFrom)}
                {button(t.clearDay, () => setConfirming(true), empty, true)}
                {button(t.close, close)}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 420, maxHeight: '90%', backgroundColor: colors.surface, borderRadius: 24 },
  content: { padding: 20, gap: 10 },
  title: { color: colors.primary, fontSize: 21, fontWeight: '700' },
  note: { color: colors.mutedText, fontSize: 15, lineHeight: 21, marginBottom: 4 },
  button: { minHeight: 48, padding: 12, justifyContent: 'center', alignItems: 'center',
    borderRadius: 14, backgroundColor: colors.muted },
  label: { color: colors.primary, fontWeight: '600', fontSize: 16 },
  danger: { color: colors.danger },
  dim: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
}));
