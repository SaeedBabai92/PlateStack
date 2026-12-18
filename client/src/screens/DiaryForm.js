// Edit a meal or daily goals without changing the saved values until submission.
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { meals, preparations, nutrients, parseEntry, parseGoals } from '../diary';
import { nutritionTotal } from '../nutrition';
import { colors } from '../theme';
import FoodPicker from './FoodPicker';
import ServingInput from './ServingInput';
import { foodAmount, servingLabel } from '../servings';
import { foods } from '../foodSearch';

function Field({ label, value, onChange, placeholder, numeric = true }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value ?? ''} onChangeText={onChange}
        inputMode={numeric ? 'decimal' : 'text'} placeholder={placeholder}
        placeholderTextColor="#78877F" maxLength={numeric ? undefined : 70} style={styles.input} />
    </View>
  );
}

function Options({ title, options, value, onChange, t }) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{title}</Text>
      <View style={styles.options}>
        {options.map((key) => (
          <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value }}
            style={[styles.option, key === value && styles.green]} onPress={() => onChange(key)}>
            <Text style={[styles.optionText, key === value && styles.white]}>{t[key]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Macros({ t, value }) {
  return (
    <View style={styles.macros}>
      {nutrients.slice(1).map((key) => (
        <Text key={key} style={styles.hint}>{t[key]} {value(key)} g</Text>
      ))}
    </View>
  );
}

export default function DiaryForm({ t, language, editor, goals, date, close, save }) {
  const { entry, index, meal } = editor;
  const isGoals = editor.type === 'goals';
  const editing = index !== undefined;
  const decimal = (n) => language === 'fi' ? String(n).replace('.', ',') : String(n);
  const [search, setSearch] = useState({ query: '', filter: 'all' });
  const [searching, setSearching] = useState(!isGoals && !entry);
  const [previousSearch, setPreviousSearch] = useState(null);
  const [showReference, setShowReference] = useState(false);
  const title = searching ? t.searchFood : isGoals ? t.goalsTitle : editing ? t.editFood : t.addFood;
  const [values, setValues] = useState(() => {
    const initial = isGoals ? goals : entry?.per100g;
    const form = {
      fineliId: entry?.fineliId,
      name: entry?.name, grams: entry ? decimal(entry.grams) : '', serving: entry?.serving,
      preparation: entry?.preparation ?? 'asIs', meal: entry?.meal ?? meal,
    };
    for (const key of nutrients) form[key] = initial ? decimal(initial[key]) : '';
    return form;
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [dayChanged, setDayChanged] = useState(false);
  const parsed = isGoals ? parseGoals(values) : parseEntry(values);
  const preview = !isGoals && parsed && nutritionTotal([parsed]);

  function choose(food, query) {
    const sameFood = food?.names && food.names[0] === foods.get(values.fineliId)?.names[0];
    const next = {
      fineliId: food?.id, name: food?.name ?? food?.[language] ?? query.text,
      meal: values.meal, preparation: food?.preparation ?? 'asIs',
      ...foodAmount(food, query, {
        grams: values.serving ? '' : values.grams,
        serving: sameFood ? values.serving : undefined,
      }),
    };
    for (const key of nutrients) next[key] = food ? decimal(food.per100g[key]) : '';
    setSearch({ ...search, query: query.text });
    setPreviousSearch(null);
    setValues(next);
    setError(null);
    setSearching(false);
  }

  const change = (key) => (value) => {
    setValues((prev) => {
      // Changing preparation requires matching nutrition data for the new weight.
      if (key === 'preparation' && prev.preparation !== value) {
        return { ...prev, preparation: value, serving: undefined, kcal: '', protein: '', carbs: '', fat: '' };
      }
      return { ...prev, [key]: value };
    });
    setError(null);
  };

  async function submit(addNext = false) {
    if (busy) return;
    if (!confirm && !parsed) {
      setError(isGoals ? 'invalidGoal' : !values.fineliId ? 'invalidEntry' :
        values.serving ? 'invalidServing' : 'invalidWeight');
      return;
    }
    setBusy(true);
    try {
      await save(confirm ? null : parsed, addNext);
    } catch (error) {
      if (error.name === 'DayChangedError') setDayChanged(true);
      else setError('diaryWriteError');
      setBusy(false);
    }
  }

  function cancel() {
    if (busy) return;
    if (dayChanged) {
      close(true);
    } else if (previousSearch) {
      setSearch(previousSearch);
      setPreviousSearch(null);
      setSearching(false);
    } else if (confirm) {
      setError(null);
      setConfirm(false);
    } else close();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} accessibilityRole="header">{confirm ? t.removePrompt : title}</Text>
              {!isGoals && <Text style={styles.hint}>{searching ? t[values.meal] + ' · ' : ''}{date}</Text>}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={previousSearch ? t.backToEntry : t.close}
              onPress={cancel} style={previousSearch ? styles.remove : styles.close}>
              {previousSearch ? <Text style={styles.label}>{t.backToEntry}</Text>
                : <Text style={{ color: colors.primary, fontSize: 24 }}>×</Text>}
            </Pressable>
          </View>
          {searching ? (
            <FoodPicker t={t} language={language} search={search} setSearch={setSearch} choose={choose} />
          ) : (
            <>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
                {confirm ? (
                  <Text style={styles.label}>{entry.name} · {servingLabel(entry, t, language)}</Text>
                ) : (
                  <>
                    {isGoals ? <Text style={styles.hint}>{t.goalsHint}</Text> : (
                      <>
                        <Options title={t.meal} options={meals} value={values.meal} onChange={change('meal')} t={t} />
                        {values.fineliId ? (
                          <View style={styles.foodRow}>
                            <View style={styles.foodInfo}>
                              <Text style={styles.subtitle}>{values.name}</Text>
                              <Text style={styles.hint}>{t[values.preparation]} · THL / Fineli #{values.fineliId}</Text>
                            </View>
                            <Pressable accessibilityRole="button" disabled={busy} style={styles.remove}
                              onPress={() => { setPreviousSearch(search); setSearching(true); }}>
                              <Text style={styles.label}>{t.changeFood}</Text>
                            </Pressable>
                          </View>
                        ) : (
                          <>
                            <Field label={t.foodName} value={values.name} onChange={change('name')} numeric={false}
                              placeholder={t.exampleName} />
                            <Options title={t.preparation} options={preparations} value={values.preparation}
                              onChange={change('preparation')} t={t} />
                          </>
                        )}
                        <ServingInput values={values} t={t} language={language} onChange={amount => {
                          setValues(prev => ({ ...prev, ...amount }));
                          setError(null);
                        }} />
                        {!values.fineliId && (
                          <View style={styles.block}>
                            <Text style={styles.subtitle}>{t.per100g}</Text>
                            <Text style={styles.hint}>{t.weightHint}</Text>
                          </View>
                        )}
                      </>
                    )}
                    {!values.fineliId && (
                      <View style={styles.fields}>
                        {nutrients.map((key) => (
                          <View key={key} style={styles.half}>
                            <Field label={t[key] + (key === 'kcal' ? ' (kcal)' : ' (g)')}
                              value={values[key]} onChange={change(key)} />
                          </View>
                        ))}
                      </View>
                    )}
                    {!!preview && (
                      <View style={styles.preview} accessibilityLiveRegion="polite">
                        <Text style={styles.label}>{parsed.serving ? servingLabel(parsed, t, language) : t.portion} · {decimal(Math.round(preview.kcal * 10) / 10)} kcal</Text>
                        <Macros t={t} value={(key) => decimal(Math.round(preview[key] * 10) / 10)} />
                      </View>
                    )}
                    {!!values.fineliId && (
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showReference }}
                        onPress={() => setShowReference(!showReference)} style={styles.reference}>
                        <Text style={styles.hint}>{t.per100g} · {values.kcal} kcal  {showReference ? '−' : '+'}</Text>
                        {showReference && <Macros t={t} value={(key) => values[key]} />}
                      </Pressable>
                    )}
                    {!isGoals && !values.fineliId && !entry && (
                      <Pressable accessibilityRole="button" disabled={busy} style={styles.remove}
                        onPress={() => { setPreviousSearch(search); setSearching(true); }}>
                        <Text style={styles.label}>{t.changeFood}</Text>
                      </Pressable>
                    )}
                    {editing && (
                      <Pressable accessibilityRole="button" style={styles.remove} onPress={() => {setError(null); setConfirm(true);}}>
                        <Text style={styles.removeText}>{t.remove}</Text>
                      </Pressable>
                    )}
                  </>
                )}
              </ScrollView>
              {(dayChanged || error) && (
                <Text accessibilityRole="alert" style={styles.error}>{dayChanged ? t.dayChanged : t[error]}</Text>
              )}
              {!isGoals && !editing && !dayChanged && (
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => submit(true)} style={styles.more}>
                  <Text style={styles.label}>{t.saveAndAdd}</Text>
                </Pressable>
              )}
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" style={styles.cancel} disabled={busy} onPress={cancel}>
                  <Text style={styles.label}>{dayChanged ? t.close : t.cancel}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={busy || dayChanged} onPress={() => submit()}
                  style={({ pressed }) => [styles.submit, confirm && styles.danger, (pressed || busy || dayChanged) && { opacity: 0.7 }]}>
                  <Text style={[styles.label, styles.white]}>{busy ? t.saving : confirm ? t.confirmDelete : t.save}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0A251D77', justifyContent: 'center', alignItems: 'center', padding: 12 },
  sheet: { backgroundColor: '#fff', width: '100%', maxWidth: 490, maxHeight: '94%', borderRadius: 24, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 19, paddingBottom: 10 },
  title: { color: colors.primary, fontSize: 23, letterSpacing: -0.8, fontWeight: '700' },
  subtitle: { color: colors.primary, fontWeight: '700', fontSize: 17 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted, borderRadius: 20 },
  body: { paddingVertical: 8, paddingHorizontal: 18, gap: 11 },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  foodInfo: { flex: 1, gap: 4 },
  reference: { gap: 5, minHeight: 44, justifyContent: 'center' },
  block: { gap: 6 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 3 },
  hint: { fontSize: 14, lineHeight: 20, color: '#52685E' },
  label: { fontSize: 15, fontWeight: '600', color: colors.primary },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  option: { flexGrow: 1, flexBasis: '42%', minHeight: 41, paddingHorizontal: 7, backgroundColor: '#EFF3EC', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  optionText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  green: { backgroundColor: colors.primary },
  white: { color: '#fff' },
  field: { gap: 5 },
  input: { borderWidth: 1, borderColor: '#CBD8CE', backgroundColor: '#FBFCFA', color: colors.text, minWidth: 0, borderRadius: 11, paddingHorizontal: 12, minHeight: 44, fontSize: 16 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { flexBasis: '45%', flexGrow: 1, minWidth: 109 },
  preview: { padding: 12, borderRadius: 14, gap: 5, backgroundColor: '#EFF7E3' },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  more: { minHeight: 44, marginHorizontal: 16, marginTop: 6, marginBottom: -8,
    backgroundColor: '#E1F1D1', borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#A5352E', fontSize: 15, fontWeight: '600' },
  error: { marginHorizontal: 20, padding: 10, borderRadius: 12, backgroundColor: colors.warning, color: colors.warningText },
  actions: { padding: 16, flexDirection: 'row', gap: 12 },
  cancel: { flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  submit: { flex: 2, minHeight: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  danger: { backgroundColor: '#A5352E' },
});
