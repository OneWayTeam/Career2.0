import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ErrorState } from '@/components/ui';
import { logger } from '@/services/api';
import { useTheme } from '@/theme';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

function ErrorFallback({
  errorMessage,
  onReset,
}: {
  errorMessage: string | null;
  onReset: () => void;
}): React.ReactElement {
  const { theme } = useTheme();

  return (
    <View
      testID="app-error-boundary"
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          padding: theme.spacing[20],
        },
      ]}
    >
      <ErrorState
        testID="app-error-boundary-state"
        title="Произошла непредвиденная ошибка"
        description={
          errorMessage ??
          'Часть интерфейса временно недоступна. Попробуйте перезапустить экран или вернуться назад.'
        }
        retryLabel="Перезапустить экран"
        onRetry={onReset}
      />
    </View>
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || null,
    };
  }

  public override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    logger.error('Unhandled render error caught by ErrorBoundary', error, {
      componentStack: info.componentStack ?? '',
    });
  }

  private readonly handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  public override render(): React.ReactNode {
    if (this.state.hasError) {
      return <ErrorFallback errorMessage={this.state.errorMessage} onReset={this.handleReset} />;
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
