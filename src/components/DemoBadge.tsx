import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';

interface DemoBadgeProps {
  label?: string;
  text?: string;
  style?: object;
}

/**
 * Small, unobtrusive indicator that marks demonstrated sample records
 * to ensure demo data is never confused with live hostel operations.
 */
export const DemoBadge: React.FC<DemoBadgeProps> = ({
  label,
  text,
  style,
}) => {
  const displayText = text || label || 'SAMPLE DATA';
  return (
    <View style={[styles.badge, style]} accessibilityRole="text" accessibilityLabel={displayText}>
      <View style={styles.dot} />
      <Text style={styles.text}>{displayText}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(232, 83, 30, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.30)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    alignSelf: 'flex-start',
    gap: 5,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(8px)',
        webkitBackdropFilter: 'blur(8px)',
      },
    }),
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8531E',
  },
  text: {
    fontFamily: 'sans-serif',
    color: '#C2410C',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});

export default DemoBadge;
