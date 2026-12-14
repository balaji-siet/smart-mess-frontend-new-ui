import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { MotiView } from 'moti';
import { useReducedMotion } from 'react-native-reanimated';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';

interface SkeletonCardProps {
  style?: StyleProp<ViewStyle>;
  height?: number;
  lines?: number;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({
  style,
  height = 100,
  lines = 2,
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <MotiView
      from={{ opacity: reducedMotion ? 0.65 : 0.45 }}
      animate={{ opacity: reducedMotion ? 0.65 : 0.85 }}
      transition={{
        type: 'timing',
        duration: 900,
        loop: !reducedMotion,
      }}
      style={[styles.card, { minHeight: height }, style]}
      accessibilityLabel="Loading content"
    >
      <View style={styles.headerBar} />
      {Array.from({ length: lines }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.line,
            { width: i === 0 ? '75%' : '50%', marginTop: i === 0 ? 12 : 8 },
          ]}
        />
      ))}
    </MotiView>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    borderRadius: smartMessGlassTheme.radius.card,
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
    padding: 20,
    justifyContent: 'center',
    marginVertical: 8,
  },
  headerBar: {
    height: 14,
    width: '40%',
    borderRadius: 7,
    backgroundColor: 'rgba(26, 25, 24, 0.10)',
  },
  line: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(26, 25, 24, 0.07)',
  },
});

export default SkeletonCard;
