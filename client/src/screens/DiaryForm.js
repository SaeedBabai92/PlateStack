// Edit a meal or daily goals without changing the saved values until submission.
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { defaultMeals, preparations, nutrients, parseEntry, parseGoals } from '../diary';
import { diaryMeals } from '../mealPreferences';
import { nutritionTotal } from '../nutrition';
import FoodPicker from './FoodPicker';
import { catalogName } from '../packageCatalog';
import { catalogMessages } from '../i18n/catalogMessages';
import { canScanLabel, scanLabel } from '../labelScan';
import ServingInput from './ServingInput';
import { foodAmount, servingLabel } from '../servings';
import { foods } from '../foodSearch';
import { preparationChoices, preparationLabel, changePreparation } from '../preparations';
import { twoFoods } from '../portionQuery';
import { formMessages } from '../i18n/formMessages';
import { barcodeErrorKey, labelDifference, goalDifference, macrosTooHigh, productToRemember, remainingAfter } from '../foodChecks';
import { themedStyles, useTheme } from '../ThemeProvider';

function Field({ label, value, onChange, placeholder, numeric = true }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value ?? ''} onChangeText={onChange}
        inputMode={numeric ? 'decimal' : 'text'} placeholder={placeholder}
        placeholderTextColor={colors.placeholder} maxLength={numeric ? undefined : 70} style={styles.input} />
    </View>
  );
}

function Options({ title, options, value, onChange, t }) {
  const styles = useStyles();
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
  const styles = useStyles();
  return (
    <View style={styles.macros}>
      {nutrients.slice(1).map((key) => (
        <Text key={key} style={styles.hint}>{t[key]} {value(key)} g</Text>
      ))}
    </View>
  );
}

