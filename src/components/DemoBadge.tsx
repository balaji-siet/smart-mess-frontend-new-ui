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
  style 
}) => {
  const displayText = text || label || 'SAMPLE DATA';
  return (
    <View style={[styles.badge, style]}>
      <View style={styles.dot} />
      <Text style={styles.text}>{displayText}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
    gap: 4,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(8px)',
        webkitBackdropFilter: 'blur(8px)',
      }
    })
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#f59e0b',
  },
  text: {
    color: '#f59e0b',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});

export default DemoBadge;
