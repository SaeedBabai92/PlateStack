// Show only volume conversions supplied for this food. Users can weigh their own piece.
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { defaultWeight, exactQuantity, measuresFor, servingGrams } from '../servings';
import { themedStyles } from '../ThemeProvider';

function Choice({ selected, onPress, children }) {
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[styles.choice, selected && styles.active]}>
      <Text style={[styles.label, selected && styles.white]}>{children}</Text>
    </Pressable>
  );
}

export default function ServingInput({ values, onChange, t, language }) {
  const styles = useStyles();
  const [custom, setCustom] = useState(false);
  const [weights, setWeights] = useState(values.preparationWeights?.[values.fineliId] ?? {});
  const [pendingGrams, setPendingGrams] = useState(null);
  const { grams, serving, fineliId } = values;
  const measures = measuresFor(fineliId);
  const unit = serving?.unit ?? 'g';
  const options = measures[unit] ?? [];
  const units = ['g', ...new Set([...Object.keys(measures), ...Object.keys(weights)])];
  if (!units.includes(unit)) units.push(unit);
  const display = value => language === 'fi' ? String(value).replace('.', ',') : String(value);
  const number = value => Number(String(value).replace(',', '.'));
  const quantity = number(serving?.quantity);
  const weight = number(serving?.unitGrams);
  const label = serving ? t.amount + ' (' + t[unit] + ')' : t.weight;

  function update(changes) {
    const next = { ...serving, ...changes };
    if (pendingGrams && changes.unitGrams !== undefined) {
      next.quantity = exactQuantity(pendingGrams, number(next.unitGrams));
    }
    if (next.quantity || changes.quantity !== undefined) setPendingGrams(null);
    onChange({ grams: '', serving: next });
  }

  function select(next) {
    if (unit === next) return;
    setCustom(false);
    // Keep the original weight even when the new unit cannot express it exactly.
    const total = pendingGrams ?? (serving ? servingGrams({ unit, quantity, unitGrams: weight }) : number(grams));
    if (serving && weight > 0) setWeights({ ...weights, [unit]: weight });
    if (next === 'g') {
      setPendingGrams(null);
      onChange({ grams: total > 0 ? display(total) : '', serving: undefined });
      return;
    }
    const unitGrams = weights[next] ?? defaultWeight(measures[next]) ?? '';
    const count = total > 0 ? exactQuantity(total, unitGrams) : 1;
    setPendingGrams(count ? null : total);
    onChange({ grams: '', serving: { unit: next, quantity: display(count || ''), unitGrams } });
  }

  function step(delta) {
    const value = Math.round(((quantity || 0) + delta) * 100) / 100;
    if (value > 0) update({ quantity: display(value) });
  }

  return (
    <View style={styles.block}>
      <View style={styles.row} accessibilityLabel={t.unitLabel}>
        {units.map(key => <Choice key={key} selected={unit === key} onPress={() => select(key)}>{t[key]}</Choice>)}
      </View>
      {!!pendingGrams && <Text style={styles.note}>{display(pendingGrams)} g · {t.enterAmount}</Text>}
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {serving && <Pressable accessibilityRole="button" accessibilityLabel={t.decrease}
          disabled={!(quantity > 1)} style={styles.step} onPress={() => step(-1)}>
          <Text style={[styles.symbol, !(quantity > 1) && styles.dim]}>−</Text>
        </Pressable>}
        <TextInput accessibilityLabel={label} inputMode="decimal" selectTextOnFocus
          value={display(serving ? serving.quantity : grams)}
          onChangeText={value => serving ? update({ quantity: value }) : onChange({ grams: value })}
          style={[styles.input, !!serving && styles.center]} />
        {serving && <Pressable accessibilityRole="button" accessibilityLabel={t.increase}
          style={styles.step} onPress={() => step(1)}><Text style={styles.symbol}>+</Text></Pressable>}
      </View>
      {!!serving && options.length > 1 && (
        <View style={styles.row}>
          {options.map(item => (
            <Choice key={item.label} selected={!custom && weight === item.grams}
              onPress={() => { setCustom(false); update({ unitGrams: item.grams }); }}>
              {t[item.label]} · {display(item.grams)} g
            </Choice>
          ))}
        </View>
      )}
      {!!serving && (custom || !options.length || !options.some(item => item.grams === weight) ? (
        <View style={styles.block}>
          {!weight && !custom && <Text style={styles.note}>{t.missingWeight}</Text>}
          <Text style={styles.label}>{t.gramsPerUnit}</Text>
          <TextInput accessibilityLabel={t.gramsPerUnit} inputMode="decimal" selectTextOnFocus
            style={styles.input} value={display(serving.unitGrams)}
            onChangeText={value => update({ unitGrams: value })} />
        </View>
      ) : (
        <View style={styles.row}>
          <Text style={styles.note}>1 {t[unit].toLowerCase()} ≈ {display(weight)} g</Text>
          {['piece', 'portion'].includes(unit) && (
            <Pressable accessibilityRole="button" onPress={() => setCustom(true)} style={styles.link}>
              <Text style={styles.label}>{t.changeWeight}</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  block: { gap: 7 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, justifyContent: 'space-between' },
  choice: { flexGrow: 1, minWidth: 42, minHeight: 42, paddingHorizontal: 6, backgroundColor: colors.muted,
    alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  label: { fontWeight: '600', fontSize: 14, color: colors.primary },
  note: { color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  active: { backgroundColor: colors.primary },
  white: { color: colors.onPrimary },
  input: { flexGrow: 1, minWidth: 55, minHeight: 46, paddingHorizontal: 12, borderWidth: 1,
    borderRadius: 12, borderColor: colors.border, backgroundColor: colors.field, color: colors.text, fontSize: 17 },
  center: { flex: 1, textAlign: 'center', fontWeight: '600' },
  step: { height: 46, width: 46, backgroundColor: colors.highlight, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontSize: 24, color: colors.primary },
  dim: { opacity: 0.4 },
  link: { justifyContent: 'center', minHeight: 40, paddingHorizontal: 4 },
}));