export default function DiaryForm({ t, language, editor, goals, entries = [], date, close, save, preparation = 'last' }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { entry, index, meal, ingredient } = editor;
  const visible = t.visibleMeals ?? defaultMeals;
  const mealOptions = diaryMeals(visible, entry ? [entry] : []);
  const labels = formMessages[language];
  const compact = useWindowDimensions().height < 540;
  const [opener] = useState(() => Platform.OS === 'web' ? document.activeElement : null);

  // Return keyboard users to the meal that opened the dialog.
  useEffect(() => () => {
    if (opener) requestAnimationFrame(() => {
      if (opener.isConnected && document.activeElement === document.body) opener.focus();
    });
  }, [opener]);
  const isGoals = editor.type === 'goals';
  const editing = index !== undefined;
  const decimal = (n) => language === 'fi' ? String(n).replace('.', ',') : String(n);
  const [source, setSource] = useState(entry);
  const [search, setSearch] = useState({ query: editor.query ?? '', filter: 'all' });
  const [nextFood, setNextFood] = useState('');
  const pair = !ingredient && !editing && !isGoals && !nextFood && twoFoods(search.query);
  const [searching, setSearching] = useState(!isGoals && !entry);
  const [previousSearch, setPreviousSearch] = useState(null);
  const [showReference, setShowReference] = useState(false);
  const title = searching ? t.searchFood : isGoals ? t.goalsTitle :
    ingredient ? labels.ingredient : editing ? t.editFood : t.addFood;
  const [values, setValues] = useState(() => {
    const initial = isGoals ? goals : entry?.per100g;
    const form = {
      fineliId: entry?.fineliId, recipe: entry?.recipe, basis: entry?.basis, barcode: entry?.barcode,
      name: entry?.name, grams: entry ? decimal(entry.grams) : '', serving: entry?.serving,
      preparation: entry?.preparation ?? 'asIs', meal: entry?.meal ?? meal ?? visible[0],
    };
    for (const key of nutrients) form[key] = initial ? decimal(initial[key]) : '';
    return form;
  });
  const catalog = catalogMessages[language];
  const [hasOcr, setHasOcr] = useState(false);
  const [reading, setReading] = useState(false);
  const [photoHint, setPhotoHint] = useState(null);
  useEffect(() => {
    let active = true;
    if (!isGoals) canScanLabel().then(available => { if (active) setHasOcr(available); });
    return () => { active = false; };
  }, [isGoals]);

  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [dayChanged, setDayChanged] = useState(false);
  const fixedFood = values.fineliId || values.recipe;
  const variants = preparationChoices(values.fineliId);
  const drink = values.basis === 'ml';
  const parsed = isGoals ? parseGoals(values) : parseEntry(values);
  const estimate = !parsed ? null : isGoals ? goalDifference(parsed) : labelDifference(parsed, source);
  const reviewValues = isGoals ? parsed : parsed?.per100g;
  const invalidSum = !isGoals && parsed && macrosTooHigh(parsed);
  const preview = !isGoals && parsed && !invalidSum && nutritionTotal([parsed]);
  const remaining = preview && !ingredient && remainingAfter(goals, entries, parsed, index);

  const summary = preview && servingLabel(parsed, t, language) + ' · ' + decimal(Math.round(preview.kcal * 10) / 10) + ' kcal';
  const portionPreview = preview && (
    <View style={styles.preview} accessibilityLiveRegion="polite">
      <Text style={styles.label}>{summary}</Text>
      <Macros t={t} value={key => decimal(Math.round(preview[key] * 10) / 10)} />
    </View>
  );

  async function readLabel() {
    if (busy || reading) return;
    setReading(true);
    setError(null);
    try {
      const result = await scanLabel();
      if (result === null) return;
      if (!result.per100g || !['g', 'ml'].includes(result.basis)) {
        setPhotoHint(catalog.unclear);
        return;
      }
      const basis = result.basis === 'ml' ? 'ml' : undefined;
      const fields = Object.fromEntries(nutrients.map(key => [key, decimal(result.per100g[key])]));
      // A new unit invalidates a previous portion. Always require an explicit save.
      setValues(prev => ({ ...prev, ...fields, basis, serving: undefined, preparation: 'asIs',
        grams: (prev.basis ?? 'g') === result.basis && !prev.serving ? prev.grams : '' }));
      setSource({ requiresReview: true, catalog: 'ocr' });
      setPhotoHint(catalog.scanned);
    } catch (e) {
      if ((e.code || e.message) === 'ERR_PERMISSION') setError('scanDenied');
      else setPhotoHint(catalog.unclear);
    } finally {
      setReading(false);
    }
  }

  function choose(food, query) {
    setPhotoHint(null);
    const sameFood = food?.names && food.names[0] === foods.get(values.fineliId)?.names[0];
    const barcodeSearch = !food && /^(\d{8}|\d{13})$/.test(query.text);
    const volumeSearch = !food && (query.unit === 'ml' || query.unit === 'dl');
    const next = {
      fineliId: food?.id, name: barcodeSearch ? '' : food?.name ?? food?.[language] ?? query.text,
      recipe: food?.recipe, barcode: barcodeSearch ? query.text : food?.barcode,
      basis: volumeSearch ? 'ml' : food?.basis,
      meal: values.meal, preparation: food?.preparation ?? 'asIs',
      ...foodAmount(volumeSearch ? { basis: 'ml' } : food, query, {
        grams: values.serving || values.basis !== food?.basis ? '' : values.grams,
        serving: sameFood ? values.serving : undefined,
      }),
    };
    if (next.basis === 'ml') next.grams = decimal(next.grams);
    for (const key of nutrients) next[key] = food?.per100g ? decimal(food.per100g[key]) : '';
    setSource(food);
    setSearch({ ...search, query: query.text });
    setPreviousSearch(null);
    setValues(next);
    setError(null);
    setSearching(false);
  }

  function switchPreparation(key) {
    const food = foods.get(variants[key]);
    if (busy || !food || food.id === values.fineliId) return;
    setValues(changePreparation(values, food, language));
    setSource(food);
    setError(null);
  }

  const change = (key) => (value) => {
    setValues((prev) => {
      // A millilitre need not weigh one gram. Ask for the new amount and label.
      if (key === 'basis') {
        if ((prev.basis ?? 'g') === value) return prev;
        return { ...prev, basis: value === 'ml' ? 'ml' : undefined,
          grams: '', serving: undefined, kcal: '', protein: '', carbs: '', fat: '' };
      }
      // Changing preparation requires matching nutrition data for the new weight.
      if (key === 'preparation' && prev.preparation !== value) {
        return { ...prev, preparation: value, serving: undefined, kcal: '', protein: '', carbs: '', fat: '' };
      }
      return { ...prev, [key]: key === 'barcode' ? value.trim() || undefined : value };
    });
    setError(null);
    setReview(null);
  };

  async function submit(addNext = false) {
    if (busy || reading) return;
    const barcodeError = barcodeErrorKey(values.barcode);
    if (!confirm && barcodeError) {
      setError(barcodeError);
      return;
    }
    if (!confirm && (!parsed || remaining === null)) {
      setError(isGoals ? 'invalidGoal' : drink ? 'drinkError' : !fixedFood ? 'invalidEntry' :
        values.serving ? 'invalidServing' : 'invalidWeight');
      return;
    }
    if (!confirm && invalidSum) {
      setError('macroError');
      return;
    }
    if (!confirm && estimate !== null && !review) {
      setReview({ addNext });
      return;
    }
    setBusy(true);
    try {
      const product = !confirm && !isGoals ? productToRemember(parsed, source) : undefined;
      await save(confirm ? null : parsed, review?.addNext ?? addNext, product, nextFood);
    } catch (error) {
      if (error.name === 'DayChangedError' || error.name === 'GoalsChangedError') setDayChanged(true);
      else setError('diaryWriteError');
      setBusy(false);
    }
  }

  function cancel() {
    if (busy || reading) return;
    if (dayChanged) {
      close(true);
    } else if (review) {
      setError(null);
      setReview(null);
    } else if (previousSearch) {
      setSearch(previousSearch);
      setPreviousSearch(null);
      setSearching(false);
    } else if (confirm) {
      setError(null);
      setConfirm(false);
    } else close();
  }

  const addAnother = !isGoals && !editing && !dayChanged && !ingredient && !review && (
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => submit(true)}
      style={compact ? styles.moreInline : styles.more}>
      <Text style={styles.label}>{nextFood ? t.saveNext + ' · ' + nextFood : t.saveAndAdd}</Text>
    </Pressable>
  );
  const mealSelector = !ingredient && !isGoals && (
    <Options title={t.meal} options={mealOptions} value={values.meal} onChange={change('meal')} t={t} />
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={styles.sheet} pointerEvents={reading ? 'none' : 'auto'}>
          <View style={[styles.head, compact && styles.compactHead]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} accessibilityRole="header">{confirm ? t.removePrompt : title}</Text>
              {!isGoals && !ingredient && <Text style={styles.hint}>{searching || variants ? t[values.meal] + ' · ' : ''}{date}</Text>}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={previousSearch || review ? t.backToEntry : t.close}
              onPress={cancel} style={previousSearch || review ? styles.remove : styles.close}>
              {previousSearch || review ? <Text style={styles.label}>{t.backToEntry}</Text>
                : <Text style={{ color: colors.primary, fontSize: 24 }}>×</Text>}
            </Pressable>
          </View>
          {searching ? (
            <FoodPicker t={t} language={language} search={search} setSearch={setSearch} choose={choose}
              meal={ingredient || editor.library ? undefined : values.meal}
              preparation={preparation} initialLibrary={editor.library}
              pair={pair} split={() => {
                setSearch({ query: pair[0], filter: 'all' });
                setNextFood(pair[1]);
              }} />
          ) : (
            <>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
                {review ? (
                  <View style={styles.block}>
                    {!isGoals && <Text style={styles.label}>{parsed.name} · {drink ? labels.ml : labels.g}</Text>}
                    <Text style={styles.label}>{isGoals ? labels.energyEstimate : labels.foodEstimate} {estimate.toLocaleString(language)} kcal.</Text>
                    <Text style={styles.hint}>{isGoals ? t.goal : labels.enteredEnergy} {reviewValues.kcal.toLocaleString(language)} kcal</Text>
                    <Macros t={t} value={key => decimal(reviewValues[key])} />
                    <Text style={styles.label}>{isGoals ? labels.keepQuestion : labels.keepLabelQuestion}</Text>
                  </View>
                ) : confirm ? (
                  <Text style={styles.label}>{entry.name} · {servingLabel(entry, t, language)}</Text>
                ) : (
                  <>
                    {isGoals ? <Text style={styles.hint}>{t.goalsHint}</Text> : (
                      <>
                        {!variants && mealSelector}
                        {fixedFood ? (
                          <View style={styles.foodRow}>
                            <View style={styles.foodInfo}>
                              <Text style={styles.subtitle}>{values.name}</Text>
                              <Text style={styles.hint}>{t[values.preparation]} · {values.recipe ? labels.recipe : 'THL / Fineli #' + values.fineliId + (source?.version ? ' · v' + source.version : '')}</Text>
                            </View>
                            <Pressable accessibilityRole="button" disabled={busy} style={styles.remove}
                              onPress={() => { setPreviousSearch(search); setSearching(true); }}>
                              <Text style={styles.label}>{t.changeFood}</Text>
                            </Pressable>
                          </View>
                        ) : (
                          <>
                            {!!source?.catalog && source.catalog !== 'ocr' && (
                              <Text style={styles.hint}>{catalogName(source)} · {catalog.confirm}</Text>
                            )}
                            {hasOcr && (
                              <>
                                <Pressable accessibilityRole="button" disabled={busy || reading} style={styles.moreInline}
                                  onPress={readLabel}>
                                  <Text style={styles.label}>{reading ? catalog.scanning : catalog.scan}</Text>
                                </Pressable>
                                <Text accessibilityLiveRegion="polite" style={styles.hint}>{photoHint ?? catalog.cameraHint}</Text>
                              </>
                            )}
                            <Field label={t.foodName} value={values.name} onChange={change('name')} numeric={false}
                              placeholder={t.exampleName} />
                            <Field label={labels.barcode} value={values.barcode} onChange={change('barcode')} />
                            <Options title={labels.basis} options={['g', 'ml']} value={values.basis ?? 'g'}
                              onChange={change('basis')} t={labels} />
                            <Text style={styles.hint}>{labels.basisHint}</Text>
                            <Options title={drink ? labels.preparation : t.preparation} options={preparations} value={values.preparation}
                              onChange={change('preparation')} t={t} />
                          </>
                        )}
                        {variants && (
                          <View style={styles.block}>
                            <Options title={t.preparation} options={Object.keys(variants)}
                              value={preparationLabel(foods.get(values.fineliId))}
                              onChange={switchPreparation} t={t} />
                            {portionPreview}
                          </View>
                        )}
                        {drink ? (
                          <Field label={labels.volume} value={values.grams} onChange={change('grams')} placeholder="" />
                        ) : (
                          <ServingInput key={values.fineliId} values={values} t={t} language={language} onChange={amount => {
                            setValues(prev => ({ ...prev, ...amount }));
                            setError(null);
                          }} />
                        )}
                        {variants && <Text style={styles.hint}>{t.weighedAmount}</Text>}
                        {variants && mealSelector}
                        {!fixedFood && (
                          <View style={styles.block}>
                            <Text style={styles.subtitle}>{drink ? labels.per100ml : t.per100g}</Text>
                            <Text style={styles.hint}>{drink ? labels.volumeHint : t.weightHint}</Text>
                          </View>
                        )}
                      </>
                    )}
                    {!fixedFood && (
                      <View style={styles.fields}>
                        {nutrients.map((key) => (
                          <View key={key} style={styles.half}>
                            <Field label={t[key] + (key === 'kcal' ? ' (kcal)' : ' (g)')}
                              value={values[key]} onChange={change(key)} />
                          </View>
                        ))}
                      </View>
                    )}
                    {!variants && portionPreview}
                    {!!remaining && (
                      <View style={styles.preview}>
                        <Text style={styles.label}>
                          {remaining.kcal < 0 ? Math.abs(remaining.kcal).toLocaleString(language) + ' ' + t.kcalOver
                            : labels.remaining + ' · ' + remaining.kcal.toLocaleString(language) + ' kcal'}
                        </Text>
                        <Macros t={t} value={key => decimal(remaining[key])} />
                      </View>
                    )}
                    {!!fixedFood && (
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showReference }}
                        onPress={() => setShowReference(!showReference)} style={styles.reference}>
                        <Text style={styles.hint}>{t.per100g} · {values.kcal} kcal  {showReference ? '−' : '+'}</Text>
                        {showReference && <Macros t={t} value={(key) => values[key]} />}
                      </Pressable>
                    )}
                    {!isGoals && !fixedFood && !entry && (
                      <Pressable accessibilityRole="button" disabled={busy} style={styles.remove}
                        onPress={() => { setPreviousSearch(search); setSearching(true); }}>
                        <Text style={styles.label}>{t.changeFood}</Text>
                      </Pressable>
                    )}
                    {editing && !ingredient && (
                      <Pressable accessibilityRole="button" style={styles.remove} onPress={() => {setError(null); setConfirm(true);}}>
                        <Text style={styles.removeText}>{t.remove}</Text>
                      </Pressable>
                    )}
                  </>
                )}
                {compact && addAnother}
              </ScrollView>
              {(dayChanged || error) && (
                <Text accessibilityRole="alert" style={styles.error}>{dayChanged ? (isGoals ? t.goalsChanged : t.dayChanged) : labels[error] ?? t[error]}</Text>
              )}
              {!compact && addAnother}
              {compact && !confirm && !error && !dayChanged && !review && summary && (
                <Text accessibilityLiveRegion="polite" style={[styles.label, styles.summary]}>{summary}</Text>
              )}
              <View style={[styles.actions, compact && styles.compactActions]}>
                <Pressable accessibilityRole="button" style={styles.cancel} disabled={busy} onPress={cancel}>
                  <Text style={styles.label}>{dayChanged ? t.close : review ? labels.edit : t.cancel}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={busy || reading || dayChanged} onPress={() => submit()}
                  style={({ pressed }) => [styles.submit, confirm && styles.danger, (pressed || busy || dayChanged) && { opacity: 0.7 }]}>
                  <Text style={[styles.label, styles.white]}>{busy ? t.saving : review ? (isGoals ? labels.separate : labels.keepLabel) : confirm ? t.confirmDelete : t.save}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', alignItems: 'center', padding: 12 },
  sheet: { backgroundColor: colors.surface, width: '100%', maxWidth: 490, maxHeight: '94%', borderRadius: 24, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 19, paddingBottom: 10 },
  compactHead: { paddingVertical: 6, paddingBottom: 4 },
  compactActions: { paddingVertical: 6 },
  moreInline: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.highlight, borderRadius: 22 },
  summary: { backgroundColor: colors.highlight, textAlign: 'center', padding: 5 },
  title: { color: colors.primary, fontSize: 23, letterSpacing: -0.8, fontWeight: '700' },
  subtitle: { color: colors.primary, fontWeight: '700', fontSize: 17 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted, borderRadius: 20 },
  body: { paddingVertical: 8, paddingHorizontal: 18, gap: 9 },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  foodInfo: { flex: 1, gap: 4 },
  reference: { gap: 5, minHeight: 44, justifyContent: 'center' },
  block: { gap: 6 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2 },
  hint: { fontSize: 14, lineHeight: 20, color: colors.mutedText },
  label: { fontSize: 15, fontWeight: '600', color: colors.primary },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  option: { flexGrow: 1, flexBasis: '42%', minHeight: 44, paddingHorizontal: 7, backgroundColor: colors.muted, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  optionText: { maxWidth: '100%', textAlign: 'center', paddingVertical: 5, color: colors.primary, fontSize: 14, fontWeight: '600' },
  green: { backgroundColor: colors.primary },
  white: { color: colors.onPrimary },
  field: { gap: 5 },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.field, color: colors.text, minWidth: 0, borderRadius: 11, paddingHorizontal: 12, minHeight: 44, fontSize: 16 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { flexBasis: '45%', flexGrow: 1, minWidth: 109 },
  preview: { padding: 12, borderRadius: 14, gap: 5, backgroundColor: colors.highlight },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  more: { minHeight: 44, marginHorizontal: 16, marginTop: 6, marginBottom: -8,
    backgroundColor: colors.highlight, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: colors.danger, fontSize: 15, fontWeight: '600' },
  error: { marginHorizontal: 20, padding: 10, borderRadius: 12, backgroundColor: colors.warning, color: colors.warningText },
  actions: { padding: 16, flexDirection: 'row', gap: 12 },
  cancel: { flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  submit: { flex: 2, minHeight: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  danger: { backgroundColor: colors.danger },
}));
