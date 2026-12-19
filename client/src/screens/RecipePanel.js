// Build a batch outside the diary. Only the portion the user eats is logged later.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { recipeValues } from '../diary';
import { readProducts, writeProduct } from '../storage/diary';
import { entryName } from '../foodSearch';
import { servingLabel } from '../servings';
import DiaryForm from './DiaryForm';
import { themedStyles } from '../ThemeProvider';

const messages = {
  fi: {
    title: 'Omat reseptit', create: 'Uusi resepti', name: 'Reseptin nimi', add: 'Lisää ainesosa',
    weight: 'Valmiin ruoan paino (g)', remove: 'Poista', edit: 'Muuta määrää',
    hint: 'Kirjaa ainekset ja punnitse valmis ruoka ilman astiaa. Valitse syömäsi määrä myöhemmin aterian hausta.',
    invalid: 'Tarkista ainesosat ja valmiin ruoan paino.', save: 'Tallenna resepti',
    duplicate: 'Nimi on jo käytössä. Avaa vanha resepti tai valitse uusi nimi.',
    saved: 'Resepti tallennettu. Löydät sen nyt ruokahausta.', nested: 'Valitse yksittäinen ainesosa.',
  },
  en: {
    title: 'My recipes', create: 'New recipe', name: 'Recipe name', add: 'Add ingredient',
    weight: 'Finished weight (g)', remove: 'Remove', edit: 'Edit amount',
    hint: 'Enter the ingredients and weigh the finished food without the container. Log your portion later through meal search.',
    invalid: 'Check the ingredients and finished weight.', save: 'Save recipe',
    duplicate: 'This name is in use. Open the existing recipe or choose another name.',
    saved: 'Recipe saved. Find it in food search.', nested: 'Choose a single ingredient.',
  },
};

