import { useState, useMemo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { useTheme } from '../ThemeProvider';
import { groups } from './movements';

const englishGroups = {
  ch: 'Chest', ba: 'Back', sh: 'Shoulders', tr: 'Triceps', bi: 'Biceps', fo: 'Forearms',
  gl: 'Glutes', ca: 'Calves', ha: 'Hamstrings', ab: 'Core', ad: 'Adductors', qu: 'Quads',
  cardio: 'Cardio',
};

function dayLabel(time, full = false) {
  const d = new Date(time);
  return [d.getDate(), d.getMonth() + 1, full ? d.getFullYear() : ''].join('.');
}

function duration(seconds) {
  const s = Math.round(seconds);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function number(x, en) {
  const value = String(Math.round(x * 100) / 100);
  return en ? value : value.replace('.', ',');
}

function delta(x, en) {
  return (x > 0 ? '+' : '') + number(x, en);
}

const sum = rows => rows.reduce((total, row) => total + Number(row.r), 0);
const work = item => item.sets.filter(s => s.done && !s.warm);
const idOf = item => String(item.id);

function setLabel(row, exercise, en) {
  if (!row) return '—';
  if (exercise.type === 'time') return duration(row.r);
  if (exercise.type === 'kg') return number(row.w, en) + ' kg × ' + row.r;
  return row.r + (en ? ' reps' : ' toist.');
}

// Store a point per workout, not per appearance in a superset or circuit.
function byExercise(history, exercises) {
  const catalog = new Map(exercises.map(item => [idOf(item), item]));
  const series = new Map();
  for (const session of history) {
    for (const item of session.items) {
      const sets = work(item);
      if (!sets.length) continue;
      const key = idOf(item);
      if (!series.has(key)) {
        const { id, name, g, type, eq } = catalog.get(key) || item;
        series.set(key, { id, name, g, type, eq, logs: [] });
      }
      const movement = series.get(key);
      const logs = movement.logs;
      if (logs[logs.length - 1]?.session !== session) logs.push({ session, rows: [] });
      logs[logs.length - 1].rows.push(...sets);
      movement.latest = session.date;
    }
  }
  return [...series.values()].sort((a, b) => b.latest - a.latest);
}

// Only report a change in reps or load when the other variable stays comparable.
function comparison(movement, latest, prior, en) {
  if (!prior) return en ? 'First entry for this exercise.' : 'Liikkeen ensimmäinen kirjaus.';
  const kg = movement.type === 'kg';
  const timed = movement.type === 'time';
  const change = sum(latest) - sum(prior);
  const sameLength = latest.length === prior.length;
  const sameWeights = !kg || latest.every((s, i) => s.w === prior[i]?.w);
  if (sameLength && sameWeights) {
    if (!change) {
      if (timed) return en ? 'Same total time.' : 'Sama kokonaisaika.';
      return en ? 'Same total reps.' : 'Yhteensä yhtä monta toistoa kuin viimeksi.';
    }
    const units = timed ? ' s' : en ? (Math.abs(change) === 1 ? ' rep' : ' reps')
      : (Math.abs(change) === 1 ? ' toisto' : ' toistoa');
    return delta(change, en) + units + (kg ? (en ? ' at the same loads' : ' samoilla painoilla') : '');
  }
  if (kg && sameLength && latest.every((s, i) => s.r === prior[i].r)) {
    const diff = latest[0].w - prior[0].w;
    if (latest.every((s, i) => Math.abs(s.w - prior[i].w - diff) < .001)) {
      return delta(diff, en) + (en ? ' kg per set at the same reps' : ' kg sarjaa kohti samoilla toistoilla');
    }
  }
  if (kg) {
    const index = latest.findIndex((s, i) => s.r === prior[i]?.r && s.w !== prior[i].w);
    if (index >= 0) {
      return (en ? 'Set ' + (index + 1) : (index + 1) + '. sarja') + ' · ' +
        delta(latest[index].w - prior[index].w, en) + (en ? ' kg at the same reps' : ' kg samoilla toistoilla');
    }
  }
  return en ? 'Results differ. Compare the sets above.' : 'Tulokset poikkeavat toisistaan. Vertaa sarjoja yllä.';
}

function weeklySummary(history, week, catalog, today = new Date()) {
  // Local calendar boundaries keep Sunday and Monday correct across daylight saving changes.
  const day = today.getDate() - ((today.getDay() + 6) % 7) + week * 7;
  const start = new Date(today.getFullYear(), today.getMonth(), day).getTime();
  const end = new Date(today.getFullYear(), today.getMonth(), day + 7).getTime();
  const totals = new Map();
  let sessions = 0, sets = 0, seconds = 0;
  for (const session of history) {
    if (session.date < start || session.date >= end) continue;
    let completed = false;
    for (const item of session.items) {
      const rows = work(item);
      if (!rows.length) continue;
      completed = true;
      const group = item.g || catalog.get(idOf(item))?.g;
      if (group === 'cardio') {
        seconds += sum(rows);
      } else {
        totals.set(group, (totals.get(group) || 0) + rows.length);
        sets += rows.length;
      }
    }
    if (completed) sessions++;
  }
  return { start, end, sessions, sets, seconds, groups: [...totals].sort((a, b) => b[1] - a[1]) };
}

function Action({ label, press, styles, active, disabled, hint }) {
  return (
    <Pressable onPress={press} accessibilityRole="button" disabled={disabled}
      accessibilityLabel={hint || label} accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => [styles.action, active && styles.actionOn, (disabled || pressed) && styles.dim]}>
      <Text style={[styles.actionText, active && styles.onText]}>{label}</Text>
    </Pressable>
  );
}

function Trend({ movement, styles: s, en, accent }) {
  const [range, setRange] = useState(8);
  const [reps, setReps] = useState(false);
  const timed = movement.type === 'time';
  const weighted = movement.type === 'kg';
  const logs = movement.logs.slice(-range);
  if (logs.length < 2) return null;
  const values = logs.map(log => weighted && !reps ? Math.max(...log.rows.map(r => r.w)) : sum(log.rows));
  const low = Math.min(...values), high = Math.max(...values);
  const last = values[values.length - 1];
  const format = v => timed ? duration(v) : number(v, en) + (weighted && !reps ? ' kg' : '');
  const points = values.map((value, i) => ({
    x: 7 + (i * 286 / (logs.length - 1)),
    y: high === low ? 51 : 93 - (value - low) * 84 / (high - low),
  }));
  const description = logs.map(({ session }, i) => dayLabel(session.date) + ' ' + format(values[i])).join(', ');
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.title, s.grow]}>{en ? 'Trend' : 'Kehityskäyrä'}</Text>
        {[4, 8, 16].map(n => (
          <Action key={n} label={String(n)} hint={en ? 'Last ' + n + ' workouts' : n + ' viimeistä treeniä'}
            styles={s} active={n === range} press={() => setRange(n)} />
        ))}
      </View>
      {weighted ? (
        <View style={s.wrap}>
          <Action label={en ? 'Max load' : 'Suurin paino'} active={!reps} styles={s} press={() => setReps(false)} />
          <Action label={en ? 'Total reps' : 'Toistot yhteensä'} active={reps} styles={s} press={() => setReps(true)} />
        </View>
      ) : (
        <Text style={s.label}>{timed ? (en ? 'Total time' : 'Kokonaisaika') : (en ? 'Total reps' : 'Toistot yhteensä')}</Text>
      )}
      <View style={s.row}>
        <Text style={[s.big, s.grow]}>{format(last)}</Text>
        <Text style={s.muted}>{en ? 'Workouts shown ' : 'Treenejä mukana '}{logs.length}</Text>
      </View>
      <View style={s.row} accessible accessibilityRole="image" accessibilityLabel={description}>
        <View style={s.axis}>
          <Text style={s.small}>{format(high)}</Text>
          <Text style={s.small}>{format(low)}</Text>
        </View>
        <View style={s.grow}>
          <Svg width="100%" height={102} viewBox="0 0 300 102" preserveAspectRatio="none">
            <Path d="M7 9H293M7 51H293M7 93H293" stroke={accent} strokeOpacity={0.2} strokeDasharray="4 4" />
            <Path d={'M7 100 ' + points.map(p => 'L' + p.x + ' ' + p.y).join(' ') + ' L293 100Z'}
              fill={accent} fillOpacity={0.10} />
            <Polyline points={points.map(p => p.x + ',' + p.y).join(' ')}
              fill="none" stroke={accent} strokeWidth={3} strokeLinejoin="round" />
            {points.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={i === points.length - 1 ? 5 : 3.5} fill={accent} />)}
          </Svg>
        </View>
      </View>
      <View style={s.between}>
        <Text style={s.muted}>{dayLabel(logs[0].session.date, true)}</Text>
        <Text style={s.muted}>{dayLabel(logs[logs.length - 1].session.date, true)}</Text>
      </View>
    </View>
  );
}

