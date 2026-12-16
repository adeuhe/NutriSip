import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

export default function SectionCard({
  title,
  subtitle = null,
  isDarkMode,
  style,
  testID,
  children,
}) {
  const { colors: t } = useTheme(isDarkMode);

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.card,
        { backgroundColor: t.surface, borderColor: t.border },
        style,
      ]}
    >
      {title ? (
        <Animated.Text
          style={[
            TYPE.subSemi,
            { color: t.text, marginBottom: subtitle ? SPACE.xs : SPACE.sm },
          ]}
        >
          {title}
        </Animated.Text>
      ) : null}
      {subtitle ? (
        <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
          {subtitle}
        </Animated.Text>
      ) : null}
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.lg,
    marginBottom: SPACE.md,
  },
});
