import React from 'react';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Text } from './Text';

export interface ModalDialogAction {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'danger' | 'secondary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}

export interface ModalDialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  primaryAction?: ModalDialogAction;
  secondaryAction?: ModalDialogAction;
  dismissOnBackdrop?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function ModalDialog({
  visible,
  onClose,
  title,
  description,
  children,
  primaryAction,
  secondaryAction,
  dismissOnBackdrop = true,
  style,
  testID,
}: ModalDialogProps): React.ReactElement {
  const { theme, isDark } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          testID={testID ? `${testID}-backdrop` : undefined}
          style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
          onPress={dismissOnBackdrop ? onClose : undefined}
          accessibilityRole="button"
          accessibilityLabel="Закрыть диалог"
        />

        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.dialog,
            theme.shadows.overlay,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderRadius: theme.radii.lg,
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderTopColor: isDark ? 'rgba(255, 255, 255, 0.12)' : theme.colors.border,
              padding: theme.spacing[20],
            },
            style,
          ]}
        >
          <Text variant="section" color="textPrimary">
            {title}
          </Text>

          {description ? (
            <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing[8] }}>
              {description}
            </Text>
          ) : null}

          {children ? <View style={{ marginTop: theme.spacing[16] }}>{children}</View> : null}

          {primaryAction || secondaryAction ? (
            <View
              style={[
                styles.actionsRow,
                {
                  marginTop: theme.spacing[20],
                  gap: theme.spacing[8],
                },
              ]}
            >
              {secondaryAction ? (
                <Button
                  label={secondaryAction.label}
                  onPress={secondaryAction.onPress}
                  variant={secondaryAction.variant ?? 'secondary'}
                  loading={secondaryAction.loading}
                  disabled={secondaryAction.disabled}
                  testID={secondaryAction.testID}
                  style={styles.actionButton}
                />
              ) : null}

              {primaryAction ? (
                <Button
                  label={primaryAction.label}
                  onPress={primaryAction.onPress}
                  variant={primaryAction.variant ?? 'primary'}
                  loading={primaryAction.loading}
                  disabled={primaryAction.disabled}
                  testID={primaryAction.testID}
                  style={styles.actionButton}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  actionButton: {
    flex: 1,
  },
});