function Compare({ movement, styles: s, en }) {
  const logs = movement.logs;
  const latest = logs[logs.length - 1];
  const prior = logs[logs.length - 2];
  const timed = movement.type === 'time';
  const qty = rows => timed ? duration(sum(rows)) : String(sum(rows));
  return (
    <View style={s.card}>
      <Text style={s.title}>{en ? 'Latest workout' : 'Viimeisin treeni'}</Text>
      <Text style={s.muted}>{latest.session.name} · {dayLabel(latest.session.date, true)}</Text>
      {prior && <Text style={s.muted}>{en ? 'Previous' : 'Edellinen'} · {prior.session.name} · {dayLabel(prior.session.date, true)}</Text>}
      <View style={s.row}>
        <Text style={[s.small, s.index]}>{en ? 'Set' : 'Sarja'}</Text>
        <Text style={[s.small, s.cell]}>{en ? 'Previous' : 'Edellinen'}</Text>
        <Text style={[s.small, s.cell]}>{en ? 'Latest' : 'Viimeisin'}</Text>
      </View>
      {Array.from({ length: Math.max(latest.rows.length, prior?.rows.length || 0) }, (_, i) => (
        <View key={i} style={[s.line, s.row]}>
          <Text style={[s.muted, s.index]}>{i + 1}</Text>
          <Text style={[s.muted, s.cell]}>{setLabel(prior?.rows[i], movement, en)}</Text>
          <Text style={[s.label, s.cell]}>{setLabel(latest.rows[i], movement, en)}</Text>
        </View>
      ))}
      <View style={[s.line, s.row]}>
        <Text style={[s.small, s.index]}>{timed ? (en ? 'Time' : 'Aika') : (en ? 'Reps' : 'Toist.')}</Text>
        <Text style={[s.muted, s.cell]}>{prior ? qty(prior.rows) : '—'}</Text>
        <Text style={[s.label, s.cell]}>{qty(latest.rows)}</Text>
      </View>
      <Text style={s.callout}>{comparison(movement, latest.rows, prior?.rows, en)}</Text>
      {timed && <Text style={s.muted}>{en ? 'Duration in minutes and seconds' : 'Kesto minuutteina ja sekunteina'}</Text>}
      {movement.eq === 'Käsipainot' && <Text style={s.muted}>{en ? 'Weight per dumbbell' : 'Paino yhtä käsipainoa kohti'}</Text>}
    </View>
  );
}

