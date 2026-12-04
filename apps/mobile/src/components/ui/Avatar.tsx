import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { User } from 'lucide-react-native';
import { useTheme } from '@/theme';

export type AvatarSize = 'sm' | 'md' | 'lg' | number;
export type AvatarStatus = 'default' | 'uploading' | 'unavailable';

export interface AvatarProps {
  uri?: string | null;
  size?: AvatarSize;
  status?: AvatarStatus;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function resolveAvatarSize(size: AvatarSize): number {
  if (typeof size === 'number') {
    return size;
  }
  switch (size) {
    case 'sm':
      return 36;
    case 'md':
      return 48;
    case 'lg':
      return 64;
  }
}

export function Avatar({
  uri,
  size = 'md',
  status = 'default',
  accessibilityLabel = 'Фото профиля',
  style,
  testID,
}: AvatarProps): React.ReactElement {
  const { theme } = useTheme();
  const [hasError, setHasError] = useState(false);

  const dimension = resolveAvatarSize(size);
  const iconSize = Math.round(dimension * 0.48);
  const showImage = Boolean(uri) && !hasError && status !== 'unavailable';

  return (
    <View
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        {
          width: dimension,
          height: dimension,
          borderRadius: theme.radii.full,
          backgroundColor: theme.colors.surfaceSubtle,
          borderWidth: 1,
          borderColor: status === 'unavailable' ? theme.colors.borderStrong : theme.colors.border,
          borderStyle: status === 'unavailable' ? 'dashed' : 'solid',
        },
        style,
      ]}
    >
      {showImage && uri ? (
        <Image
          source={{ uri }}
          onError={() => setHasError(true)}
          style={[
            styles.image,
            {
              width: dimension,
              height: dimension,
              borderRadius: theme.radii.full,
            },
          ]}
        />
      ) : (
        <User
          size={iconSize}
          color={status === 'unavailable' ? theme.colors.textDisabled : theme.colors.textSecondary}
          strokeWidth={1.75}
        />
      )}

      {status === 'uploading' ? (
        <View
          style={[
            styles.overlay,
            {
              backgroundColor: theme.colors.scrim,
              borderRadius: theme.radii.full,
            },
          ]}
        >
          <ActivityIndicator size="small" color={theme.colors.textInverse} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    resizeMode: 'cover',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
