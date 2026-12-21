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
  CompletionOrangeAshes,
  LIQUID_SPRING,
  OpticalGlassSurface,
  SNAPPY_SPRING,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidReactionItem {
  id: string;
  emoji: string;
  label: string;
  count: number;
}

export interface LiquidReactionDockProps {
  reactions?: LiquidReactionItem[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
  open?: boolean;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_REACTIONS: LiquidReactionItem[] = [
  { id: 'yum', emoji: '😋', label: 'Delicious', count: 12 },
  { id: 'fire', emoji: '🔥', label: 'Hot & Fresh', count: 8 },
  { id: 'ok', emoji: '👌', label: 'Good', count: 5 },
  { id: 'meh', emoji: '😐', label: 'Average', count: 2 },
];

interface ReactionOrbProps {
  item: LiquidReactionItem;
  index: number;
  hotIndex: SharedValue<number>;
  isSelected: boolean;
  onPress: () => void;
}

const ReactionOrb: React.FC<ReactionOrbProps> = ({
  item,
  index,
  hotIndex,
  isSelected,
  onPress,
}) => {
  const orbStyle = useAnimatedStyle(() => {
    const hot = hotIndex.value;
    const repel = hot >= 0 && hot !== index ? (index - hot) * 8 : 0;
    const scale = hot === index ? 1.2 : 1;
    return {
      transform: [{ translateX: repel }, { scale }],
    };
  });

  return (
    <Animated.View style={orbStyle}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${item.label}, ${item.count}`}
        accessibilityState={{ selected: isSelected }}
        style={[styles.orb, isSelected && styles.orbSelected]}
      >
        <Text style={styles.emoji}>{item.emoji}</Text>
      </Pressable>
    </Animated.View>
  );
};

/**
 * 12. LiquidReactionDock (react.js)
 * Floating row of magnetic crystal reaction orbs with neighbor repulsion (repel = (i - hot) * 8)
 * budding above a glass counter pill.
 */
export const LiquidReactionDock: React.FC<LiquidReactionDockProps> = ({
  reactions = DEFAULT_REACTIONS,
  selectedId = null,
  onSelect,
  open: controlledOpen,
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen ?? internalOpen;

  const dockBud = useSharedValue(isOpen ? 1 : 0);
  const hotIndex = useSharedValue(-1);

  useEffect(() => {
    const target = isOpen ? 1 : 0;
    dockBud.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  }, [isOpen, reducedMotion, dockBud]);

  const totalCount = reactions.reduce((sum, r) => sum + r.count, 0);
  const activeItem = reactions.find((r) => r.id === selectedId) ?? reactions[0];

  const dockStyle = useAnimatedStyle(() => ({
    opacity: dockBud.value,
    transform: [
      { translateY: (1 - dockBud.value) * 16 },
      { scale: 0.85 + dockBud.value * 0.15 },
    ],
  }));

  const [ashTrigger, setAshTrigger] = useState(0);

  return (
    <View style={[styles.wrap, style]}>
      <CompletionOrangeAshes trigger={ashTrigger} />
      <Animated.View
        style={[styles.dockFloat, dockStyle]}
        pointerEvents={isOpen ? 'auto' : 'none'}
      >
        <OpticalGlassSurface borderRadius={28}>
          <View style={styles.orbRow}>
            {reactions.map((item, index) => (
              <ReactionOrb
                key={item.id}
                item={item}
                index={index}
                hotIndex={hotIndex}
                isSelected={item.id === selectedId}
                onPress={() => {
                  safeHaptics.selection();
                  hotIndex.value = reducedMotion
                    ? index
                    : withSpring(index, SNAPPY_SPRING, () => {
                        hotIndex.value = withSpring(-1, LIQUID_SPRING);
                      });
                  onSelect(item.id);
                  setAshTrigger((c) => c + 1);
                  if (controlledOpen === undefined) {
                    setInternalOpen(false);
                  }
                }}
              />
            ))}
          </View>
        </OpticalGlassSurface>
      </Animated.View>

      <OpticalGlassSurface borderRadius={25}>
        <Pressable
          onPress={() => {
            safeHaptics.impactLight();
            if (controlledOpen === undefined) {
              setInternalOpen((prev) => !prev);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={`Reactions: ${totalCount}`}
          accessibilityState={{ expanded: isOpen }}
          style={styles.counterPill}
        >
          <Text style={styles.counterEmoji}>{activeItem?.emoji ?? '✨'}</Text>
          <Text style={[styles.counterText, isDark && { color: '#FFFFFF' }]}>{totalCount}</Text>
        </Pressable>
      </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  dockFloat: {
    marginBottom: 10,
  },
  orbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  orb: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbSelected: {
    transform: [{ scale: 1.08 }],
  },
  emoji: {
    fontSize: 20,
  },
  counterPill: {
    minHeight: 48,
    minWidth: 88,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  counterEmoji: {
    fontSize: 16,
  },
  counterText: {
    fontSize: 14,
    fontWeight: '800',
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
});

export default LiquidReactionDock;
