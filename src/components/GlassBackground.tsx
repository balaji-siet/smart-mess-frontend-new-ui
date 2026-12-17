import React from 'react';
import { View, Image, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { RisingOrangeEmbers } from './liquid/liquidTheme';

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
          style={StyleSheet.absoluteFill}
        />
      </View>
      {children}
      <View
        style={[StyleSheet.absoluteFill, styles.embersOverlay]}
        pointerEvents="none"
      >
        <RisingOrangeEmbers active={true} count={14} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F7F4F0',
    position: 'relative',
  },
  embersOverlay: {
    zIndex: 999,
    elevation: 999,
  },
});

export default GlassBackground;
