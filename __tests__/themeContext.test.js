import React from 'react';
import { AccessibilityInfo, Text, TouchableOpacity } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';
import { ThemeToggleButton } from '../src/components/ThemedViews';

function ThemeProbe() {
  const { isDarkMode, statusBarStyle, toggleTheme } = useTheme();
  return (
    <>
      <Text testID="mode">{isDarkMode ? 'dark' : 'light'}</Text>
      <Text testID="statusbar">{statusBarStyle}</Text>
      <TouchableOpacity onPress={toggleTheme} accessibilityLabel="ToggleProbe">
        <Text>Toggle</Text>
      </TouchableOpacity>
    </>
  );
}

describe('ThemeProvider & animasi tema', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('startup memakai preferensi initialDarkMode tanpa animasi', async () => {
    await render(
      <ThemeProvider initialDarkMode>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId('mode').props.children).toBe('dark');
    expect(screen.getByTestId('statusbar').props.children).toBe('light-content');
  });

  test('toggleTheme mengubah state dan memanggil onThemeChange', async () => {
    const onThemeChange = jest.fn();
    await render(
      <ThemeProvider initialDarkMode={false} onThemeChange={onThemeChange}>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId('mode').props.children).toBe('light');
    await fireEvent.press(screen.getByLabelText('ToggleProbe'));
    expect(screen.getByTestId('mode').props.children).toBe('dark');
    expect(onThemeChange).toHaveBeenCalledWith(true);
  });

  test('reduce motion aktif membuat statusBarStyle berubah instan tanpa menunggu timer', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

    await render(
      <ThemeProvider initialDarkMode={false}>
        <ThemeProbe />
      </ThemeProvider>
    );

    await waitFor(() => expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled());
    await fireEvent.press(screen.getByLabelText('ToggleProbe'));
    expect(screen.getByTestId('mode').props.children).toBe('dark');
    expect(screen.getByTestId('statusbar').props.children).toBe('light-content');
  });

  test('ThemeToggleButton memperbarui accessibilityLabel dan accessibilityState', async () => {
    const onPress = jest.fn();
    const { rerender } = await render(<ThemeToggleButton isDarkMode={false} onPress={onPress} />);
    const btn = screen.getByLabelText('Aktifkan mode gelap');
    expect(btn.props.accessibilityState).toEqual({ checked: false });

    await rerender(<ThemeToggleButton isDarkMode onPress={onPress} />);
    const btnDark = screen.getByLabelText('Aktifkan mode terang');
    expect(btnDark.props.accessibilityState).toEqual({ checked: true });
  });
});
