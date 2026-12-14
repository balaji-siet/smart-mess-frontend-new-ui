import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { GlassCard } from './GlassCard';

export interface AnimatedCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
  strong?: boolean;
}

/**
 * AnimatedCard: Shared Frosted Liquid Glass Card Container.
 * Delegates to the canonical GlassCard component to ensure 100% visual and structural
 * consistency across Student Dashboard and Supervisor Dashboard without clipping artifacts.
 */
const AnimatedCard: React.FC<AnimatedCardProps> = ({
  children,
  style,
  delay = 0,
  strong = false,
}) => {
  return (
    <GlassCard style={style} delay={delay} strong={strong}>
      {children}
    </GlassCard>
  );
};

export default AnimatedCard;
