import React from 'react';
import { Text, TextStyle, StyleSheet } from 'react-native';
import { colors } from '../../theme/designTokens';

export type IconName =
  | 'fingerprint'
  | 'eye'
  | 'eye-off'
  | 'user'
  | 'lock'
  | 'check'
  | 'cross'
  | 'arrow-left'
  | 'refresh'
  | 'utensils'
  | 'calendar'
  | 'chart'
  | 'bell'
  | 'settings'
  | 'history'
  | 'shield'
  | 'sparkle'
  | 'wifi'
  | 'wifi-off'
  | 'logout';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: TextStyle;
}

const glyphs: Record<IconName, string> = {
  'fingerprint': '◎', // clean biometric fingerprint target glyph
  'eye': '👁',
  'eye-off': '🙈',
  'user': '👤',
  'lock': '🔒',
  'check': '✓',
  'cross': '✕',
  'arrow-left': '←',
  'refresh': '↻',
  'utensils': '🍴',
  'calendar': '📅',
  'chart': '📊',
  'bell': '🔔',
  'settings': '⚙',
  'history': '⏱',
  'shield': '🛡',
  'sparkle': '✦',
  'wifi': '📶',
  'wifi-off': '📵',
  'logout': '⎋',
};

export const Icon: React.FC<IconProps> = ({
  name,
  size = 18,
  color = colors.textOnDark,
  style,
}) => {
  return (
    <Text
      style={[
        styles.icon,
        {
          fontSize: size,
          color,
          lineHeight: size + 4,
        },
        style,
      ]}
      accessibilityElementsHidden={true}
      importantForAccessibility="no"
    >
      {glyphs[name] || '•'}
    </Text>
  );
};

const styles = StyleSheet.create({
  icon: {
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});

export default Icon;