function Weekly({ history, catalog, styles: s, en }) {
  const [week, setWeek] = useState(0);
  const data = weeklySummary(history, week, catalog);
  const max = data.groups[0]?.[1] || 1;
  return (
    <View style={s.card}>
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={s.title}>{week ? (en ? 'Weekly total' : 'Viikon yhteenveto') : (en ? 'This week' : 'Tämä viikko')}</Text>
          <Text style={s.muted}>{dayLabel(data.start)} – {dayLabel(data.end - 1, true)}</Text>
        </View>
        <Action styles={s} label="‹" hint={en ? 'Previous week' : 'Edellinen viikko'} press={() => setWeek(week - 1)} />
        <Action styles={s} label="›" hint={en ? 'Next week' : 'Seuraava viikko'} disabled={week === 0} press={() => setWeek(week + 1)} />
      </View>
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={s.big}>{data.sessions}</Text>
          <Text style={s.muted}>{en ? 'Workouts' : 'Treenit'}</Text>
        </View>
        <View style={s.grow}>
          <Text style={s.big}>{data.sets}</Text>
          <Text style={s.muted}>{en ? 'Working sets' : 'Työsarjat'}</Text>
        </View>
        {data.seconds > 0 && <View style={s.grow}>
          <Text style={s.big}>{duration(data.seconds)}</Text>
          <Text style={s.muted}>{en ? 'Cardio' : 'Aerobinen'}</Text>
        </View>}
      </View>
      {data.groups.map(([g, n]) => (
        <View style={s.barRow} key={g || 'other'}>
          <View style={s.between}>
            <Text style={s.label}>{(en ? englishGroups : groups)[g] || (en ? 'Other' : 'Muut')}</Text>
            <Text style={s.label}>{n}</Text>
          </View>
          <View style={s.track}><View style={[s.bar, { width: (100 * n / max) + '%' }]} /></View>
        </View>
      ))}
      <Text style={s.muted}>{en ? 'Each working set counts once for its main muscle group.' :
        'Jokainen työsarja lasketaan kerran liikkeen päälihasryhmään.'}</Text>
    </View>
  );
}

