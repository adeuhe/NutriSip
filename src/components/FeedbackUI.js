import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

/**
 * Dialog konfirmasi lintas platform (bekerja di Android, iOS, dan Expo Web).
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  destructive = false,
  isDarkMode = false,
  onConfirm,
  onCancel,
}) {
  const t = getTheme(isDarkMode);
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}>
      <Pressable style={[styles.overlay, { backgroundColor: t.overlay }]} onPress={onCancel}>
        <Pressable
          style={[styles.dialog, { backgroundColor: t.bg, borderColor: t.border }]}
          onPress={e => e.stopPropagation()}
        >
          <Text style={[TYPE.h2, { color: t.text, marginBottom: SPACE.sm }]}>{title}</Text>
          {message ? (
            <Text style={[TYPE.sub, { color: t.muted, marginBottom: SPACE.xl }]}>{message}</Text>
          ) : null}
          <View style={styles.actions}>
            {cancelLabel ? (
              <TouchableOpacity
                style={[styles.btn, styles.secondaryBtn, { borderColor: t.border }]}
                onPress={onCancel}
                accessibilityRole="button"
                accessibilityLabel={cancelLabel}
              >
                <Text style={[TYPE.subMedium, { color: t.text }]}>{cancelLabel}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: destructive ? t.danger : t.text },
              ]}
              onPress={onConfirm}
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
            >
              <Text style={[TYPE.subMedium, { color: destructive ? '#FFFFFF' : t.bg }]}>
                {confirmLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Toast ringan di atas bottom tab dengan tombol aksi opsional (mis. "Urungkan").
 */
export function ToastBar({
  visible,
  message,
  actionLabel,
  onAction,
  isDarkMode = false,
}) {
  const t = getTheme(isDarkMode);
  if (!visible || !message) return null;

  return (
    <View
      pointerEvents="box-none"
      style={styles.toastWrapper}
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.toast, { backgroundColor: t.text, borderColor: t.border }]}>
        <Text style={[TYPE.sub, { color: t.bg, flex: 1 }]} numberOfLines={2}>
          {message}
        </Text>
        {actionLabel && onAction ? (
          <TouchableOpacity
            onPress={onAction}
            style={styles.toastAction}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
          >
            <Text style={[TYPE.subMedium, { color: t.grade.B }]}>{actionLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE.screen,
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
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
    bottom: 76,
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
