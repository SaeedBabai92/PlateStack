// Keep common choices inside the picker so the diary only shows logged meals.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { dayKey, shiftDay } from '../diary';
import { diaryFoods, findFoods, favoriteFood, searchDiaryFoods, entryName, packageInfo, rankPreferences } from '../foodSearch';
import { portionQuery } from '../portionQuery';
import { preparationLabel, preferredPreparations } from '../preparations';
import { defaultWeight, measuresFor, searchPortion, servingLabel } from '../servings';
import { canListen, listen } from '../speech';
import { voiceQuery } from '../voiceQuery';
import { packageCode } from '../barcode';
import { catalogName, checkedLabel, needsUnit, searchCatalog } from '../packageCatalog';
import { useBarcodeLookup } from '../useBarcodeLookup';
import { catalogMessages } from '../i18n/catalogMessages';
import { barcodeErrorKey } from '../foodChecks';
import { formMessages } from '../i18n/formMessages';
import { canScan, scan } from '../scan';
import { readDays, readFavorites, readProducts, writeFavorites } from '../storage/diary';
import { nutritionTotal } from '../nutrition';
import { productKey, updatedRecipe } from '../products';
import { Icon } from './MealList';
import { themedStyles, useTheme } from '../ThemeProvider';

const pageSize = 20;
const pickerLabels = {
  fi: {
    recent: 'Viimeksi', own: 'Omat', old: 'Aiempi kirjaus', current: 'Päivitetty resepti',
    recentEmpty: 'Viimeisimmät ruoat näkyvät tässä, kun olet tehnyt kirjauksia.',
    checkUnit: 'Mikä yksikkö pakkauksen ravintoarvoissa on?',
    missingValues: 'Ravintoarvot puuttuvat tai ne täytyy tarkistaa pakkauksesta.',
    complete: 'Täydennä tuotetiedot',
    packages: 'Pakkaukset', noProducts: 'Ei vielä omia tuotteita. Syötä pakkauksen tiedot tai luo resepti.',
  },
  en: {
    recent: 'Recent', own: 'My foods', old: 'Previous entry', current: 'Updated recipe',
    recentEmpty: 'Your most recent foods will appear here after you log a meal.',
    checkUnit: 'Which unit is on the nutrition label?',
    missingValues: 'The nutrition values are missing or need checking against the label.',
    complete: 'Complete product details',
    packages: 'Packages', noProducts: 'No saved products yet. Enter a label or create a recipe.',
  },
};
const barcodePattern = /^(?:\d{8}|\d{13})$/;

function emptyMessage(text, t, labels) {
  if (!text) return t.favoriteHint;
  if (barcodePattern.test(text)) {
    const error = barcodeErrorKey(text);
    return error ? labels[error] : t.unknownCode;
  }
  return text.includes('%') ? t.noExactFood : t.noFoods;
}

function ResultDetails({ food, request, t, language }) {
  const styles = useStyles();
  const portion = searchPortion(food, request);
  const format = value => value.toLocaleString(language, { maximumFractionDigits: 1 });
  const { kcal, protein } = portion?.total ?? food.per100g;
  const missing = (request.unit || request.grams) && !portion;
  const labels = formMessages[language];
  let hint = food.basis === 'ml' ? t.volumeNeeded : t.weightNeeded;
  if (food.basis === 'ml' && request.grams) hint = labels.needVolume;
  if (food.basis !== 'ml' && ['ml', 'dl'].includes(request.unit)) hint = labels.needWeight;
  return (
    <>
      <Text style={styles.detail}>
        {t[preparationLabel(food)]} · {portion ? servingLabel(portion, t, language) : food.basis === 'ml' ? t.perVolume : t.perWeight}
      </Text>
      <Text style={styles.detail}>
        <Text style={styles.energy}>{format(kcal)} kcal</Text> · {t.protein} {format(protein)} g{food.version ? " · Fineli " + food.version : ""}
      </Text>
      {!!missing && <Text style={styles.detail}>{hint}</Text>}
    </>
  );
}

