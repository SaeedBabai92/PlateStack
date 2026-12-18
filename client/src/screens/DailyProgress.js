// Show the day's totals against the user's goals.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { remainingAmount } from '../diary';
import { colors, layout } from '../theme';

const macroColors = { protein: '#C4B6FF', carbs: '#FFBD75', fat: '#67DDC5' };
const lime = '#CAF78B';
const track = '#FFFFFF22';
const circumference = 2 * Math.PI * 94;

function fraction(value, goal) {
  return goal > 0 ? Math.min(value / goal, 1) : 0;
}

function CalorieRing({ eaten, goal, size, t, format }) {
  const ratio = fraction(eaten, goal);
  const remaining = remainingAmount(goal, eaten);
  const accent = remaining < 0 ? '#FFC391' : lime;
  const amount = Math.abs(remaining);
  const label = remaining < 0 ? t.kcalOver : t.kcalLeft;

  return (
    <View style={[styles.ring, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 220 220" aria-hidden>
        <Circle cx="110" cy="110" r="94" fill="none" stroke={track} strokeWidth="16" />
        {ratio > 0 && (
          <Circle cx="110" cy="110" r="94" fill="none" stroke={accent} strokeWidth="16"
            strokeLinecap="round" transform="rotate(-90 110 110)"
            strokeDasharray={[ratio * circumference, circumference]} />
        )}
        {ratio > 0 && (
          <Circle cx={110 + 94 * Math.sin(2 * Math.PI * ratio)}
            cy={110 - 94 * Math.cos(2 * Math.PI * ratio)} r="4" fill={colors.primary} />
        )}
      </Svg>
      <View style={styles.center}>
        <Svg width={size * 0.14} height={size * 0.14} viewBox="0 0 24 24" aria-hidden>
          <Path fill={accent} d="M12 22c5 0 8-3.5 8-8 0-3.2-1.6-5.8-3.9-7.5 0 2-.8 3.1-1.8 3.7C14.3 7 12.6 4 9.7 2c.4 4.8-5.7 7.1-5.7 12 0 4.6 3.1 8 8 8Z" />
          <Path fill={colors.primary} d="M15.5 18c0-1.8-1.2-3.5-3.3-5.4 0 2.3-3.7 3.8-3.7 5.9 0 4.2 7 4.4 7-.5Z" />
        </Svg>
        <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.1}
          style={[styles.count, { fontSize: size * (format(amount).length > 5 ? 0.16 : 0.23) }, remaining < 0 && styles.over]}>
          {format(amount)}
        </Text>
        <Text style={[styles.muted, { fontSize: size < 150 ? 12 : 14 }]} maxFontSizeMultiplier={1.15}>{label}</Text>
      </View>
    </View>
  );
}

export default function DailyProgress({ total, goals, t, language, onEditGoals }) {
  const [showLeft, setShowLeft] = useState(false);
  const [width, setWidth] = useState(400);
  const { fontScale } = useWindowDimensions();
  const stacked = width < 360 * fontScale;
  const compact = fontScale <= 1.12 && width < 414;
  const size = stacked ? 152 : Math.min(194, Math.round(width * 0.41));
  const unit = ' kcal';
  const format = (value) => value.toLocaleString(language, { maximumFractionDigits: 1 });
  const calories = value => Math.round(value).toLocaleString(language);
  const remaining = Math.round(goals.kcal) - Math.round(total.kcal);

  // Keep the first meal visible on phones. Larger text still gets the full layout.
  if (compact) {
    return (
      <View style={[styles.card, styles.compactCard]} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.row}>
          <View style={styles.fill}>
            <Text style={[styles.hero, remaining < 0 && styles.over]}>
              {calories(Math.abs(remaining))} <Text style={styles.label}>{remaining < 0 ? t.kcalOver : t.kcalLeft}</Text>
            </Text>
            <Text style={styles.energyLine}>{t.eaten} {calories(total.kcal)} / {calories(goals.kcal)} kcal</Text>
          </View>
          <Pressable onPress={onEditGoals} accessibilityRole="button" accessibilityLabel={t.editGoals} style={styles.edit}>
            <Text style={styles.label}>{t.goals}</Text>
          </Pressable>
        </View>
        <View style={styles.track}>
          <View style={[styles.bar, { width: fraction(total.kcal, goals.kcal) * 100 + '%',
            backgroundColor: remaining < 0 ? '#FFC391' : lime }]} />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{t.macros}</Text>
          <View style={styles.toggle}>
            {[false, true].map(left => (
              <Pressable key={String(left)} accessibilityRole="button" accessibilityState={{ selected: left === showLeft }}
                onPress={() => setShowLeft(left)} style={[styles.option, left === showLeft && styles.active]}>
                <Text style={left === showLeft ? styles.label : styles.muted}>{left ? t.left : t.eaten}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        {Object.keys(macroColors).map(key => {
          const left = remainingAmount(goals[key], total[key]);
          return (
            <View key={key} style={styles.labels}>
              <View style={styles.macroLabel}>
                <View style={[styles.dot, { backgroundColor: macroColors[key] }]} />
                <Text style={styles.label}>{t[key]}</Text>
              </View>
              <Text style={[styles.label, left < 0 && styles.over]}>
                {showLeft ? format(Math.abs(left)) + ' g' + (left < 0 ? ' ' + t.over : '')
                  : format(total[key]) + ' / ' + format(goals[key]) + ' g'}
              </Text>
            </View>
          );
        })}
      </View>
    );
  }

  return (
    <View style={styles.card} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={styles.heading}>{t.dayProgress}</Text>
        <Pressable onPress={onEditGoals} accessibilityRole="button" accessibilityLabel={t.editGoals}
          style={({ pressed }) => [styles.edit, pressed && styles.active]}>
          <Svg width={18} height={18} viewBox="0 0 24 24" stroke={colors.onPrimary}
            strokeWidth={2} fill="none" strokeLinecap="round" aria-hidden>
            <Path d="M3 7h3m5 0h10M3 17h10m5 0h3" />
            <Circle cx="8.5" cy="7" r="2.5" />
            <Circle cx="15.5" cy="17" r="2.5" />
          </Svg>
          <Text style={styles.label}>{t.goals}</Text>
        </Pressable>
      </View>
      <View style={[styles.metrics, stacked && styles.stacked]}>
        <View style={styles.energy}>
          <CalorieRing eaten={Math.round(total.kcal)} goal={Math.round(goals.kcal)} size={size} t={t} format={calories} />
          <View style={[styles.row, { width: stacked ? '100%' : size }]}>
            <View style={styles.stat}>
              <Text style={styles.muted}>{t.eaten}</Text>
              <Text style={styles.number}>{calories(total.kcal)}<Text style={styles.unit}>{unit}</Text></Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.stat}>
              <Text style={styles.muted}>{t.goal}</Text>
              <Text style={styles.number}>{calories(goals.kcal)}<Text style={styles.unit}>{unit}</Text></Text>
            </View>
          </View>
        </View>
        <View style={[styles.macros, !stacked && styles.fill]}>
          {Object.keys(macroColors).map(key => {
            const ratio = fraction(total[key], goals[key]);
            const left = remainingAmount(goals[key], total[key]);
            return (
              <View key={key} style={styles.macro}>
                <View style={styles.labels}>
                  <Text style={styles.label}>{t[key]}</Text>
                  {showLeft ? (
                    <Text style={[styles.label, left < 0 && styles.over]}>
                      {format(Math.abs(left))} g{left < 0 ? ' ' + t.over : ''}
                    </Text>
                  ) : (
                    <Text style={styles.label}>
                      {format(total[key])}<Text style={styles.muted}> / {format(goals[key])} g</Text>
                    </Text>
                  )}
                </View>
                <View style={styles.track}>
                  <View style={[styles.bar, { width: (showLeft ? 1 - ratio : ratio) * 100 + '%', backgroundColor: macroColors[key] }]} />
                </View>
              </View>
            );
          })}
          <View style={styles.toggle}>
            {[false, true].map(left => (
              <Pressable key={String(left)} accessibilityRole="button" accessibilityState={{ selected: left === showLeft }}
                onPress={() => setShowLeft(left)} style={[styles.option, left === showLeft && styles.active]}>
                <Text style={left === showLeft ? styles.label : styles.muted}>{left ? t.left : t.eaten}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', backgroundColor: colors.primary, borderRadius: layout.cardRadius, padding: 18, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.onPrimary, fontSize: 20, fontWeight: '700', letterSpacing: -0.5, flexShrink: 1 },
  compactCard: { padding: 14, gap: 7 },
  hero: { fontSize: 26, fontWeight: '800', color: lime, letterSpacing: -0.5 },
  energyLine: { color: '#C5DCD2', fontSize: 13, fontWeight: '500', marginBottom: 4 },
  macroLabel: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5 },
  edit: { minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', gap: 6, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF16' },
  metrics: { flexDirection: 'row', alignItems: 'center', gap: layout.gap },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  energy: { alignItems: 'center', gap: 6 },
  ring: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', width: '72%', alignItems: 'center', gap: 1 },
  count: { color: colors.onPrimary, fontWeight: '800', letterSpacing: -1.5 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  muted: { color: '#C5DCD2', fontSize: 13, fontWeight: '500', textAlign: 'center' },
  number: { color: colors.onPrimary, fontWeight: '700', fontSize: 17, textAlign: 'center' },
  unit: { fontWeight: '500', fontSize: 12 },
  divider: { width: 1, height: 30, backgroundColor: track },
  fill: { flex: 1, minWidth: 0 },
  macros: { gap: layout.gap },
  macro: { gap: 7 },
  labels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 6, rowGap: 2 },
  label: { color: colors.onPrimary, fontSize: 14, fontWeight: '600' },
  over: { color: '#FFC391' },
  track: { height: 8, backgroundColor: track, borderRadius: 4 },
  bar: { height: 8, borderRadius: 4 },
  toggle: { flexDirection: 'row', alignSelf: 'center', backgroundColor: '#00000020', padding: 3, borderRadius: 24 },
  option: { minHeight: 40, minWidth: 60, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  active: { backgroundColor: '#FFFFFF26' },
});
