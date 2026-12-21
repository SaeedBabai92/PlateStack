import { useState } from 'react';
import { Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { themedStyles, useTheme } from '../ThemeProvider';
import { groups, groupName } from './movements';
import { canPair, moveBlock, pairNext, splitGroup, supersetAt, supersetLabel } from './supersets';

const words = {
  fi: {
    name: 'Ohjelman nimi', example: 'Esim. Voimajakso', days: 'Treenipäivät', day: 'Päivä',
    newDay: '+ Lisää päivä', dayName: 'Päivän nimi', deleteDay: 'Poista päivä',
    exercises: 'Liikkeet', add: '+ Lisää liike', sets: 'Sarjat', reps: 'Toistot', time: 'Aika sekunteina',
    low: 'Väh.', high: 'Enint.', rest: 'Lepo (s)', up: 'Siirrä ylemmäs', down: 'Siirrä alemmas',
    tip: 'Sama luku molempiin tavoitekenttiin tarkoittaa tarkkaa tavoitetta. Kaksi nollaa tarkoittaa maksimia. Lepoaika 0 poistaa ajastimen käytöstä.',
    technique: 'Tekniikka tai ohje', optional: 'Valinnainen', targets: 'Sarjakohtaiset tavoitteet',
    replace: 'Sarjamäärän tai tavoitteen muutos korvaa nämä tavoitteet.',
    cancel: 'Peruuta', save: 'Tallenna ohjelma', remove: 'Poista', keep: 'Säilytä',
    confirmDay: 'Poistetaanko päivä ja sen kaikki liikkeet?', confirmItem: 'Poistetaanko liike tästä päivästä?',
    noTitle: 'Anna ohjelmalle nimi.', missing: 'Anna päivälle nimi.', empty: 'Lisää päivälle vähintään yksi liike.',
    badSets: 'Anna sarjojen määräksi 1–99.', badRest: 'Anna lepoaika kokonaisina sekunteina (0–9999).',
    badGoal: 'Anna tavoite pienimmästä suurimpaan kokonaislukuina (1–9999). Maksimia varten kirjoita molempiin 0.',
    phase: 'Jakso', pair: 'Yhdistä supersarjaksi', split: 'Pura supersarja', superset: 'Supersarja',
    linkTip: 'Tee yksi sarja kutakin liikettä vuorotellen. Lepoaika alkaa kyseisen liikkeen kuittauksesta.',
    exercise: 'Liikkeen nimi', missingExercise: 'Anna liikkeelle nimi.', muscle: 'Päälihasryhmä',
    measure: 'Kirjaustapa', kg: 'Kg + toistot', bw: 'Toistot', seconds: 'Sekunnit',
  },
  en: {
    name: 'Program name', example: 'E.g. Strength block', days: 'Training days', day: 'Day',
    newDay: '+ Add day', dayName: 'Day name', deleteDay: 'Remove day',
    exercises: 'Exercises', add: '+ Add exercise', sets: 'Sets', reps: 'Reps', time: 'Time in seconds',
    low: 'Min', high: 'Max', rest: 'Rest (s)', up: 'Move up', down: 'Move down',
    tip: 'Enter the same target twice for an exact goal. Use two zeros for maximum effort. Set rest to 0 to disable the timer.',
    technique: 'Technique or instructions', optional: 'Optional', targets: 'Targets by set',
    replace: 'Changing the set count or target replaces these targets.',
    cancel: 'Cancel', save: 'Save program', remove: 'Remove', keep: 'Keep',
    confirmDay: 'Remove this day and all its exercises?', confirmItem: 'Remove this exercise from this day?',
    noTitle: 'Enter a program name.', missing: 'Enter a name for the day.', empty: 'Add at least one exercise to the day.',
    badSets: 'Enter 1–99 sets.', badRest: 'Enter rest in whole seconds (0–9999).',
    badGoal: 'Use ascending whole numbers (1–9999) for the target. For maximum effort, enter 0 in both fields.',
    phase: 'Phase', pair: 'Create superset', split: 'Unlink superset', superset: 'Superset',
    linkTip: 'Alternate one set of each exercise. Rest starts when you log the corresponding exercise.',
    exercise: 'Exercise name', missingExercise: 'Enter an exercise name.', muscle: 'Primary muscle',
    measure: 'Tracking', kg: 'Kg + reps', bw: 'Reps', seconds: 'Seconds',
  },
};

function number(value) {
  const text = String(value ?? '').trim();
  return /^\d{1,4}$/.test(text) ? Number(text) : NaN;
}

function Action({ children, onPress, tone = 'plain', selected, label, disabled }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.action, tone === 'primary' && s.primary, tone === 'soft' && s.soft,
        tone === 'tool' && s.tool, disabled && s.disabled, pressed && s.pressed]}>
      {typeof children === 'string'
        ? <Text style={[s.actionText, tone === 'primary' && s.white, tone === 'soft' && s.purple,
          tone === 'danger' && s.danger]}>{children}</Text>
        : children}
    </Pressable>
  );
}

