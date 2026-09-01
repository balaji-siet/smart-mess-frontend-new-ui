import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { colors, typography, spacing } from '../../theme/designTokens';

interface SemiCircleGaugeProps {
  value: number;
  total?: number;
  label?: string;
  subLabel?: string;
  size?: number;
}

export const SemiCircleGauge: React.FC<SemiCircleGaugeProps> = ({
  value,
  total,
  label = 'Expected Students',
  subLabel,
  size = 200,
}) => {
  const percentage = total && total > 0 ? Math.min(Math.max(value / total, 0.05), 1) : 0.75;
  const strokeWidth = 18;
  const innerSize = size - strokeWidth * 2;

  return (
    <View style={[styles.container, { width: size, height: size / 2 + 35 }]}>
      {/* Outer Semi-circle Track */}
      <View
        style={[
          styles.track,
          {
            width: size,
            height: size / 2,
            borderTopLeftRadius: size / 2,
            borderTopRightRadius: size / 2,
            borderWidth: strokeWidth,
            borderColor: '#3A444E',
            borderBottomWidth: 0,
          },
        ]}
      >
        {/* Active Progress Fill Layer */}
        <View
          style={[
            styles.progressArc,
            {
              width: size,
              height: size / 2,
              borderTopLeftRadius: size / 2,
              borderTopRightRadius: size / 2,
              borderWidth: strokeWidth,
              borderColor: colors.accentYellow,
              borderBottomWidth: 0,
              opacity: percentage > 0 ? 1 : 0.2,
            },
          ]}
        />
      </View>

      {/* Center Metric Display */}
      <View style={[styles.centerContent, { width: innerSize, top: strokeWidth + 6 }]}>
        <Text style={styles.metricText}>{value}</Text>
        <Text style={styles.labelText}>{label}</Text>
        {total ? (
          <Text style={styles.subLabelText}>of {total} hostel students</Text>
        ) : subLabel ? (
          <Text style={styles.subLabelText}>{subLabel}</Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    alignSelf: 'center',
    position: 'relative',
    marginVertical: spacing.md,
  },
  track: {
    overflow: 'hidden',
    position: 'relative',
  },
  progressArc: {
    position: 'absolute',
    top: -18,
    left: -18,
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricText: {
    fontSize: typography.metric, // 36
    fontWeight: '800',
    color: colors.primaryDarkText,
    letterSpacing: -0.5,
  },
  labelText: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  subLabelText: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 4,
    fontWeight: '500',
  },
});

export default SemiCircleGauge;
