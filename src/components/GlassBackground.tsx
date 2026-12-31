import React from 'react';
import { View, Image, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface GlassBackgroundProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * GlassBackground: Renders the stationary Layer 0 ambient canvas
 * (`dark_ambient_bg.png` in Dark Mode, `warm_ambient_bg.png` in Light Mode)
 * behind liquid-glass surfaces.
 */
export const GlassBackground: React.FC<GlassBackgroundProps> = ({ children, style }) => {
  const { isDark, colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }, style]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={
            isDark
              ? require('../../assets/dark_ambient_bg.png')
              : require('../../assets/warm_ambient_bg.png')
          }
          resizeMode="cover"
          style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%' }]}
        />
      </View>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F7F4F0',
    position: 'relative',
  },
});

export default GlassBackground;