function Sessions({ history, catalog, styles: s, en }) {
  const [expanded, setExpanded] = useState(null);
  const [limit, setLimit] = useState(5);
  return (
    <View style={s.card}>
      <Text style={s.title}>{en ? 'Workout history' : 'Treenihistoria'}</Text>
      {history.slice(-limit).reverse().map((session, index) => {
        const key = String(session.date) + '-' + (history.length - 1 - index);
        const open = expanded === key;
        return (
          <View key={key} style={s.line}>
            <Pressable onPress={() => setExpanded(open ? null : key)} accessibilityRole="button"
              accessibilityState={{ expanded: open }} style={s.menu}>
              <View style={s.grow}>
                <Text style={s.label}>{session.name}</Text>
                <Text style={s.muted}>{dayLabel(session.date, true)}{session.duration > 0 ? ' · ' + duration(session.duration) : ''}</Text>
              </View>
              <Text style={s.actionText}>{open ? '−' : '+'}</Text>
            </Pressable>
            {open && <View style={s.list}>
              {!!session.planName && <Text style={s.small}>{session.planName}</Text>}
              {session.items.map((item, i) => {
                const exercise = catalog.get(idOf(item)) || item;
                const rows = work(item);
                if (!rows.length && !item.note) return null;
                return (
                  <View key={i} style={s.barRow}>
                    <Text style={s.label}>{item.name || exercise.name}</Text>
                    {rows.length > 0 && <Text style={s.body}>{rows.map(row => setLabel(row, exercise, en)).join('  ·  ')}</Text>}
                    {!!item.note && <Text style={s.callout}>{item.note}</Text>}
                  </View>
                );
              })}
            </View>}
          </View>
        );
      })}
      {history.length > limit && <Action styles={s} press={() => setLimit(limit + 10)}
        label={en ? 'Show older workouts' : 'Näytä vanhemmat treenit'} />}
    </View>
  );
}