export default function RecipePanel({ t, language, onClose }) {
  const styles = useStyles();
  const m = messages[language];
  const [recipes, setRecipes] = useState([]);
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [preparation, setPreparation] = useState('cooked');
  const [ingredients, setIngredients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [index, setIndex] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    readProducts().then(items => {
      setRecipes(items.filter(item => item.recipe));
      setLoaded(true);
    }).catch(() => setMessage(t.productsError));
  }, [t]);

  function open(item) {
    setSelected(item);
    setPreparation(item?.preparation ?? 'cooked');
    setName(item?.name ?? '');
    setWeight(item ? item.recipe.yieldGrams.toLocaleString(language, { useGrouping: false }) : '');
    setIngredients(item?.recipe.ingredients ?? []);
    setMessage('');
  }

  const recipe = { ingredients, yieldGrams: Number(weight.replace(',', '.')) };
  let values;
  if (ingredients.length && /^\d+([.,]\d{1,2})?$/.test(weight)) {
    try { values = recipeValues(recipe); } catch { values = null; }
  }

  async function save() {
    if (!name.trim() || !values || busy || !loaded) return;
    if (recipes.some(item => item !== selected && item.name.toLowerCase() === name.trim().toLowerCase())) {
      setMessage(m.duplicate);
      return;
    }
    const product = { name: name.trim(), meal: 'lunch', preparation, grams: 100, per100g: values, recipe };
    setBusy(true);
    try {
      await writeProduct(product);
      setRecipes([product, ...recipes.filter(item => item !== selected)]);
      open(null);
      setMessage(m.saved);
    } catch {
      setMessage(t.diaryWriteError);
    } finally {
      setBusy(false);
    }
  }

  if (index !== null) {
    const entry = ingredients[index];
    return <DiaryForm t={t} language={language} editor={{ entry, ingredient: true, meal: 'lunch' }}
      close={() => setIndex(null)} save={async (food, more, label) => {
        if (food.recipe) {
          setMessage(m.nested);
        } else {
          if (label) await writeProduct(label);
          const items = [...ingredients];
          items[index] = food;
          setIngredients(items);
          setMessage('');
        }
        setIndex(null);
      }} />;
  }

  return (
    <Modal visible transparent onRequestClose={() => !busy && onClose()}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.row}>
            <Text accessibilityRole="header" style={styles.title}>{m.title}</Text>
            <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={onClose}>
              <Text style={styles.bold}>{t.close}</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {!!message && <Text accessibilityLiveRegion="polite" style={styles.info}>{message}</Text>}
            {recipes.length > 0 && !name && !ingredients.length && recipes.map(item => (
              <Pressable key={item.name} accessibilityRole="button" style={styles.button} onPress={() => open(item)}>
                <Text style={styles.bold}>{item.name} · {item.recipe.yieldGrams.toLocaleString(language)} g</Text>
              </Pressable>
            ))}
            <Text style={styles.bold}>{selected ? selected.name : m.create}</Text>
            <Text style={styles.note}>{m.hint}</Text>
            {!selected && <>
              <Text style={styles.bold}>{m.name}</Text>
              <TextInput accessibilityLabel={m.name} value={name} onChangeText={value => {
                setName(value);
                if (loaded) setMessage('');
              }} maxLength={70} style={styles.input} />
              <View style={styles.row}>
                {['cooked', 'asIs'].map(key => (
                  <Pressable key={key} style={[styles.button, styles.item, key === preparation && styles.save]}
                    accessibilityRole="button" accessibilityState={{ selected: key === preparation }}
                    onPress={() => setPreparation(key)}>
                    <Text style={key === preparation ? styles.white : styles.bold}>{t[key]}</Text>
                  </Pressable>
                ))}
              </View>
            </>}
            {ingredients.map((item, i) => {
              const title = entryName(item, language);
              return (
                <View key={i} style={styles.row}>
                  <Pressable style={styles.item} accessibilityRole="button" accessibilityLabel={m.edit + ' · ' + title}
                    onPress={() => setIndex(i)}>
                    <Text style={styles.bold}>{title}</Text>
                    <Text style={styles.note}>{servingLabel(item, t, language)} · {t[item.preparation]}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={m.remove + ' · ' + title}
                    style={styles.button} onPress={() => setIngredients(ingredients.filter((_, n) => n !== i))}>
                    <Text style={styles.bold}>{m.remove}</Text>
                  </Pressable>
                </View>
              );
            })}
            <Pressable accessibilityRole="button" style={styles.button} onPress={() => setIndex(ingredients.length)}>
              <Text style={styles.bold}>{m.add}</Text>
            </Pressable>
            <Text style={styles.bold}>{m.weight}</Text>
            <TextInput accessibilityLabel={m.weight} value={weight} inputMode="decimal" onChangeText={setWeight} style={styles.input} />
            {!!weight && <Text style={styles.note}>{values ? values.kcal.toLocaleString(language) + ' kcal / 100 g' : m.invalid}</Text>}
            {selected && <Pressable accessibilityRole="button" style={styles.button} onPress={() => open(null)}>
              <Text style={styles.bold}>{t.cancel}</Text>
            </Pressable>}
          </ScrollView>
          <Pressable accessibilityRole="button" disabled={!loaded || busy || !name.trim() || !values}
            style={[styles.button, styles.save, (!loaded || busy || !name.trim() || !values) && styles.disabled]} onPress={save}>
            <Text style={styles.white}>{m.save}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(colors => ({
  overlay: { flex: 1, backgroundColor: colors.scrim, padding: 12, justifyContent: 'center', alignItems: 'center' },
  sheet: { maxHeight: '96%', width: '100%', maxWidth: 480, padding: 16, gap: 12, backgroundColor: colors.surface, borderRadius: 22 },
  body: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 20, fontWeight: '700', color: colors.primary, flexShrink: 1 },
  item: { flex: 1, gap: 3, minHeight: 48, justifyContent: 'center' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, minHeight: 48, fontSize: 16, color: colors.primary },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  note: { color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  info: { color: colors.primary, backgroundColor: colors.highlight, borderRadius: 10, padding: 10, fontSize: 15 },
  button: { minHeight: 46, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  save: { backgroundColor: colors.primary },
  disabled: { opacity: 0.5 },
  white: { fontSize: 16, fontWeight: '700', color: colors.onPrimary },
}));