export default function FoodPicker({ t, language, search, setSearch, choose, pair, split, meal,
  initialLibrary = false, preparation = 'last' }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const labels = pickerLabels[language];
  const catalog = catalogMessages[language];
  const { height } = useWindowDimensions();
  const compact = height < 570;
  const { query, filter } = search;
  const request = useMemo(() => portionQuery(query), [query]);
  const { text, unit } = request;
  const [focused, setFocused] = useState(false);
  const [ids, setIds] = useState(null);
  const [{ products, recent, last }, setHistory] = useState({ products: [], recent: [], last: new Map() });
  const [historyFailed, setHistoryFailed] = useState(false);
  const [tab, setTab] = useState(initialLibrary ? 'own' : null);
  const selectedTab = tab ?? (ids?.length ? 'favorites' : recent.length ? 'recent' : products.length ? 'own' : 'favorites');
  const library = selectedTab === 'own';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [limit, setLimit] = useState(pageSize);
  const microphone = useRef(null);
  const locale = language === 'fi' ? 'fi-FI' : 'en-US';
  const [voiceLocale, setVoiceLocale] = useState(null);
  const [listening, setListening] = useState(false);
  const [camera, setCamera] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [voiceError, setVoiceError] = useState(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const local = useMemo(() => searchCatalog(text, products), [text, products]);
  const exact = barcodePattern.test(text);
  const remote = useBarcodeLookup(text, exact ? local[0] : undefined,
    products.some(item => item.barcode === text), historyLoaded, search.scanned);
  const selectedLabel = exact ? remote.food : undefined;
  const partial = selectedLabel && (!selectedLabel.per100g || needsUnit(selectedLabel) || selectedLabel.alternative)
    ? selectedLabel : undefined;
  const allPackages = exact ? (partial || !selectedLabel ? [] : [selectedLabel]) : local;
  const packages = filter === 'all' || filter === 'packages' ? allPackages : [];
  const matchedProducts = useMemo(() => searchDiaryFoods(products, text), [text, products]);
  const { results, approximate, showFilters, dry, showPackages } = useMemo(() => {
    if (!text) {
      const favorites = selectedTab === 'favorites' ? ids ?? [] : [];
      return { results: favorites.map(favoriteFood).filter(Boolean) };
    }
    if (barcodePattern.test(text)) return { results: [] };
    const found = findFoods(text);
    // An exact product match is more useful than a suggested Fineli spelling.
    if (found.approximate && (allPackages.length || matchedProducts.length)) return { results: [] };
    const all = found.results;
    // Do not show a raw/cooked switch for a single preparation or a barcode.
    const options = new Set(all.map(food => food.preparation));
    for (const food of matchedProducts) options.add(food.preparation);
    found.showPackages = allPackages.length > 0 && (all.length > 0 || filter === 'packages');
    found.showFilters = options.has('raw') && options.has('cooked');
    found.dry = options.has('raw') && all.length > 0 &&
      ['dry', 'boiled', 'boiledUnsalted'].includes(preparationLabel(all[0]));
    if (filter !== 'all') found.results = all.filter(food => food.preparation === filter);
    if (unit && request.size !== 'packSize') {
      // Within the same food, show variants with a known weight for the requested unit first.
      const firstName = found.results[0]?.names[0];
      const preferred = food => food.names[0] === firstName && !!defaultWeight(measuresFor(food.id)[unit], request.size);
      found.results.sort((a, b) => Number(preferred(b)) - Number(preferred(a)));
    }
    found.results = rankPreferences(found.results, preparation, last, ids ?? []);
    return found;
  }, [text, filter, ids, unit, request.size, selectedTab, matchedProducts, last, preparation, allPackages]);
  const ownFoods = library && !text ? products : matchedProducts.filter(food =>
    filter === 'all' || filter === food.preparation || (filter === 'packages' && food.barcode));

  useEffect(() => {
    let active = true;
    canListen(locale).then(ready => {
      if (active) setVoiceLocale(ready ? locale : null);
    });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    canScan().then(setCamera).catch(() => setCamera(false));
    readFavorites().then(setIds).catch(() => setError('favoriteError'));
    return () => {
      microphone.current?.abort();
      microphone.current = null;
    };
  }, []);

  useEffect(() => {
    // History suggests portions. A separate library keeps products of any age.
    let active = true;
    const today = dayKey();
    Promise.all([readDays(shiftDay(today, -89), today), readProducts()])
      .then(([days, products]) => {
        if (!active) return;
        const { recent } = diaryFoods(days, meal);
        setHistory({ recent, products, last: preferredPreparations(days) });
        setHistoryFailed(false);
        setHistoryLoaded(true);
      })
      .catch(() => { if (active) setHistoryFailed(true); });
    return () => { active = false; };
  }, [meal]);

  function repeat(entry, name) {
    const food = { ...entry, name, id: entry.fineliId };
    const amount = entry.basis === 'ml' ? { unit: 'ml', quantity: entry.grams } : entry.serving ?? { grams: entry.grams };
    choose(food, { text: name, ...amount });
  }

  function recentRow(entry, description = '') {
    const name = entryName(entry, language);
    const kcal = description ? nutritionTotal([entry]).kcal.toLocaleString(language, { maximumFractionDigits: 1 }) : '';
    const amount = servingLabel(entry, t, language) + (description ? ' · ' + kcal + ' kcal' : '');
    const title = description ? name + ' · ' + description : name;
    return (
      <View style={styles.historyRow}>
        <Pressable accessibilityRole="button"
          accessibilityLabel={t.repeatFood + ' · ' + title + ' · ' + amount + ' · ' + t[entry.preparation]}
          style={styles.recentItem} onPress={() => repeat(entry, name)}>
          <Text style={styles.bold}>{title}</Text>
          <Text style={styles.detail}>{amount} · {t[entry.preparation]}</Text>
        </Pressable>
        {entry.fineliId && (
          <Pressable accessibilityRole="button" disabled={busy || !ids} style={styles.square}
            accessibilityLabel={(ids?.includes(entry.fineliId) ? t.favoriteRemove : t.favoriteAdd) + ' · ' + name}
            onPress={() => toggle(entry.fineliId)}>
            <Text style={styles.star}>{ids?.includes(entry.fineliId) ? '★' : '☆'}</Text>
          </Pressable>
        )}
      </View>
    );
  }

  async function toggle(id) {
    if (!ids || busy) return;
    setBusy(true);
    setError(null);
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [id, ...ids];
    try {
      setIds(await writeFavorites(next, ids));
    } catch {
      setError('diaryWriteError');
    } finally {
      setBusy(false);
    }
  }

  function update(query, filter, scanned = false) {
    remote.reset();
    setTab(null);
    // Typing or clearing a search always takes priority over a late voice result.
    microphone.current?.abort();
    microphone.current = null;
    setListening(false);
    setVoiceError(null);
    setSearch({ query, filter, scanned });
    setLimit(pageSize);
  }

  async function scanPackage() {
    if (scanning) return;
    update(query, filter);
    Keyboard.dismiss();
    setError(null);
    setScanning(true);
    try {
      const code = packageCode(await scan(t.scanBarcode));
      if (code === null) return;
      if (barcodePattern.test(code)) update(code, 'all', true);
      else setError('scanFailed');
    } catch (error) {
      setError((error.code || error.message) === 'ERR_PERMISSION' ? 'scanDenied' : 'scanFailed');
    } finally {
      setScanning(false);
    }
  }

  async function toggleVoice() {
    if (microphone.current) {
      update(query, filter);
      return;
    }
    Keyboard.dismiss();
    const request = new AbortController();
    microphone.current = request;
    setVoiceError(null);
    setListening(true);
    const timer = setTimeout(() => {
      if (request.signal.aborted) return;
      request.abort();
      microphone.current = null;
      setListening(false);
      setVoiceError('voiceRetry');
    }, 15000);
    try {
      const transcript = await listen(locale, request.signal);
      if (request.signal.aborted) return;
      const text = voiceQuery(transcript);
      // The user checks the food and portion before saving a diary entry.
      if (!text || text.length > 100) throw new Error('ERR_SPEECH');
      setTab(null);
      setSearch({ query: text, filter: 'all' });
      setLimit(pageSize);
    } catch (error) {
      if (request.signal.aborted) return;
      const code = error.code || error.message;
      if (code === 'ERR_PERMISSION') setVoiceError('voiceDenied');
      else if (code === 'ERR_UNAVAILABLE') {
        setVoiceLocale(null);
        setVoiceError('voiceUnavailable');
      }
      else if (code !== 'ERR_CANCELLED') setVoiceError('voiceRetry');
    } finally {
      clearTimeout(timer);
      if (microphone.current === request) {
        microphone.current = null;
        setListening(false);
      }
    }
  }

  const source = results.length > 0 && (
    <Text style={styles.source}>{t.foodSource}{' '}
      <Text accessibilityRole="link" style={styles.link}
        onPress={() => Linking.openURL('https://creativecommons.org/licenses/by/4.0/')}>CC BY 4.0</Text>
    </Text>
  );
  // Keep the first match visible when the keyboard leaves little vertical space.
  const manual = (!partial || partial.alternative) && (
    <Pressable accessibilityRole="button" style={styles.manual} onPress={() => choose(null, request)}>
      <Icon path="M5 12h14M12 5v14" size={18} />
      <Text style={styles.bold}>{t.enterManual}</Text>
    </Pressable>
  );
  const filters = (
    <>
      {showFilters || showPackages || filter !== 'all' ? (
        <View style={styles.filters}>
          {['all', ...(showFilters ? ['raw', 'cooked'] : []), ...(showPackages ? ['packages'] : [])].map((key) => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === filter }}
              onPress={() => update(query, key)} style={[styles.chip, key === filter && styles.active]}>
              <Text style={[styles.tabName, key === filter && styles.white]}>{dry && key === 'raw' ? t.dry : key === 'packages' ? labels.packages : t[key]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {error && <Text accessibilityRole="alert" style={styles.error}>{t[error]}</Text>}
      {!text && (!!recent.length || !!ids?.length || !!products.length || library) && (
        <View style={styles.filters}>
          {['favorites', 'recent', 'own'].map(key => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: selectedTab === key }}
              accessibilityLabel={key === 'own' ? t.myProducts : key === 'recent' ? t.recentFoods : t.favorites}
              onPress={() => { setTab(key); setLimit(pageSize); Keyboard.dismiss(); }}
              style={[styles.tab, selectedTab === key && styles.active]}>
              <Text style={[styles.tabName, selectedTab === key && styles.white]}>
                {key === 'favorites' ? t.favorites : labels[key]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
  function labelDetails(item) {
    const values = item.per100g;
    if (!values) return null;
    const fmt = number => number.toLocaleString(language, { maximumFractionDigits: 2 });
    const unit = needsUnit(item) ? catalog.unknownUnit : item.basis === 'ml' ? '100 ml' : '100 g';
    return (
      <Text style={styles.detail}>
        {unit} · {fmt(values.kcal)} kcal{'\n'}
        {t.protein} {fmt(values.protein)} g · {t.carbs} {fmt(values.carbs)} g · {t.fat} {fmt(values.fat)} g
      </Text>
    );
  }

  function reviewRow(item) {
    const chooseLabel = basis => choose({ ...checkedLabel(item, basis), requiresReview: true }, request);
    return (
      <View style={styles.review} key={item.catalog}>
        <Text style={styles.bold}>{item.name}</Text>
        <Text style={styles.detail}>{catalogName(item)} · EAN {item.barcode}</Text>
        {labelDetails(item)}
        {needsUnit(item) ? (
          <>
            <Text style={styles.detail}>{labels.checkUnit}</Text>
            <View style={styles.filters}>
              {['g', 'ml'].map(basis => (
                <Pressable key={basis} accessibilityRole="button" style={[styles.chip, styles.active]}
                  onPress={() => chooseLabel(basis)}>
                  <Text style={[styles.tabName, styles.white]}>{formMessages[language][basis]}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            {!item.per100g && <Text style={styles.detail}>{labels.missingValues}</Text>}
            <Pressable accessibilityRole="button" style={styles.manual} onPress={() => chooseLabel()}>
              <Text style={styles.bold}>{item.per100g ? catalog.pick : labels.complete}</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const scrollManual = height < 450 && (results.length > 0 || ownFoods.length > 0 || packages.length > 0);

  return (
    <View style={[styles.picker, compact && styles.compact]}>
      <View style={[styles.search, focused && styles.focused]}>
        {!query && <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6" />}
        <TextInput autoFocus={!initialLibrary} accessibilityLabel={t.searchFood} value={query} placeholder={t.searchHint}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          autoCorrect={false} returnKeyType="search" maxLength={100} placeholderTextColor={colors.placeholder}
          style={styles.input} onChangeText={(value) => update(value, 'all')} />
        {!!query && (
          <Pressable accessibilityRole="button" accessibilityLabel={t.clear}
            style={styles.square} onPress={() => update('', 'all')}>
            <Icon path="M6 6l12 12M6 18 18 6" size={18} />
          </Pressable>
        )}
        {camera && !query && (
          <Pressable accessibilityRole="button" disabled={scanning} accessibilityLabel={t.scanBarcode}
            style={styles.square} onPress={scanPackage}>
            <Icon path="M3 7V4h4m10 0h4v3M3 17v3h4m10 0h4v-3M7 8v8m3-8v8m4-8v8m3-8v8" />
          </Pressable>
        )}
        {voiceLocale === locale && (
          <Pressable accessibilityRole="button" accessibilityLabel={listening ? t.stopVoice : t.voiceSearch}
            style={[styles.square, styles.mic, listening && styles.recording]} onPress={toggleVoice}>
            <Icon path={listening ? 'M6 6h12v12H6z' : 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6'} />
          </Pressable>
        )}
      </View>
      {listening && <Text accessibilityLiveRegion="polite" style={styles.bold}>{t.listening}</Text>}
      {voiceError && <Text accessibilityRole="alert" style={styles.error}>{t[voiceError]}</Text>}
      {!compact && filters}
      <ScrollView key={query + ':' + filter + ':' + selectedTab} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.list}>
        {compact && filters}
        {pair && (
          <Pressable accessibilityRole="button" onPress={split} style={styles.library}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bold}>{t.splitFoods}</Text>
              <Text style={styles.detail}>{pair.join(' → ')}</Text>
            </View>
            <Icon path="M9 6l6 6-6 6" size={18} />
          </Pressable>
        )}
        {historyFailed && <Text style={styles.empty}>{t.productsError}</Text>}
        {!text && selectedTab === 'recent' && recent.length > 0 && (
          <View style={styles.recent}>
            {recent.map(entry => {
              const updated = updatedRecipe(entry, products);
              return (
                <View key={entry.fineliId ?? productKey(entry)} style={styles.recent}>
                  {recentRow(entry, updated ? labels.old : '')}
                  {updated && recentRow(updated, labels.current)}
                </View>
              );
            })}
          </View>
        )}
        {ownFoods.length > 0 && <Text style={styles.bold}>{t.myProducts}</Text>}
        {ownFoods.slice(0, limit).map(food => (
          <Pressable key={productKey(food)} accessibilityRole="button"
            style={styles.result} onPress={() => choose(food, request)}>
            <Text style={styles.bold}>{food.name}{food.recipe ? ' · ' + t.recipe : ''}</Text>
            {food.barcode && <Text style={styles.detail}>EAN {food.barcode}</Text>}
            <ResultDetails food={food} request={request} t={t} language={language} />
          </Pressable>
        ))}
        {ownFoods.length > 0 && results.length > 0 && <Text style={styles.bold}>Fineli</Text>}
        {approximate && <Text accessibilityLiveRegion="polite" style={styles.empty}>{t.closestFoods}</Text>}
        {remote.allowed && remote.status !== 'found' && (
          <View style={styles.review}>
            {!!remote.status && <Text accessibilityLiveRegion="polite" style={styles.detail}>{catalog[remote.status]}</Text>}
            {remote.status !== 'loading' && remote.status !== 'missing' && (
              <Pressable accessibilityRole="button" style={styles.manual} onPress={remote.lookup}>
                <Text style={styles.bold}>{catalog.find}</Text>
              </Pressable>
            )}
          </View>
        )}
        {partial && (
          <View>
            {!!partial.alternative && <Text style={styles.error}>{catalog.compare}</Text>}
            {reviewRow(partial)}
            {!!partial.alternative && reviewRow(partial.alternative)}
          </View>
        )}
        {!partial && remote.status !== 'loading' && !pair && !ownFoods.length && !packages.length && !results.length && (text || (ids && (selectedTab !== 'recent' || !recent.length))) && (
          <Text accessibilityLiveRegion="polite" style={styles.empty}>
            {!text && library ? labels.noProducts : !text && selectedTab === 'recent' ? labels.recentEmpty :
              emptyMessage(text, t, formMessages[language])}
          </Text>
        )}
        {results.slice(0, limit).map((food) => {
          const selected = ids?.includes(food.id);
          const name = food[language];
          return (
            <View key={food.id} style={styles.row}>
              <Pressable accessibilityRole="button" onPress={() => choose(food, request)}
                style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                <Text style={styles.bold}>{name}</Text>
                <ResultDetails food={food} request={request} t={t} language={language} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }}
                accessibilityLabel={(selected ? t.favoriteRemove : t.favoriteAdd) + ' · ' + name}
                style={styles.square} disabled={!ids || busy} onPress={() => toggle(food.id)}>
                <Svg width={23} height={23} viewBox="0 0 24 24" aria-hidden>
                  <Path d="m12 2 3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z"
                    stroke={selected ? colors.favorite : colors.mutedText} strokeWidth={1.7} strokeLinejoin="round"
                    fill={selected ? '#FFD264' : 'none'} />
                </Svg>
              </Pressable>
            </View>
          );
        })}
        {(partial || packages.some(food => food.catalog !== 'pika' || food.alternative)) && (
          <Text style={styles.source}>
            {packageInfo.source} · <Text accessibilityRole="link" style={styles.link}
              onPress={() => Linking.openURL(packageInfo.licenseUrl)}>{packageInfo.license}</Text>
          </Text>
        )}
        {packages.slice(0, limit).map(food => {
          const check = food.alternative || !food.per100g || needsUnit(food);
          return (
            <Pressable key={food.barcode} accessibilityRole="button"
              style={styles.result} onPress={() => {
                if (check) {
                  Keyboard.dismiss();
                  update(food.barcode, 'all');
                } else choose(checkedLabel(food), request);
              }}>
              <Text style={styles.bold}>{food.matchedName ?? food.name}</Text>
              <Text style={styles.detail}>{catalogName(food)} · EAN {food.barcode}</Text>
              {check ? <Text style={styles.detail}>{food.alternative ? catalog.compare :
                food.per100g ? labels.checkUnit : labels.missingValues}</Text>
                : <ResultDetails food={food} request={request} t={t} language={language} />}
            </Pressable>
          );
        })}
        {(results.length > limit || ownFoods.length > limit || packages.length > limit) && (
          <Pressable accessibilityRole="button" style={styles.more} onPress={() => setLimit(limit + pageSize)}>
            <Text style={styles.bold}>{t.moreFoods}</Text>
          </Pressable>
        )}
        {scrollManual && manual}
        {compact && source}
      </ScrollView>
      {!scrollManual && manual}
      {!compact && source}
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  picker: { flexShrink: 1, paddingHorizontal: 19, paddingTop: 6, paddingBottom: 15, gap: 10 },
  compact: { gap: 6, paddingBottom: 10, paddingTop: 0, paddingHorizontal: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.field, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingLeft: 11 },
  focused: { borderColor: colors.primary, backgroundColor: colors.surface },
  input: { ...Platform.select({ web: { outlineStyle: 'none' } }), flex: 1, minWidth: 0, minHeight: 48, fontSize: 16, color: colors.primary },
  filters: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: { flexGrow: 1, borderRadius: 20, backgroundColor: colors.muted, paddingHorizontal: 7, minHeight: 44, justifyContent: 'center' },
  active: { backgroundColor: colors.primary },
  white: { color: colors.onPrimary },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  list: { flexShrink: 1, maxHeight: 400 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    borderRadius: 16, backgroundColor: colors.muted },
  tabName: { color: colors.primary, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  review: { gap: 9, paddingVertical: 10 },
  recent: { gap: 5 },
  historyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.muted, borderRadius: 12 },
  star: { fontSize: 23, color: colors.favorite },
  library: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10,
    minHeight: 46, borderRadius: 12, backgroundColor: colors.highlight, marginBottom: 8 },
  recentItem: { flex: 1, padding: 10, gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: colors.divider },
  result: { flexGrow: 1, flexShrink: 1, gap: 2, paddingVertical: 10 },
  energy: { color: colors.primary, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  detail: { color: colors.mutedText, fontSize: 13, lineHeight: 18 },
  empty: { fontSize: 15, color: colors.mutedText, lineHeight: 22, paddingVertical: 5 },
  square: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mic: { borderRadius: 14, marginRight: 2, backgroundColor: colors.highlight },
  recording: { backgroundColor: colors.warning },
  manual: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.highlight, minHeight: 46, borderRadius: 23 },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  source: { color: colors.mutedText, fontSize: 12, textAlign: 'center', lineHeight: 16 },
  link: { textDecorationLine: 'underline' },
  error: { color: colors.warningText, backgroundColor: colors.warning, padding: 8, borderRadius: 10 },
}));
