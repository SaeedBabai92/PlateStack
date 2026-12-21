import React, { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { useTheme } from '../ThemeProvider';
import anatomy from './body.json';
import illustrations from './illustrations.json';
import licenses from './licenses.json';
import {
  equipmentName, exerciseName, groupName, groups, instructionsFor, library, region,
} from './movements';

// Each path starts with an absolute move. Combining by group keeps the map lightweight.
const bodies = anatomy.map(({ outline, parts }, side) => {
  const muscles = {};
  for (const [part, paths] of Object.entries(parts)) {
    const group = region[part] || 'other';
    muscles[group] = (muscles[group] || '') + paths.join(' ');
  }
  return { outline, muscles, viewBox: side ? '724 0 724 1448' : '0 0 724 1448' };
});
const backGroups = new Set(['tr', 'ba', 'gl', 'ha', 'ca']);
const pictureId = e => Number(e.art || e.id);
const normalize = s => s.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function palette(dark) {
  return dark ? { accent: '#C6B9FF', tint: '#362F52' }
    : { accent: '#593DBF', tint: '#EDE9FF' };
}

function Body({ back, group, onSelect, height }) {
  const { dark } = useTheme();
  const body = bodies[back ? 1 : 0];
  const { muscles, outline, viewBox } = body;
  const accent = dark ? '#C3B4FF' : '#6950D5';
  const base = dark ? '#413E52' : '#DDDEEB';
  return (
    <Svg width={height / 2} height={height} viewBox={viewBox}>
      <Path d={outline} fill={onSelect ? (dark ? '#29263B' : '#F6F5FB') : base}
        stroke={dark ? '#8A859F' : '#ACADC1'} strokeWidth={4} />
      {onSelect ? Object.entries(muscles).map(([code, d]) => (
        <Path key={code} d={d} fill={code === group ? accent : base}
          onPress={code === 'other' ? undefined : () => onSelect(code)} />
      )) : muscles[group] ? <Path d={muscles[group]} fill={accent} /> : null}
    </Svg>
  );
}

export const ExerciseThumb = memo(function ExerciseThumb({ exercise, size = 56 }) {
  const pair = illustrations[pictureId(exercise)];
  const { dark } = useTheme();
  const { tint, accent } = palette(dark);
  return (
    <View accessible={false} pointerEvents="none"
      style={[styles.thumb, { width: size, height: size, backgroundColor: pair ? '#FFFFFF' : tint }]}>
      {pair ? (
        <SvgXml xml={pair[1]} width={size - 6} height={size - 6} />
      ) : exercise.g === 'cardio' ? (
        <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32">
          <Path d="M2 16H8L12 4L18 28L22 12L25 16H30" fill="none"
            stroke={accent} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : (
        <Body back={backGroups.has(exercise.g)} group={exercise.g} height={size - 2} />
      )}
    </View>
  );
});

function Filter({ label, selected, onPress }) {
  const { dark, colors } = useTheme();
  const { accent, tint } = palette(dark);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}
      style={({ pressed }) => [styles.filter, {
        borderColor: selected ? accent : colors.divider,
        backgroundColor: selected ? tint : colors.surface,
        opacity: pressed ? 0.6 : 1,
      }]}>
      <Text style={[styles.caption, { color: selected ? accent : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function Action({ label, onPress, expanded }) {
  const { dark } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      accessibilityState={expanded == null ? undefined : { expanded }}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Text style={[styles.actionText, { color: palette(dark).accent }]}>{label}</Text>
    </Pressable>
  );
}

function ExerciseRow({ exercise, language, onDetail, onChoose }) {
  const { colors, dark } = useTheme();
  const name = exerciseName(exercise, language);
  const info = [groupName(exercise.g, language), equipmentName(exercise.eq, language)]
    .filter(Boolean).join(' · ');
  const { tint, accent } = palette(dark);
  return (
    <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider }]}>
      <Pressable onPress={() => onDetail(exercise)} accessibilityRole="button"
        accessibilityLabel={(language === 'en' ? 'Details, ' : 'Tiedot, ') + name + ', ' + info}
        style={({ pressed }) => [styles.mainRow, pressed && styles.pressed]}>
        <ExerciseThumb exercise={exercise} size={52} />
        <View style={styles.flex}>
          <Text style={[styles.label, { color: colors.text }]}>{name}</Text>
          <Text style={[styles.description, { color: colors.mutedText }]}>{info}</Text>
        </View>
        {!onChoose && <Text style={[styles.chevron, { color: accent }]}>›</Text>}
      </Pressable>
      {onChoose && (
        <Pressable onPress={() => onChoose(exercise)} accessibilityRole="button"
          accessibilityLabel={(language === 'en' ? 'Select ' : 'Valitse ') + name}
          style={({ pressed }) => [styles.choose, { backgroundColor: tint }, pressed && styles.pressed]}>
          <Text style={[styles.plus, { color: accent }]}>+</Text>
        </Pressable>
      )}
    </View>
  );
}

const PAGE = 12;

export function ExerciseBank({ exercises = library, onChoose, onDetail, onCustom, initialGroup, language = 'fi' }) {
  const { dark, colors } = useTheme();
  const en = language === 'en';
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState(groups[initialGroup] ? initialGroup : '');
  const [equipment, setEquipment] = useState('');
  const [open, setOpen] = useState(!initialGroup);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const { tint, accent } = palette(dark);
  const visibleEquipment = useMemo(() => [...new Set(exercises.map(x => x.eq).filter(Boolean))], [exercises]);
  const index = useMemo(() => exercises.map(item => ({
    item,
    text: normalize([item.name, item.alias, exerciseName(item, 'en'), item.eq, equipmentName(item.eq, 'en'),
      groups[item.g], groupName(item.g, 'en')].join(' ')),
  })), [exercises]);

  const words = normalize(query).split(' ');
  const matches = index.filter(({ item, text }) =>
    (!group || item.g === group) && (!equipment || item.eq === equipment)
    && words.every(word => text.includes(word)));

  function selectGroup(code) {
    setGroup(code && code !== group ? code : '');
    setLimit(PAGE);
  }
  function reset() {
    setGroup('');
    setEquipment('');
    setQuery('');
    setLimit(PAGE);
  }

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <TextInput value={query} onChangeText={value => { setQuery(value); setLimit(PAGE); }}
          placeholder={en ? 'Find an exercise' : 'Hae liikettä'}
          accessibilityLabel={en ? 'Find an exercise' : 'Hae liikettä'}
          placeholderTextColor={colors.placeholder}
          style={[styles.search, { color: colors.text, borderColor: colors.divider, backgroundColor: colors.field }]}
          onFocus={() => { setOpen(false); setEquipmentOpen(false); }}
          autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
        {onCustom && <Action label={en ? '+ Custom' : '+ Oma liike'} onPress={() => onCustom()} />}
      </View>
      <View style={styles.filters}>
        <Filter label={group ? groupName(group, language) : en ? 'Muscle map' : 'Lihaskartta'}
          selected={!!group || open} onPress={() => { setOpen(!open); setEquipmentOpen(false); }} />
        <Filter label={equipment ? equipmentName(equipment, language) : en ? 'Equipment' : 'Väline'}
          selected={!!equipment || equipmentOpen}
          onPress={() => { setEquipmentOpen(!equipmentOpen); setOpen(false); }} />
        {!!(query || group || equipment) && <Action label={en ? 'Clear' : 'Tyhjennä'} onPress={reset} />}
      </View>
      {open && (
        <View style={[styles.map, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
          <Text style={[styles.description, { color: colors.mutedText }]}>
            {en ? 'Tap a muscle or select a group below.' : 'Napauta lihasta tai valitse ryhmä alta.'}
          </Text>
          <View style={styles.mapRow}>
            <Body back={false} group={group} onSelect={selectGroup} height={205} />
            <Body back group={group} onSelect={selectGroup} height={205} />
          </View>
          <View style={styles.filters}>
            {Object.keys(groups).map(code => (
              <Filter key={code} label={groupName(code, language)} selected={group === code}
                onPress={() => { selectGroup(code); setOpen(false); }} />
            ))}
          </View>
        </View>
      )}
      {equipmentOpen && (
        <View style={styles.filters}>
          {visibleEquipment.map(eq => (
            <Filter key={eq} label={equipmentName(eq, language)} selected={equipment === eq}
              onPress={() => { setEquipment(eq === equipment ? '' : eq); setLimit(PAGE); setEquipmentOpen(false); }} />
          ))}
        </View>
      )}
      <View style={styles.row}>
        <Text style={[styles.count, { color: colors.text }]}>
          {group ? groupName(group, language) : en ? 'Exercises' : 'Liikkeet'} · {matches.length}
        </Text>
        {open && <Action onPress={() => setOpen(false)} label={en ? 'Hide map' : 'Piilota kartta'} />}
      </View>
      {onChoose && <Text style={[styles.description, { color: colors.mutedText }]}>
        {en ? 'Tap the name for details or + to select.' : 'Avaa ohje nimestä tai valitse liike pluspainikkeella.'}
      </Text>}
      {matches.length === 0 && (
        <View style={[styles.empty, { backgroundColor: tint }]}>
          <Text style={[styles.label, { color: accent }]}>
            {en ? 'No matches. Try another filter.' : 'Ei osumia. Kokeile toista rajausta.'}
          </Text>
          <Action onPress={reset} label={en ? 'Show all' : 'Näytä kaikki'} />
        </View>
      )}
      <View>
        {matches.slice(0, limit).map(({ item }) => (
          <ExerciseRow key={item.id} exercise={item} language={language} onDetail={onDetail} onChoose={onChoose} />
        ))}
      </View>
      {matches.length > limit && (
        <Action onPress={() => setLimit(n => n + PAGE)}
          label={(en ? 'Show more' : 'Näytä lisää') + ' (' + (matches.length - limit) + ')'} />
      )}
      <Attribution language={language} />
    </View>
  );
}

function Attribution({ language, id }) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const en = language === 'en';
  const art = id ? ' · ' + String(id).padStart(4, '0') : '';
  return (
    <View style={[styles.sources, { borderColor: colors.divider }]}>
      <Action onPress={() => setVisible(x => !x)} expanded={visible}
        label={en ? 'Art credits and licences' : 'Kuvalähteet ja lisenssit'} />
      {visible && <Text selectable style={[styles.legal, { color: colors.mutedText }]}>
        {'Everkinetic · Greg Priday, Frank Paczynski' + art + '\n' +
         'https://github.com/everkinetic/data/tree/main/dist/svg\n' +
         'CC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/\n\n' +
         'ELABBASSI Hicham · react-native-body-highlighter\n' +
         'https://github.com/HichamELBSI/react-native-body-highlighter\n' +
         (en ? 'Muscle map colours adjusted.' : 'Lihaskartan värejä on muutettu.') +
         '\n\n' + licenses.anatomy + '\n\n' + licenses.exercises}
      </Text>}
    </View>
  );
}

export function ExerciseGuide({ exercise, language = 'fi' }) {
  const { colors, dark } = useTheme();
  const { accent, tint } = palette(dark);
  const [expanded, setExpanded] = useState(null);
  const en = language === 'en';
  const id = pictureId(exercise);
  const pair = illustrations[id];
  const instructions = instructionsFor(exercise, language);
  const eq = equipmentName(exercise.eq, language);
  const ownTip = exercise.art && exercise.one && exercise.one !== instructions[0] ? exercise.one : '';
  return (
    <View style={styles.root}>
      <Text style={[styles.description, { color: colors.mutedText }]}>
        {[groupName(exercise.g, language), eq].filter(Boolean).join(' · ')}
      </Text>
      {pair ? (
        <>
          <View style={styles.row}>
            {pair.map((xml, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityState={{ expanded: expanded === i }}
                accessibilityLabel={(en ? 'Enlarge step ' : 'Suurenna vaihe ') + (i + 1)}
                onPress={() => setExpanded(expanded === i ? null : i)}
                style={[styles.frame, { borderColor: expanded === i ? accent : colors.divider }]}>
                <SvgXml xml={xml} width="100%" height={145} />
                <Text style={styles.numeral}>{i + 1}</Text>
              </Pressable>
            ))}
          </View>
          {expanded !== null && (
            <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Close enlarged image' : 'Pienennä kuva'}
              onPress={() => setExpanded(null)} style={[styles.frame, styles.enlarged]}>
              <SvgXml xml={pair[expanded]} width="100%" height={270} />
            </Pressable>
          )}
          <Text style={[styles.description, { color: colors.mutedText }]}>
            {en ? 'Tap an image to enlarge.' : 'Suurenna kuvaa napauttamalla.'} · Everkinetic CC BY-SA 4.0
          </Text>
        </>
      ) : (
        <View style={[styles.row, styles.empty, { backgroundColor: tint }]}>
          <ExerciseThumb exercise={exercise} size={76} />
          <Text style={[styles.flex, styles.description, { color: colors.text }]}>
            {en ? 'No illustrations for this exercise.' : 'Tästä liikkeestä ei vielä ole vaihekuvia.'}
          </Text>
        </View>
      )}
      {instructions.map((line, i) => line ? (
        <View key={i} style={styles.instruction}>
          {pair && <Text style={[styles.label, { color: accent }]}>{i + 1}</Text>}
          <Text style={[styles.flex, styles.copy, { color: colors.text }]}>{line}</Text>
        </View>
      ) : null)}
      {!!ownTip && <Text style={[styles.copy, { color: colors.text }]}>{ownTip}</Text>}
      <Attribution language={language} id={pair ? id : null} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, alignSelf: 'stretch' },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  mainRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, overflow: 'hidden' },
  search: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 14, minHeight: 50, fontSize: 16, paddingHorizontal: 13 },
  action: { minHeight: 44, paddingHorizontal: 4, justifyContent: 'center', alignItems: 'center' },
  actionText: { fontWeight: '700', fontSize: 15 },
  pressed: { opacity: 0.6 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  filter: { minHeight: 43, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 13, borderWidth: 1, justifyContent: 'center' },
  caption: { fontSize: 14, fontWeight: '600' },
  map: { padding: 14, borderRadius: 20, borderWidth: 1, gap: 10 },
  mapRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  count: { flexShrink: 1, fontSize: 19, fontWeight: '700', letterSpacing: -0.5 },
  label: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  description: { fontSize: 14, lineHeight: 20 },
  choose: { width: 48, minHeight: 48, marginVertical: 5, justifyContent: 'center', alignItems: 'center', borderRadius: 14 },
  plus: { fontSize: 27, lineHeight: 32, fontWeight: '500' },
  chevron: { fontSize: 27, fontWeight: '500' },
  empty: { padding: 16, borderRadius: 15 },
  sources: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4 },
  legal: { fontSize: 13, lineHeight: 19 },
  frame: { flex: 1, minWidth: 0, padding: 8, backgroundColor: '#FFF', borderRadius: 15, borderWidth: 1.5 },
  enlarged: { flex: 0, borderWidth: 0 },
  numeral: { fontWeight: '700', color: '#593DBF', textAlign: 'center', fontSize: 16, paddingTop: 5 },
  instruction: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  copy: { fontSize: 16, lineHeight: 23 },
});
