import React from 'react';
import { View, Image, StyleSheet, StyleProp, ViewStyle } from 'react-native';

interface GlassBackgroundProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * GlassBackground: Renders the stationary Layer 0 warm ambient canvas
 * (`warm_ambient_bg.png`) behind frosted porcelain liquid-glass surfaces.
 */
export const GlassBackground: React.FC<GlassBackgroundProps> = ({ children, style }) => {
  return (
    <View style={[styles.root, style]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={require('../../assets/warm_ambient_bg.png')}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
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
