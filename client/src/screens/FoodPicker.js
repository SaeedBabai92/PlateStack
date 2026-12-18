// Show saved favorites until the user starts a search.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { dayKey, shiftDay } from '../diary';
import { diaryFoods, findFoods, favoriteFood, searchDiaryFoods, searchPackages, entryName } from '../foodSearch';
import { portionQuery } from '../portionQuery';
import { preparationLabel, preferredPreparations, preferLastMatch } from '../preparations';
import { defaultWeight, measuresFor, searchPortion, servingLabel } from '../servings';
import { canListen, listen } from '../speech';
import { voiceQuery } from '../voiceQuery';
import { barcodeErrorKey } from '../foodChecks';
import { formMessages } from '../i18n/formMessages';
import { canScan, scan } from '../scan';
import { readDays, readFavorites, readProducts, writeFavorites } from '../storage/diary';
import { productKey } from '../products';
import { colors } from '../theme';
import { Icon } from './MealList';

const pageSize = 20;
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

export default function FoodPicker({ t, language, search, setSearch, choose, pair, split }) {
  const { height } = useWindowDimensions();
  const compact = height < 570;
  const { query, filter } = search;
  const request = useMemo(() => portionQuery(query), [query]);
  const { text, unit } = request;
  const [focused, setFocused] = useState(false);
  const [ids, setIds] = useState(null);
  const [{ products, recent, last }, setHistory] = useState({ products: [], recent: [], last: new Map() });
  const [historyFailed, setHistoryFailed] = useState(false);
  const [library, setLibrary] = useState(false);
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
  const { results, approximate, showFilters, dry } = useMemo(() => {
    if (!text) {
      const favorites = (ids ?? []).filter(id => !recent.some(entry => entry.fineliId === id));
      return { results: library ? [] : favorites.map(favoriteFood).filter(Boolean) };
    }
    if (barcodePattern.test(text)) return { results: [] };
    const found = findFoods(text);
    const all = found.results;
    // Do not show a raw/cooked switch for a single preparation or a barcode.
    const options = new Set(all.map(food => food.preparation));
    for (const food of searchDiaryFoods(products, text)) options.add(food.preparation);
    for (const food of searchPackages(text, 'all', products)) options.add(food.preparation);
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
    found.results = preferLastMatch(found.results, last);
    return found;
  }, [text, filter, ids, unit, request.size, recent, library, products, last]);
  const packages = searchPackages(text, filter, products);
  const ownFoods = useMemo(() => library && !text ? products : searchDiaryFoods(products, text, filter),
    [products, text, filter, library]);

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
    // History suggests portions. A separate library keeps products of any age.
    const today = dayKey();
    Promise.all([readDays(shiftDay(today, -89), today), readProducts()])
      .then(([days, saved]) => setHistory({ recent: diaryFoods(days).recent, products: saved, last: preferredPreparations(days) }))
      .catch(() => setHistoryFailed(true));
    return () => {
      microphone.current?.abort();
      microphone.current = null;
    };
  }, []);

  function repeat(entry, name) {
    const food = { ...entry, name, id: entry.fineliId };
    const amount = entry.basis === 'ml' ? { unit: 'ml', quantity: entry.grams } : entry.serving ?? { grams: entry.grams };
    choose(food, { text: name, ...amount });
  }

  async function toggle(id) {
    if (!ids || busy) return;
    setBusy(true);
    setError(null);
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [id, ...ids];
    try {
      await writeFavorites(next);
      setIds(next);
    } catch {
      setError('diaryWriteError');
    } finally {
      setBusy(false);
    }
  }

  function update(query, filter) {
    setLibrary(false);
    // Typing or clearing a search always takes priority over a late voice result.
    microphone.current?.abort();
    microphone.current = null;
    setListening(false);
    setVoiceError(null);
    setSearch({ query, filter });
    setLimit(pageSize);
  }

  async function scanPackage() {
    if (scanning) return;
    update(query, filter);
    Keyboard.dismiss();
    setError(null);
    setScanning(true);
    try {
      const code = await scan(t.scanBarcode);
      if (code === null) return;
      if (barcodePattern.test(code)) update(code, 'all');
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

  const source = (
    <Text style={styles.source}>{t.foodSource}{' '}
      <Text accessibilityRole="link" style={styles.link}
        onPress={() => Linking.openURL('https://creativecommons.org/licenses/by/4.0/')}>CC BY 4.0</Text>
    </Text>
  );
  // Keep the first match visible when the keyboard leaves little vertical space.
  const manual = (
    <Pressable accessibilityRole="button" style={styles.manual} onPress={() => choose(null, request)}>
      <Icon path="M5 12h14M12 5v14" size={18} />
      <Text style={styles.bold}>{t.enterManual}</Text>
    </Pressable>
  );
  const scrollManual = height < 410 && (results.length > 0 || ownFoods.length > 0 || packages.length > 0);

  return (
    <View style={[styles.picker, compact && styles.compact]}>
      <View style={[styles.search, focused && styles.focused]}>
        {!query && <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6" />}
        <TextInput autoFocus accessibilityLabel={t.searchFood} value={query} placeholder={t.searchHint}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          autoCorrect={false} returnKeyType="search" maxLength={100} placeholderTextColor="#61786D"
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
      {showFilters || filter !== 'all' ? (
        <View style={styles.filters}>
          {['all', 'raw', 'cooked'].map((key) => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === filter }}
              onPress={() => update(query, key)} style={[styles.chip, key === filter && styles.active]}>
              <Text style={[styles.bold, key === filter && styles.white]}>{dry && key === 'raw' ? t.dry : t[key]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {error && <Text accessibilityRole="alert" style={styles.error}>{t[error]}</Text>}
      <ScrollView key={query + ':' + filter} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.list}>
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
        {!query.trim() && products.length > 0 && (
          <Pressable accessibilityRole="button" onPress={() => setLibrary(!library)} style={styles.library}>
            <Text style={styles.bold}>{library ? t.backToRecent : t.myProducts + ' (' + products.length + ')'}</Text>
            <Icon path={library ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} size={18} />
          </Pressable>
        )}
        {!library && !query.trim() && recent.length > 0 && (
          <View style={styles.recent}>
            <Text style={styles.bold}>{t.recentFoods}</Text>
            {recent.map(entry => {
              const name = entryName(entry, language);
              const amount = servingLabel(entry, t, language);
              return (
                <View key={entry.fineliId ?? productKey(entry)} style={styles.historyRow}>
                <Pressable accessibilityRole="button"
                  accessibilityLabel={t.repeatFood + ' · ' + name + ' · ' + amount + ' · ' + t[entry.preparation]}
                  style={styles.recentItem} onPress={() => repeat(entry, name)}>
                  <Text style={styles.bold}>{name}</Text>
                  <Text style={styles.detail}>{amount} · {t[entry.preparation]}</Text>
                </Pressable>
                {ids?.includes(entry.fineliId) && (
                  <Pressable accessibilityRole="button" disabled={busy} style={styles.square}
                    accessibilityLabel={t.favoriteRemove + ' · ' + name} onPress={() => toggle(entry.fineliId)}>
                    <Text style={styles.star}>★</Text>
                  </Pressable>
                )}
                </View>
              );
            })}
          </View>
        )}
        {!text && !library && (results.length > 0 || !ids?.length) && <Text style={styles.bold}>{t.favorites}</Text>}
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
        {!pair && !ownFoods.length && !packages.length && !results.length && (text || ids?.length === 0) && (
          <Text accessibilityLiveRegion="polite" style={styles.empty}>
            {emptyMessage(text, t, formMessages[language])}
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
                    stroke={selected ? '#925900' : '#587266'} strokeWidth={1.7} strokeLinejoin="round"
                    fill={selected ? '#FFD264' : 'none'} />
                </Svg>
              </Pressable>
            </View>
          );
        })}
        {packages.map(food => (
          <Pressable key={food.barcode} accessibilityRole="button" style={styles.result}
            onPress={() => choose(food, request)}>
            <Text style={styles.bold}>{food.name}</Text>
            <Text style={styles.detail}>{t.packageLabel} · EAN {food.barcode}</Text>
            <ResultDetails food={food} request={request} t={t} language={language} />
          </Pressable>
        ))}
        {(results.length > limit || ownFoods.length > limit) && (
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

const styles = StyleSheet.create({
  picker: { flexShrink: 1, paddingHorizontal: 19, paddingTop: 6, paddingBottom: 15, gap: 10 },
  compact: { gap: 6, paddingBottom: 10, paddingTop: 0, paddingHorizontal: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#F6F9F3', borderWidth: 1, borderColor: '#A8C4B5', borderRadius: 16, paddingLeft: 11 },
  focused: { borderColor: colors.primary, backgroundColor: '#FFF' },
  input: { ...Platform.select({ web: { outlineStyle: 'none' } }), flex: 1, minWidth: 0, minHeight: 48, fontSize: 16, color: colors.primary },
  filters: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: { borderRadius: 20, backgroundColor: '#EFF3EC', paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  active: { backgroundColor: colors.primary },
  white: { color: '#fff' },
  bold: { color: colors.primary, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  list: { flexShrink: 1, maxHeight: 400 },
  recent: { gap: 5, marginBottom: 15 },
  historyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF3EC', borderRadius: 12 },
  star: { fontSize: 23, color: '#925900' },
  library: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10,
    minHeight: 46, borderRadius: 12, backgroundColor: '#E1F1D1', marginBottom: 8 },
  recentItem: { flex: 1, padding: 10, gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: colors.divider },
  result: { flexGrow: 1, flexShrink: 1, gap: 2, paddingVertical: 10 },
  energy: { color: colors.primary, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  detail: { color: '#466054', fontSize: 13, lineHeight: 18 },
  empty: { fontSize: 15, color: colors.mutedText, lineHeight: 22, paddingVertical: 5 },
  square: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mic: { borderRadius: 14, marginRight: 2, backgroundColor: '#E1F1D1' },
  recording: { backgroundColor: '#FFBD75' },
  manual: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#E1F1D1', minHeight: 46, borderRadius: 23 },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  source: { color: '#52695C', fontSize: 12, textAlign: 'center', lineHeight: 16 },
  link: { textDecorationLine: 'underline' },
  error: { color: colors.warningText, backgroundColor: colors.warning, padding: 8, borderRadius: 10 },
});