export function Progress({ history = [], exercises = [], language = 'fi', initialId }) {
  const en = language === 'en';
  const theme = useTheme();
  const accent = theme.dark ? '#C3B6FF' : '#6950D5';
  const s = useMemo(() => makeStyles(theme.colors, theme.dark, accent), [theme, accent]);
  const [id, setId] = useState(initialId);
  const [choosing, setChoosing] = useState(false);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(8);
  useEffect(() => { setId(initialId); setChoosing(false); }, [initialId]);

  const catalog = useMemo(() => new Map(exercises.map(x => [idOf(x), x])), [exercises]);
  const entries = useMemo(() => history.filter(session => session.items.some(item =>
    item.sets.some(set => set.done && !set.warm))), [history]);
  const series = useMemo(() => byExercise(entries, exercises), [entries, exercises]);
  if (!series.length) {
    return (
      <View style={s.card}>
        <Text style={s.title}>{en ? 'Your training progress' : 'Oma kehitys'}</Text>
        <Text style={s.body}>{en ? 'Complete a set and save the workout. Your results will appear here.' :
          'Kuittaa työsarja ja tallenna treeni. Näet sen jälkeen tuloksesi täällä.'}</Text>
        <Text style={s.muted}>{en ? 'Repeat an exercise to compare it with your previous workout.' :
          'Kun teet saman liikkeen toisen kerran, voit verrata sarjoja rinnakkain.'}</Text>
      </View>
    );
  }
  const movement = series.find(x => idOf(x) === String(id));
  const missing = id != null && !movement && catalog.has(String(id));
  const selected = movement || (missing ? catalog.get(String(id)) : series[0]);
  const matches = series.filter(x => x.name.toLowerCase().includes(search.toLowerCase().trim()));
  return (
    <View style={s.list}>
      <View style={s.card}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: choosing }}
          onPress={() => { setChoosing(!choosing); setSearch(''); setLimit(8); }} style={s.menu}>
          <View style={s.grow}>
            <Text style={s.small}>{en ? 'Exercise' : 'Liike'}</Text>
            <Text style={s.title}>{selected.name}</Text>
          </View>
          <Text style={s.actionText}>{choosing ? (en ? 'Close' : 'Sulje') : (en ? 'Change' : 'Vaihda')}</Text>
        </Pressable>
        {choosing && <View style={s.list}>
          <TextInput value={search} onChangeText={value => { setSearch(value); setLimit(8); }}
            autoCorrect={false} style={s.search} placeholderTextColor={theme.colors.placeholder}
            accessibilityLabel={en ? 'Search exercise history' : 'Hae harjoitushistoriasta'}
            placeholder={en ? 'Search exercise history' : 'Hae harjoitushistoriasta'} />
          {!matches.length && <Text style={s.muted}>{en ? 'No entries found.' : 'Ei kirjattuja liikkeitä tällä nimellä.'}</Text>}
          {matches.slice(0, limit).map(entry => (
            <Pressable key={idOf(entry)} style={[s.menu, s.line]} accessibilityRole="button"
              onPress={() => { setId(entry.id); setChoosing(false); }}>
              <Text style={[s.label, s.grow]}>{entry.name}</Text>
              <Text style={s.muted}>{dayLabel(entry.latest)}</Text>
            </Pressable>
          ))}
          {matches.length > limit && <Action styles={s} press={() => setLimit(limit + 10)}
            label={en ? 'Show more' : 'Näytä lisää'} />}
        </View>}
      </View>
      {missing ? <Text style={s.callout}>{en ? 'No entries for this exercise yet.' : 'Tästä liikkeestä ei ole vielä kirjauksia.'}</Text> :
        <>
          <Compare movement={selected} styles={s} en={en} />
          <Trend key={idOf(selected)} movement={selected} styles={s} en={en} accent={accent} />
        </>}
      <Weekly history={entries} catalog={catalog} styles={s} en={en} />
      <Sessions history={entries} catalog={catalog} styles={s} en={en} />
    </View>
  );
}

function makeStyles(c, dark, accent) {
  const soft = dark ? '#332B54' : '#EDE9FF';
  return StyleSheet.create({
    list: { gap: 14 },
    card: { padding: 16, backgroundColor: c.surface, borderRadius: 22, gap: 12, borderWidth: 1, borderColor: c.divider },
    grow: { flex: 1, minWidth: 0 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
    wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    title: { color: c.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
    big: { color: accent, fontSize: 24, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
    label: { color: c.text, fontSize: 15, fontWeight: '700', lineHeight: 21, fontVariant: ['tabular-nums'] },
    body: { color: c.text, fontSize: 16, lineHeight: 23 },
    small: { color: c.mutedText, fontSize: 13, lineHeight: 19, fontWeight: '600' },
    muted: { color: c.mutedText, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
    line: { paddingTop: 10, borderTopColor: c.divider, borderTopWidth: StyleSheet.hairlineWidth },
    index: { width: 44 },
    cell: { flex: 1, textAlign: 'right' },
    callout: { color: dark ? '#E1DAFF' : '#453097', padding: 12, borderRadius: 12, backgroundColor: soft,
      fontSize: 15, fontWeight: '600', lineHeight: 22 },
    menu: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    action: { minHeight: 48, minWidth: 48, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14,
      alignItems: 'center', justifyContent: 'center', backgroundColor: soft },
    actionText: { color: dark ? '#E1DAFF' : '#5137B8', fontWeight: '700', fontSize: 15 },
    actionOn: { backgroundColor: '#6950D5' },
    onText: { color: '#FFFFFF' },
    dim: { opacity: 0.45 },
    barRow: { gap: 6 },
    axis: { height: 102, justifyContent: 'space-between' },
    track: { height: 7, borderRadius: 6, backgroundColor: soft, overflow: 'hidden' },
    bar: { height: 7, borderRadius: 6, backgroundColor: accent },
    search: { backgroundColor: c.field, borderWidth: 1, borderRadius: 12, padding: 12, borderColor: c.border,
      color: c.text, fontSize: 16, minHeight: 48 },
  });
}