function Confirm({ text, t, onYes, onNo }) {
  const s = useStyles();
  return (
    <View style={s.confirm}>
      <Text style={s.label}>{text}</Text>
      <View style={s.row}>
        <Action onPress={onNo}>{t.keep}</Action>
        <Action tone="danger" onPress={onYes}>{t.remove}</Action>
      </View>
    </View>
  );
}

function Field({ label, value, onChangeText, numeric, description, ...props }) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={numeric ? s.cell : s.field}>
      <Text style={[s.label, numeric && s.caption]}>{label}</Text>
      <TextInput accessibilityLabel={description || label} placeholderTextColor={colors.placeholder}
        keyboardType={numeric ? 'number-pad' : 'default'} selectTextOnFocus={!!numeric}
        value={String(value ?? '')} onChangeText={onChangeText}
        style={[s.input, numeric && s.numeric, props.multiline && s.multiline]} {...props} />
    </View>
  );
}

function ImportFields({ item, t, language, change }) {
  const [choosing, setChoosing] = useState(false);
  const s = useStyles();
  return <>
    <Field label={t.exercise} value={item.name} onChangeText={value => change('name', value)} />
    <View style={s.row}>
      <Action tone="soft" onPress={() => setChoosing(!choosing)}>
        {t.muscle + ' · ' + groupName(item.g, language) + (choosing ? ' ▴' : ' ▾')}
      </Action>
    </View>
    {choosing && <View style={s.row}>{Object.keys(groups).map(g => (
      <Action key={g} selected={item.g === g} tone={item.g === g ? 'primary' : 'soft'}
        onPress={() => { change('g', g); setChoosing(false); }}>{groupName(g, language)}</Action>
    ))}</View>}
    <Text style={s.label}>{t.measure}</Text>
    <View style={s.row}>{[['kg', t.kg], ['bw', t.bw], ['time', t.seconds]].map(([type, label]) => (
      <Action key={type} selected={item.type === type} tone={item.type === type ? 'primary' : 'soft'}
        onPress={() => change('type', type)}>{label}</Action>
    ))}</View>
  </>;
}

