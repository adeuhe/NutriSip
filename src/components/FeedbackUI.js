import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Animated,
} from 'react-native';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';
import { useTheme } from '../theme/ThemeContext';

export function ConfirmDialog({
  visible,
  title,
  message,
  warning = null,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  destructive = false,
  dismissible = true,
  isDarkMode = false,
  onConfirm,
  onCancel,
}) {
  const { colors } = useTheme(isDarkMode);
  if (!visible) return null;

  const handleDismiss = dismissible ? onCancel : () => {};

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleDismiss}>
      <Pressable style={styles.overlayWrap} onPress={dismissible ? onCancel : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
        <Pressable onPress={e => e.stopPropagation()} style={styles.dialogWrap}>
          <Animated.View
            style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Animated.Text style={[TYPE.h2, { color: colors.text, marginBottom: SPACE.sm }]}>
              {title}
            </Animated.Text>
            {message ? (
              <Animated.Text style={[TYPE.sub, { color: colors.muted, marginBottom: SPACE.xl }]}>
                {message}
              </Animated.Text>
            ) : null}
            {warning ? (
              <Animated.Text style={[TYPE.caption, { color: colors.gradeText.C, marginBottom: SPACE.md }]}>
                {warning}
              </Animated.Text>
            ) : null}
            <View style={styles.actions}>
              {cancelLabel ? (
                <TouchableOpacity
                  onPress={onCancel}
                  accessibilityRole="button"
                  accessibilityLabel={cancelLabel}
                >
                  <Animated.View style={[styles.btn, styles.secondaryBtn, { borderColor: colors.border }]}>
                    <Animated.Text style={[TYPE.subMedium, { color: colors.text }]}>
                      {cancelLabel}
                    </Animated.Text>
                  </Animated.View>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={onConfirm}
                accessibilityRole="button"
                accessibilityLabel={confirmLabel}
              >
                <Animated.View
                  style={[styles.btn, { backgroundColor: destructive ? colors.danger : colors.brand }]}
                >
                  <Animated.Text
                    style={[TYPE.subMedium, { color: destructive ? '#FFFFFF' : colors.onBrand }]}
                  >
                    {confirmLabel}
                  </Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ToastBar({
  visible,
  message,
  actionLabel,
  onAction,
  isDarkMode = false,
}) {
  const { staticColors } = useTheme(isDarkMode);
  const t = staticColors;
  if (!visible || !message) return null;

  return (
    <View
      pointerEvents="box-none"
      style={styles.toastWrapper}
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.toast, { backgroundColor: t.text, borderColor: t.border }]}>
        <Text style={[TYPE.sub, { color: t.surface, flex: 1 }]} numberOfLines={2}>
          {message}
        </Text>
        {actionLabel && onAction ? (
          <TouchableOpacity
            onPress={onAction}
            style={styles.toastAction}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
          >
            <Text style={[TYPE.subSemi, { color: isDarkMode ? '#1F7A45' : '#8BC34A' }]}>
              {actionLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE.screen,
  },
  dialogWrap: {
    width: '100%',
    maxWidth: 380,
  },
  dialog: {
    width: '100%',
    borderRadius: RADIUS.modalTop,
    borderWidth: HAIRLINE,
    padding: SPACE.screen,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACE.sm,
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtn: {
    borderWidth: HAIRLINE,
  },
  toastWrapper: {
    position: 'absolute',
    left: SPACE.screen,
    right: SPACE.screen,
    bottom: 72,
    zIndex: 50,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  toastAction: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
  },
});
