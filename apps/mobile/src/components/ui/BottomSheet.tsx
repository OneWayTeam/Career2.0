import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { IconButton } from './IconButton';
import { Text } from './Text';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  dismissOnBackdrop?: boolean;
  closeAccessibilityLabel?: string;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  dismissOnBackdrop = true,
  closeAccessibilityLabel = 'Закрыть',
  contentStyle,
  testID,
}: BottomSheetProps): React.ReactElement {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          testID={testID ? `${testID}-backdrop` : undefined}
          style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
          onPress={dismissOnBackdrop ? onClose : undefined}
          accessibilityRole="button"
          accessibilityLabel={closeAccessibilityLabel}
        />

        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            theme.shadows.overlay,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderTopLeftRadius: theme.radii.lg,
              borderTopRightRadius: theme.radii.lg,
              borderTopWidth: 1,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor: theme.colors.border,
              borderTopColor: isDark ? 'rgba(255, 255, 255, 0.12)' : theme.colors.border,
              paddingBottom: Math.max(insets.bottom, theme.spacing[16]),
            },
          ]}
        >
          <View style={[styles.handleRow, { paddingVertical: theme.spacing[8] }]}>
            <View
              style={[
                styles.handle,
                {
                  backgroundColor: theme.colors.borderStrong,
                  borderRadius: theme.radii.full,
                },
              ]}
            />
          </View>

          {title || subtitle ? (
            <View
              style={[
                styles.header,
                {
                  paddingHorizontal: theme.spacing[20],
                  paddingBottom: theme.spacing[12],
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.colors.border,
                },
              ]}
            >
              <View style={styles.headerText}>
                {title ? (
                  <Text variant="title" color="textPrimary" numberOfLines={1}>
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text
                    variant="caption"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <IconButton
                icon={<X size={18} color={theme.colors.textSecondary} strokeWidth={1.6} />}
                accessibilityLabel={closeAccessibilityLabel}
                onPress={onClose}
                variant="ghost"
              />
            </View>
          ) : null}

          <View
            style={[
              styles.content,
              {
                paddingHorizontal: theme.spacing[20],
                paddingTop: theme.spacing[16],
              },
              contentStyle,
            ]}
          >
            {children}
          </View>

          {footer ? (
            <View
              style={[
                styles.footer,
                {
                  paddingHorizontal: theme.spacing[20],
                  paddingTop: theme.spacing[12],
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.colors.border,
                },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    maxHeight: '88%',
    width: '100%',
  },
  handleRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 36,
    height: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: {
    flex: 1,
    marginRight: 8,
  },
  content: {
    flexShrink: 1,
    minHeight: 0,
  },
  footer: {
    marginTop: 12,
  },
});