// The parent keeps the draft alive while the exercise picker is on screen.
export function PlanEditor({ draft, onChange, onPick, onSave, onCancel, language }) {
  const t = language === 'en' ? words.en : words.fi;
  const s = useStyles();
  const { colors } = useTheme();
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);
  const phaseIndex = draft.phase ?? 0;
  const phase = draft.phases[phaseIndex];
  const { days } = phase;
  const index = draft.index ?? 0;
  const current = days[index];

  function update(patch) {
    setError('');
    setRemoving(null);
    onChange({ ...draft, ...patch });
  }
  function updateDays(next, selected = index) {
    update({ index: selected, phases: draft.phases.map((p, i) => i === phaseIndex ? { ...p, days: next } : p) });
  }
  function updateDay(patch) {
    updateDays(days.map((day, i) => i === index ? { ...day, ...patch } : day));
  }
  function updateItem(i, key, value) {
    const items = current.items.slice();
    const item = { ...items[i], [key]: value };
    if ((['n', 'lo', 'hi'].includes(key) && String(items[i][key]) !== value) ||
        (key === 'type' && (items[i].type === 'time') !== (value === 'time'))) {
      delete item.targets;
    }
    items[i] = item;
    updateDay({ items });
  }
  function move(i, offset) {
    updateDay({ items: moveBlock(current.items, i, offset) });
  }
  function addDay() {
    const names = new Set(days.map(day => day.name.trim()));
    let order = days.length + 1;
    while (names.has(t.day + ' ' + order)) order += 1;
    updateDays([...days, { name: t.day + ' ' + order, items: [] }], days.length);
  }
  function save() {
    Keyboard.dismiss();
    setRemoving(null);
    const name = draft.name.trim();
    if (!name) return setError(t.noTitle);
    const phases = [];
    for (const [p, block] of draft.phases.entries()) {
      const clean = [];
      if (!block.days.length) {
        onChange({ ...draft, phase: p, index: 0 });
        return setError(t.empty);
      }
      for (const [j, day] of block.days.entries()) {
        const fail = message => {
          if (p !== phaseIndex || j !== index) onChange({ ...draft, phase: p, index: j });
          const label = day.name.trim() || t.day + ' ' + (j + 1);
          setError([draft.phases.length > 1 && block.name, label, message].filter(Boolean).join(' · '));
        };
        if (!day.name.trim()) return fail(t.missing);
        if (!day.items.length) return fail(t.empty);
        const items = [];
        for (const item of day.items) {
          const n = number(item.n), lo = number(item.lo), hi = number(item.hi), rest = number(item.rest);
          const itemName = item.name.trim();
          if (!itemName) return fail(t.missingExercise);
          const prefix = itemName + ' · ';
          if (!(n >= 1 && n <= 99)) return fail(prefix + t.badSets);
          if (!(lo === 0 && hi === 0) && !(lo >= 1 && hi >= lo)) return fail(prefix + t.badGoal);
          if (!Number.isFinite(rest)) return fail(prefix + t.badRest);
          items.push({ ...item, name: itemName, n, lo, hi, rest, hint: (item.hint || '').trim() });
        }
        clean.push({ ...day, name: day.name.trim(), items });
      }
      phases.push({ ...block, days: clean });
    }
    if (!phases.length) return setError(t.empty);
    setError('');
    onSave({ ...draft, name, index, phases });
  }

  const errorLine = error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null;
  return (
    <View style={s.root}>
      <View style={s.card}>
        <Field label={t.name} value={draft.name} onChangeText={name => update({ name })} placeholder={t.example} />
        {draft.phases.length > 1 && <>
          <Text style={s.heading}>{t.phase} {phaseIndex + 1}/{draft.phases.length}</Text>
          <View style={s.row}>
            {draft.phases.map((block, p) => (
              <Action key={p} onPress={() => update({ phase: p, index: 0 })} selected={p === phaseIndex}
                tone={p === phaseIndex ? 'primary' : 'soft'}>{block.name || t.phase + ' ' + (p + 1)}</Action>
            ))}
          </View>
        </>}
        <View style={s.between}>
          <Text style={s.heading}>{t.days}</Text>
          <Action onPress={addDay} tone="soft">{t.newDay}</Action>
        </View>
        <View style={s.row}>
          {days.map((day, i) => (
            <Action key={i} onPress={() => update({ index: i })} selected={i === index}
              tone={index === i ? 'primary' : 'soft'}>{day.name.trim() || t.day + ' ' + (i + 1)}</Action>
          ))}
        </View>
        {current && <Field label={t.dayName} value={current.name} onChangeText={name => updateDay({ name })} />}
        {current && days.length > 1 && (removing === 'day'
          ? <Confirm t={t} text={t.confirmDay} onNo={() => setRemoving(null)}
            onYes={() => updateDays(days.filter((_, i) => i !== index), Math.min(index, days.length - 2))} />
          : <View style={s.row}><Action tone="danger" onPress={() => setRemoving('day')}>{t.deleteDay}</Action></View>)}
      </View>
      {errorLine}
      {current && <>
        <View style={s.between}>
          <Text style={s.heading}>{t.exercises} · {current.items.length}</Text>
          <Action tone="soft" onPress={() => { setRemoving(null); onPick(); }}>{t.add}</Action>
        </View>
        {current.items.length > 0 && <Text style={s.note}>{t.tip}</Text>}
        {current.items.map((item, i) => {
          const unit = item.type === 'time' ? t.time : t.reps;
          const targets = Array.isArray(item.targets) ? item.targets.join(' / ') : '';
          const members = supersetAt(current.items, i);
          const linked = members.length > 0;
          const first = members[0] ?? i, last = members[members.length - 1] ?? i;
          const pairTitle = t.pair + ' · ' + item.name + ' + ' + current.items[i + 1]?.name;
          return (
            <View key={[phaseIndex, index, item.id, i].join(':')} style={[s.card, linked && s.paired]}>
              {linked && first === i && <>
                <View style={s.between}>
                  <Text style={s.tag}>{t.superset} · {members.map(k => supersetLabel(current.items[k])).join(' ↔ ')}</Text>
                  <Action tone="soft" label={t.split + ' · ' + supersetLabel(item)}
                    onPress={() => updateDay({ items: splitGroup(current.items, i) })}>{t.split}</Action>
                </View>
                <Text style={s.note}>{t.linkTip}</Text>
              </>}
              <View style={s.between}>
                <View style={s.title}>
                  {!!item.tag && <Text style={s.tag}>{item.tag}</Text>}
                  <Text style={s.heading}>{i + 1}. {item.name}</Text>
                </View>
                {current.items.length > 1 && <View style={s.row}>
                  {[-1, 1].map(offset => (
                    <Action key={offset} tone="tool" onPress={() => move(i, offset)}
                      label={(offset < 0 ? t.up : t.down) + ' · ' + item.name}
                      disabled={offset < 0 ? first === 0 : last === current.items.length - 1}>
                      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" aria-hidden>
                        <Path d={offset < 0 ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'}
                          stroke={colors.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </Svg>
                    </Action>
                  ))}
                </View>}
              </View>
              {draft.imported === true && <ImportFields item={item} t={t} language={language}
                change={(key, value) => updateItem(i, key, value)} />}
              <Text style={s.note}>{unit}</Text>
              <View style={s.row}>
                {[['n', t.sets], ['lo', t.low], ['hi', t.high], ['rest', t.rest]].map(([key, label]) => (
                  <Field key={key} numeric label={label} description={item.name + ' · ' +
                    (key === 'lo' || key === 'hi' ? unit + ' ' : '') + label} value={item[key]}
                    onChangeText={value => updateItem(i, key, value)} />
                ))}
              </View>
              {!!targets && <View style={s.field}>
                <Text style={s.label}>{t.targets} · {targets}</Text>
                <Text style={s.note}>{t.replace}</Text>
              </View>}
              <Field label={t.technique} description={item.name + ' · ' + t.technique}
                placeholder={t.optional} multiline value={item.hint} onChangeText={value => updateItem(i, 'hint', value)} />
              {canPair(current.items, i) && <Action tone="soft" label={pairTitle}
                onPress={() => updateDay({ items: pairNext(current.items, i) })}>
                {t.pair + ' · ' + current.items[i + 1].name}
              </Action>}
              {removing === i
                ? <Confirm text={t.confirmItem} t={t} onNo={() => setRemoving(null)}
                  onYes={() => updateDay({ items: splitGroup(current.items, i).filter((_, k) => k !== i) })} />
                : <View style={s.row}><Action tone="danger" label={t.remove + ' · ' + item.name}
                  onPress={() => setRemoving(i)}>{t.remove}</Action></View>}
            </View>
          );
        })}
        {current.items.length > 0 && <Action tone="soft" onPress={() => { setRemoving(null); onPick(); }}>{t.add}</Action>}
      </>}
      {!!current?.items.length && errorLine}
      <Action tone="primary" onPress={save}>{t.save}</Action>
      <Action onPress={onCancel}>{t.cancel}</Action>
    </View>
  );
}

const useStyles = themedStyles(colors => ({
  root: { width: '100%', gap: 12, paddingBottom: 24 },
  card: { borderWidth: 1, borderColor: colors.divider, borderRadius: 18, padding: 14, gap: 10, backgroundColor: colors.surface },
  paired: { borderLeftColor: '#8066DA', borderLeftWidth: 4 },
  field: { gap: 6 },
  cell: { flexGrow: 1, flexBasis: 56, minWidth: 56, gap: 5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'flex-end' },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexGrow: 1, flexBasis: 135, gap: 5 },
  heading: { color: colors.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.5 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  note: { color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  caption: { textAlign: 'center', fontSize: 13 },
  input: { minHeight: 48, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16,
    color: colors.text, backgroundColor: colors.field, borderWidth: 1, borderColor: colors.border },
  numeric: { fontWeight: '700', textAlign: 'center', paddingHorizontal: 3 },
  multiline: { textAlignVertical: 'top', minHeight: 54 },
  action: { justifyContent: 'center', alignItems: 'center', minHeight: 48, paddingVertical: 8, paddingHorizontal: 12,
    maxWidth: '100%', borderRadius: 12 },
  actionText: { color: colors.text, fontSize: 15, textAlign: 'center', fontWeight: '700', flexShrink: 1 },
  white: { color: '#FFFFFF' },
  purple: { color: '#5137B8' },
  soft: { backgroundColor: '#EDE9FF' },
  primary: { backgroundColor: '#6950D5' },
  tag: { color: '#5137B8', backgroundColor: '#EDE9FF', alignSelf: 'flex-start', borderRadius: 7, padding: 6,
    fontSize: 13, fontWeight: '700' },
  tool: { width: 48, backgroundColor: colors.muted },
  disabled: { opacity: 0.28 },
  pressed: { opacity: 0.72 },
  danger: { color: colors.danger },
  confirm: { padding: 12, borderWidth: 1, borderColor: colors.divider, borderRadius: 14, gap: 6 },
  error: { borderRadius: 12, padding: 12, fontWeight: '600', color: colors.warningText, backgroundColor: colors.warning },
}));
