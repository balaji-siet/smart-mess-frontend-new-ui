import React, { useMemo } from 'react';
import { View, Platform, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';
import { useTheme } from '../context/ThemeContext';

export interface GlassPanelProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  strong?: boolean;
  intensity?: number;
}

/**
 * GlassPanel: Static frosted-porcelain liquid-glass container for sections and widgets.
 */
export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  style,
  strong = false,
  intensity,
}) => {
  const { isDark } = useTheme();

  const snellColors = useMemo<readonly [string, string, string]>(
    () =>
      isDark
        ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 158, 87, 0.10)']
        : ['rgba(255, 255, 255, 0.38)', 'rgba(255, 255, 255, 0.04)', 'rgba(242, 106, 33, 0.10)'],
    [isDark]
  );

  const containerThemeStyle = useMemo<ViewStyle>(
    () =>
      isDark
        ? {
            backgroundColor: 'rgba(16, 14, 13, 0.64)',
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.34)',
            borderLeftColor: 'rgba(255, 255, 255, 0.34)',
            borderRightColor: 'rgba(255, 158, 87, 0.22)',
            borderBottomColor: 'rgba(255, 158, 87, 0.22)',
            shadowColor: '#000000',
            shadowOpacity: strong ? 0.42 : 0.34,
            ...(Platform.OS === 'android' ? { shadowOpacity: 0, elevation: 0 } : {}),
          }
        : {
            backgroundColor: 'rgba(255, 255, 255, 0.44)',
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.96)',
            borderLeftColor: 'rgba(255, 255, 255, 0.96)',
            borderRightColor: 'rgba(255, 255, 255, 0.42)',
            borderBottomColor: 'rgba(255, 255, 255, 0.42)',
            shadowColor: '#5C2818',
            shadowOpacity: strong ? 0.16 : 0.12,
            ...(Platform.OS === 'android' ? { shadowOpacity: 0, elevation: 0 } : {}),
          },
    [isDark, strong]
  );

  return (
    <View
      style={[
        styles.base,
        strong ? styles.strongBase : styles.normalBase,
        containerThemeStyle,
        style,
      ]}
    >
      {/* Single Optical Sheen (diagonal specular glint + faint chromatic prism edge whisper) */}
      <LinearGradient
        colors={snellColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />

      {/* Panel Content (single continuous glass surface, transparent wrapper) */}
      <View style={[styles.contentWrap, { backgroundColor: 'transparent', borderWidth: 0 }]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: smartMessGlassTheme.radius.card,
    overflow: 'hidden',
    borderWidth: 1.25,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(242, 106, 33, 0.26)',
    borderBottomColor: 'rgba(255, 255, 255, 0.22)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 0,
    zIndex: 10,
  },
  normalBase: {},
  strongBase: {
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 0,
  },
  topMeniscusSheen: {
    position: 'absolute',
    top: 1,
    left: 20,
    right: 20,
    height: 1.5,
    borderRadius: 1,
  },
  bottomMeniscusSheen: {
    position: 'absolute',
    bottom: 1,
    left: 24,
    right: 24,
    height: 1.5,
    borderRadius: 1,
  },
  contentWrap: {
    width: '100%',
  },
});

export default GlassPanel;
