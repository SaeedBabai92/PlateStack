import { useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { backupChanges, backupSummary, parseBackup } from '../backup';
import { backupMessages } from '../i18n/backupMessages';
import { messages } from '../i18n/messages';
import { openFile, readBackup, restoreBackup, saveFile } from '../storage/backup';
import { themedStyles, useTheme } from '../ThemeProvider';

function Summary({ title, data, t, language }) {
  const styles = useStyles();
  const { days, entries, lastDay, products, favorites, plans } = backupSummary(data);
  const date = lastDay && new Date(lastDay + 'T12:00:00').toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-GB');
  return (
    <View style={styles.summary}>
      <Text style={styles.bold}>{title}</Text>
      <Text style={styles.text}>{t.entries} {entries} · {t.days} {days}</Text>
      <Text style={styles.text}>{t.lastDay} {date ?? '–'}</Text>
      {!!plans && <Text style={styles.text}>{t.plans} {plans}</Text>}
      <Text style={styles.text}>{t.products} {products}</Text>
      <Text style={styles.text}>{t.favorites} {favorites}</Text>
    </View>
  );
}

function RestoreWarning({ changes, t, language }) {
  const styles = useStyles();
  const lines = [];
  if (changes.entries) lines.push(t.lostEntries + ' · ' + changes.entries);
  if (changes.plans) lines.push(t.lostPlans + ' · ' + changes.plans);
  if (changes.mealsChanged) lines.push(t.mealsChanged);
  if (changes.products) lines.push(t.lostProducts + ' · ' + changes.products);
  if (changes.favorites) lines.push(t.lostFavorites + ' · ' + changes.favorites);
  if (changes.goals.length) lines.push(t.goalChanges);
  for (const { key, before, after } of changes.goals) {
    const unit = key === 'kcal' ? 'kcal' : 'g';
    lines.push(messages[language][key] + ' ' + before.toLocaleString(language) + ' → ' + after.toLocaleString(language) + ' ' + unit);
  }
  lines.push(t.warning);
  return <Text accessibilityRole="alert" style={styles.warning}>{lines.join('\n')}</Text>;
}

export default function BackupPanel({ language, onClose, onRestored }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = backupMessages[language];
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);

  async function save() {
    const name = 'PlateStack-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    await saveFile(name, await readBackup());
    setMessage(Platform.OS === 'web' ? t.download : t.saved);
  }

  async function open() {
    const text = await openFile();
    if (text === null) return;
    const incoming = parseBackup(text);
    const previous = await readBackup();
    const current = parseBackup(previous);
    setPreview({ previous, current, incoming, changes: backupChanges(current, incoming) });
  }

  async function restore() {
    await restoreBackup(preview.incoming, preview.previous);
    onRestored();
  }

  async function run(action, failure) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch {
      setPreview(null);
      setMessage(failure);
    } finally {
      setBusy(false);
    }
  }

  function button(label, action, primary = false) {
    return (
      <Pressable accessibilityRole="button" onPress={action} disabled={busy}
        style={[styles.button, primary && styles.primary]}>
        <Text style={[styles.bold, primary && styles.white]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">{t.title}</Text>
              {button(t.close, onClose)}
            </View>
            {preview ? (
              <>
                <Summary title={t.current} data={preview.current} t={t} language={language} />
                <Summary title={t.incoming} data={preview.incoming} t={t} language={language} />
                <RestoreWarning changes={preview.changes} t={t} language={language} />
                {button(t.cancel, () => setPreview(null), true)}
                {button(t.restore, () => run(restore, t.restoreFailed))}
              </>
            ) : (
              <>
                <Text style={styles.text}>{t.detail}</Text>
                <Text style={styles.warning}>{t.privacy}</Text>
                {button(t.save, () => run(save, t.saveFailed), true)}
                {button(t.open, () => run(open, t.openFailed))}
              </>
            )}
            {busy && <ActivityIndicator color={colors.primary} />}
            {!!message && <Text accessibilityRole="alert" style={styles.text}>{message}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 12 },
  sheet: { backgroundColor: colors.surface, width: '100%', maxWidth: 480, maxHeight: '94%', borderRadius: 24 },
  body: { padding: 18, gap: 14 },
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  title: { color: colors.primary, fontSize: 21, fontWeight: '700' },
  summary: { backgroundColor: colors.background, borderRadius: 12, padding: 12, gap: 4 },
  button: { minHeight: 48, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center',
    borderRadius: 16, backgroundColor: colors.muted },
  primary: { backgroundColor: colors.primary },
  text: { fontSize: 15, lineHeight: 21, color: colors.text },
  warning: { fontSize: 15, lineHeight: 21, color: colors.warningText, backgroundColor: colors.warning, padding: 12, borderRadius: 12 },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  white: { color: colors.onPrimary },
}));
