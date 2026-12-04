import type React from 'react';

jest.mock('react-native-gesture-handler', () => {
  const View = jest.requireActual<typeof import('react-native')>('react-native').View;
  return {
    GestureHandlerRootView: View,
    Swipeable: View,
    DrawerLayout: View,
    State: {},
    PanGestureHandler: View,
    TapGestureHandler: View,
    ScrollView: View,
    FlatList: View,
    RectButton: View,
    BorderlessButton: View,
    TouchableOpacity: View,
    Directions: {},
  };
});

jest.mock('react-native-reanimated', () => {
  const View = jest.requireActual<typeof import('react-native')>('react-native').View;
  return {
    __esModule: true,
    default: {
      View,
      createAnimatedComponent: <T>(component: T): T => component,
      call: () => undefined,
    },
    useSharedValue: <T>(initial: T) => ({ value: initial }),
    useAnimatedStyle: (factory: () => Record<string, unknown>) => factory(),
    withTiming: <T>(value: T) => value,
    withSpring: <T>(value: T) => value,
    withDelay: <T>(_delay: number, value: T) => value,
    runOnJS: <T extends (...args: never[]) => unknown>(fn: T) => fn,
    Easing: {
      linear: (t: number) => t,
      ease: (t: number) => t,
      out: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      bezier: () => (t: number) => t,
    },
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key: string) => store.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
      }),
      removeItem: jest.fn(async (key: string) => {
        store.delete(key);
      }),
      clear: jest.fn(async () => {
        store.clear();
      }),
    },
  };
});

jest.mock('expo-secure-store', () => {
  const secureStore = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => secureStore.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      secureStore.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      secureStore.delete(key);
    }),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 393, height: 852 };
  const SafeAreaInsetsContext = mockReact.createContext(inset);
  const SafeAreaFrameContext = mockReact.createContext(frame);
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      mockReact.createElement(
        SafeAreaFrameContext.Provider,
        { value: frame },
        mockReact.createElement(SafeAreaInsetsContext.Provider, { value: inset }, children),
      ),
    SafeAreaView: ({
      children,
      ...rest
    }: { children?: React.ReactNode } & Record<string, unknown>) =>
      mockReact.createElement(View, rest, children),
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    SafeAreaContext: SafeAreaInsetsContext,
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { frame, insets: inset },
  };
});

jest.mock('lucide-react-native', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        const MockIcon = (props: Record<string, unknown>) =>
          mockReact.createElement(View, { testID: `icon-${prop}`, ...props });
        MockIcon.displayName = `MockLucide${prop}`;
        return MockIcon;
      },
    },
  );
});

jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
  isLoaded: () => true,
  loadAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-blur', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    BlurView: ({ children, ...rest }: { children?: React.ReactNode } & Record<string, unknown>) =>
      mockReact.createElement(View, rest, children),
  };
});

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({
    granted: true,
    status: 'granted',
    canAskAgain: true,
    expires: 'never',
  })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'https://images.guap.ru/demo-lesson.jpg' }],
  })),
}));
