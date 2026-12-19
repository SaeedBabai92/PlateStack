import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { defaultMeals, extraMeals, meals } from '../diary';
import { maxMealName, normalizeMeals, validateMeals, withMealNames } from '../mealPreferences';
import { themedStyles } from '../ThemeProvider';

const copy = {
  fi: {
    title: 'Ateriat', visible: 'näkyvissä', edit: 'Muokkaa', show: 'Näytä', hide: 'Piilota',
    add: 'Lisää ateria', name: 'Aterian nimi', reset: 'Palauta oletusnimi',
    invalid: 'Anna aterialle oma nimi. Kahdella aterialla ei voi olla samaa nimeä.',
    hint: 'Pidä ainakin yksi ateria näkyvissä. Piilotetun aterian kirjaukset säilyvät.',
  },
  en: {
    title: 'Meals', visible: 'visible', edit: 'Edit', show: 'Show', hide: 'Hide',
    add: 'Add meal', name: 'Meal name', reset: 'Use default name',
    invalid: 'Enter a unique name. Two meals cannot have the same name.',
    hint: 'Keep at least one meal visible. Hiding a meal keeps its entries.',
  },
};

export default function MealSettings({ t, language, value, onChange, disabled }) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [invalid, setInvalid] = useState(false);
  const labels = copy[language];
  const settings = normalizeMeals(value);
  const names = withMealNames(t, settings, language);
  const count = names.visibleMeals.length;
  const next = extraMeals.find(key => !settings[key]);

  function edit(key) {
    setName(key === next ? '' : names[key]);
    setEditing(key);
    setInvalid(false);
  }

  function rename(reset) {
    const item = { ...settings[editing] };
    if (reset) delete item.name;
    else item.name = name.trim();
    const updated = { ...settings, [editing]: item };
    try {
      validateMeals(updated);
    } catch {
      setInvalid(true);
      return;
    }
    onChange(updated);
    setEditing(null);
  }

  return (
    <View style={styles.section}>
      <Pressable accessibilityRole="button" accessibilityLabel={labels.title}
        accessibilityState={{ expanded }} style={styles.row} onPress={() => setExpanded(!expanded)}>
        <Text style={styles.title}>{labels.title}</Text>
        <Text style={styles.hint}>{count} {labels.visible}</Text>
        <Text style={styles.label}>{expanded ? '−' : '+'}</Text>
      </Pressable>
      {expanded && (editing ? (
        <View style={styles.section}>
          <Text style={styles.label}>{editing === next ? labels.add : labels.name}</Text>
          <TextInput autoFocus selectTextOnFocus value={name} maxLength={maxMealName} editable={!disabled}
            accessibilityLabel={labels.name} style={styles.input} onSubmitEditing={() => rename(false)}
            onChangeText={text => { setName(text); setInvalid(false); }} />
          {invalid && <Text style={styles.error} accessibilityRole="alert">{labels.invalid}</Text>}
          {defaultMeals.includes(editing) && settings[editing]?.name && (
            <Pressable accessibilityRole="button" disabled={disabled} style={styles.button} onPress={() => rename(true)}>
              <Text style={styles.label}>{labels.reset}</Text>
            </Pressable>
          )}
          <View style={styles.row}>
            <Pressable accessibilityRole="button" style={[styles.button, styles.fill]} onPress={() => setEditing(null)}>
              <Text style={styles.label}>{t.cancel}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={disabled} style={[styles.button, styles.fill, styles.save]}
              onPress={() => rename(false)}>
              <Text style={[styles.label, styles.white]}>{t.save}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          {meals.filter(key => defaultMeals.includes(key) || settings[key]).map(key => {
            const hidden = !!settings[key]?.hidden;
            const action = hidden ? labels.show : labels.hide;
            const locked = !hidden && count === 1;
            return (
              <View key={key} style={styles.row}>
                <Text style={[styles.name, hidden && styles.hint]}>{names[key]}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={labels.edit + ' · ' + names[key]}
                  style={styles.button} disabled={disabled} onPress={() => edit(key)}>
                  <Text style={styles.label}>{labels.edit}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={action + ' · ' + names[key]}
                  disabled={disabled || locked} style={[styles.button, locked && styles.dim]}
                  onPress={() => onChange({ ...settings, [key]: { ...settings[key], hidden: !hidden } })}>
                  <Text style={styles.label}>{action}</Text>
                </Pressable>
              </View>
            );
          })}
          {!!next && (
            <Pressable accessibilityRole="button" accessibilityLabel={labels.add} style={styles.button}
              disabled={disabled} onPress={() => edit(next)}>
              <Text style={styles.label}>+ {labels.add}</Text>
            </Pressable>
          )}
          <Text style={styles.hint}>{labels.hint}</Text>
        </>
      ))}
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  section: { gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 7 },
  title: { flex: 1, color: colors.primary, fontSize: 17, fontWeight: '700' },
  name: { flex: 1, minWidth: 0, color: colors.text, fontSize: 15 },
  hint: { color: colors.mutedText, fontSize: 14 },
  label: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  button: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.muted, borderRadius: 13 },
  fill: { flex: 1 },
  save: { backgroundColor: colors.primary },
  white: { color: colors.onPrimary },
  dim: { opacity: 0.45 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, fontSize: 16 },
  error: { color: colors.warningText, backgroundColor: colors.warning, padding: 8, borderRadius: 10 },
}));
