import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PALETTE } from '../theme';
import { useTheme } from '../theme/ThemeContext';

export const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

export function ThemedView({ bg, borderColor, style, children, ...rest }) {
  const { colors } = useTheme();
  const dynamicStyle = {};
  if (bg && colors[bg]) dynamicStyle.backgroundColor = colors[bg];
  if (borderColor && colors[borderColor]) dynamicStyle.borderColor = colors[borderColor];

  return (
    <Animated.View style={[dynamicStyle, style]} {...rest}>
      {children}
    </Animated.View>
  );
}

export function ThemedText({ color = 'text', style, children, ...rest }) {
  const { colors } = useTheme();
  const textColor = colors[color] || colors.text;
  return (
    <Animated.Text style={[{ color: textColor }, style]} {...rest}>
      {children}
    </Animated.Text>
  );
}

/**
 * Ikon Ionicons dengan transisi warna mulus lintas platform (cross-fade dua layer)
 * agar tidak berkedip atau berubah warna lebih dulu dari elemen sekitarnya.
 */
export function ThemedIcon({ name, size = 20, colorKey = 'text', style }) {
  const { progress, staticColors } = useTheme();
  if (!progress) {
    return <Ionicons name={name} size={size} color={staticColors[colorKey] || staticColors.text} style={style} />;
  }

  const lightOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const darkOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: lightOpacity }]}>
        <Ionicons name={name} size={size} color={PALETTE.light[colorKey] || PALETTE.light.text} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: darkOpacity }]}>
        <Ionicons name={name} size={size} color={PALETTE.dark[colorKey] || PALETTE.dark.text} />
      </Animated.View>
    </View>
  );
}

/**
 * Tombol toggle tema di Header dengan animasi rotasi + scale + cross-fade (native driver).
 */
export function ThemeToggleButton({ isDarkMode, onPress }) {
  const [anim] = useState(() => new Animated.Value(isDarkMode ? 1 : 0));
  const [pressScale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: isDarkMode ? 1 : 0,
      duration: 250,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isDarkMode, anim]);

  const rotate = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const moonOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const sunOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const handlePressIn = () => {
    Animated.timing(pressScale, {
      toValue: 0.92,
      duration: 90,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressScale, {
      toValue: 1,
      duration: 120,
      useNativeDriver: true,
    }).start();
  };

  return (
    <TouchableOpacity
      style={styles.toggleBtn}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={isDarkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      accessibilityState={{ checked: Boolean(isDarkMode) }}
    >
      <Animated.View
        style={{
          width: 22,
          height: 22,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressScale }, { rotate }],
        }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: moonOpacity }]}>
          <Ionicons name="moon-outline" size={20} color={PALETTE.light.text} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: sunOpacity }]}>
          <Ionicons name="sunny-outline" size={20} color={PALETTE.dark.text} />
        </Animated.View>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
