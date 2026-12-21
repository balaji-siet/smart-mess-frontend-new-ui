import React, { useEffect, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import {
  LIQUID_SPRING,
  OpticalGlassSurface,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface ShareBloomAction {
  id: string;
  label: string;
  iconText: string;
  onPress: () => void;
}

export interface ShareBloomMenuProps {
  actions: ShareBloomAction[];
  label?: string;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  style?: StyleProp<ViewStyle>;
}

interface SatelliteOrbProps {
  action: ShareBloomAction;
  index: number;
  total: number;
  bloom: SharedValue<number>;
  onSelect: () => void;
}

const SatelliteOrb: React.FC<SatelliteOrbProps> = ({
  action,
  index,
  total,
  bloom,
  onSelect,
}) => {
  const { isDark } = useTheme();
  const angle = -Math.PI + ((index + 1) / (total + 1)) * Math.PI;
  const radius = 72;

  const orbStyle = useAnimatedStyle(() => ({
    opacity: bloom.value,
    transform: [
      { translateX: Math.cos(angle) * radius * bloom.value },
      { translateY: Math.sin(angle) * radius * bloom.value },
      { scale: 0.5 + bloom.value * 0.5 },
    ],
  }));

  return (
    <Animated.View style={[styles.satellitePos, orbStyle]}>
      <OpticalGlassSurface borderRadius={24}>
        <Pressable
          onPress={onSelect}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={styles.satelliteBtn}
        >
          <Text style={[styles.satelliteGlyph, isDark && { color: '#FFFFFF' }]}>{action.iconText}</Text>
        </Pressable>
      </OpticalGlassSurface>
    </Animated.View>
  );
};

/**
 * 17. ShareBloomMenu (share.js)
 * Radial satellite icon orbs budding around a central dock pill (smin) for quick actions.
 */
export const ShareBloomMenu: React.FC<ShareBloomMenuProps> = ({
  actions,
  label = 'Quick Actions',
  open: controlledOpen,
  onToggle,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen ?? internalOpen;

  const bloom = useSharedValue(isOpen ? 1 : 0);

  useEffect(() => {
    const target = isOpen ? 1 : 0;
    bloom.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  }, [isOpen, reducedMotion, bloom]);

  const toggle = () => {
    safeHaptics.impactLight();
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.orbitStage} pointerEvents={isOpen ? 'box-none' : 'none'}>
        {actions.map((action, idx) => (
          <SatelliteOrb
            key={action.id}
            action={action}
            index={idx}
            total={actions.length}
            bloom={bloom}
            onSelect={() => {
              safeHaptics.selection();
              action.onPress();
              if (controlledOpen === undefined) {
                setInternalOpen(false);
              }
              onToggle?.(false);
            }}
          />
        ))}
      </View>

      <OpticalGlassSurface borderRadius={26} tone="obsidian">
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: isOpen }}
          style={styles.dockPill}
        >
          <Text style={styles.dockText}>{isOpen ? '✕ Close' : label}</Text>
        </Pressable>
      </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 84,
    position: 'relative',
  },
  orbitStage: {
    position: 'absolute',
    bottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  satellitePos: {
    position: 'absolute',
  },
  satelliteBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  satelliteGlyph: {
    fontSize: 18,
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontWeight: '700',
  },
  dockPill: {
    minHeight: 50,
    minWidth: 136,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockText: {
    color: WARM_LIQUID_PALETTE.porcelain,
    fontSize: 14,
    fontWeight: '800',
  },
});

export default ShareBloomMenu;
