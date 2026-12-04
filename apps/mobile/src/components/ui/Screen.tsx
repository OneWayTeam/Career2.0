import React, { useContext } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/theme';

export interface ScreenProps {
  children: React.ReactNode;
  edges?: readonly Edge[];
  scroll?: boolean;
  keyboardAvoiding?: boolean;
  padded?: boolean;
  hasFloatingTabBar?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollProps?: Omit<ScrollViewProps, 'style' | 'contentContainerStyle'>;
  testID?: string;
}

const DEFAULT_EDGES: readonly Edge[] = ['top', 'bottom', 'left', 'right'];
const TAB_BAR_EDGES: readonly Edge[] = ['top', 'left', 'right'];
const FLOATING_TAB_CLEARANCE = 112;

export function Screen({
  children,
  edges,
  scroll = false,
  keyboardAvoiding = false,
  padded = false,
  hasFloatingTabBar,
  style,
  contentContainerStyle,
  scrollProps,
  testID,
}: ScreenProps): React.ReactElement {
  const { theme, isDark } = useTheme();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const insideTabs = hasFloatingTabBar ?? tabBarHeight > 0;
  const resolvedEdges = edges ?? (insideTabs ? TAB_BAR_EDGES : DEFAULT_EDGES);

  const horizontalPadding = padded ? theme.spacing[20] : theme.spacing[0];
  const scrollBottomPadding = insideTabs
    ? Math.max(tabBarHeight + theme.spacing[20], FLOATING_TAB_CLEARANCE)
    : theme.spacing[40];

  const innerContent = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      style={styles.flex}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingHorizontal: horizontalPadding,
          paddingBottom: scrollBottomPadding,
        },
        contentContainerStyle,
      ]}
      {...scrollProps}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        {
          paddingHorizontal: horizontalPadding,
        },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  const body = keyboardAvoiding ? (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {innerContent}
    </KeyboardAvoidingView>
  ) : (
    innerContent
  );

  return (
    <SafeAreaView
      edges={[...resolvedEdges]}
      testID={testID}
      style={[
        styles.flex,
        {
          backgroundColor: theme.colors.background,
        },
        style,
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
