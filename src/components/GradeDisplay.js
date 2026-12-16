import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { getGradeBadgeStyle, TYPE, SPACE, RADIUS, formatDecimalId } from '../theme';
import { useTheme } from '../theme/ThemeContext';

const LEVEL_STEPS = ['A', 'B', 'C', 'D'];

export function GradeBadge({ grade, size = 36, fontSize = 18 }) {
  const badge = getGradeBadgeStyle(grade);
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size >= 56 ? RADIUS.card : RADIUS.control,
          backgroundColor: badge.bg,
        },
      ]}
      accessibilityLabel={`Grade ${grade}`}
    >
      <Text style={[styles.badgeLetter, { color: badge.text, fontSize }]}>{grade}</Text>
    </View>
  );
}

export function LevelSegments({ level, isDarkMode = false }) {
  const { colors } = useTheme(isDarkMode);
  const reachedIdx = Math.max(0, LEVEL_STEPS.indexOf(level));
  const fillColor = getGradeBadgeStyle(level).bg;

  return (
    <View style={styles.segmentsRow}>
      {LEVEL_STEPS.map((step, idx) => (
        <Animated.View
          key={step}
          style={[
            styles.segment,
            {
              backgroundColor: idx <= reachedIdx ? fillColor : colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

export function NutrientColumns({
  sugar,
  sodium,
  fat,
  sugarLevel,
  sodiumLevel,
  fatLevel,
  isDarkMode = false,
}) {
  const { colors } = useTheme(isDarkMode);
  const cols = [
    {
      label: 'Gula',
      value: `${formatDecimalId(sugar, 1)} g`,
      level: sugarLevel,
    },
    {
      label: 'Natrium',
      value: `${formatDecimalId(sodium, 0)} mg`,
      level: sodiumLevel,
    },
    {
      label: 'Lemak',
      value: `${formatDecimalId(fat, 1)} g`,
      level: fatLevel,
    },
  ];

  return (
    <View style={styles.colsRow}>
      {cols.map(col => {
        const isWarn = col.level === 'C' || col.level === 'D';
        const valColor = isWarn ? colors.gradeText[col.level] : colors.text;
        return (
          <View key={col.label} style={styles.col}>
            <Animated.Text style={[TYPE.small, { color: colors.muted }]} numberOfLines={1}>
              {col.label}
            </Animated.Text>
            <Animated.Text
              style={[TYPE.subSemi, { color: valColor, marginTop: 1 }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {col.value}
            </Animated.Text>
            <LevelSegments level={col.level} isDarkMode={isDarkMode} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLetter: {
    fontWeight: '600',
  },
  colsRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
    marginTop: SPACE.sm,
  },
  col: {
    flex: 1,
    minWidth: 0,
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 4,
  },
  segment: {
    flex: 1,
    height: 3,
    borderRadius: 1.5,
  },
});
