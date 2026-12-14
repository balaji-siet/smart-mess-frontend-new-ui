import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Animated } from 'react-native';
import { MotiView } from 'moti';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { safeHaptics } from '../utils/haptics';
import { ShareBloomMenu, type ShareBloomAction } from './liquid';

interface GlassBottomNavProps {
  onHomePress: () => void;
  onLeaderboardPress: () => void;
  onCenterPress: () => void;
  onSearchPress: () => void;
  onProfilePress: () => void;
  activeTab?: 'home' | 'leaderboard' | 'reservation' | 'profile';
}

export const GlassBottomNav: React.FC<GlassBottomNavProps> = ({
  onHomePress,
  onLeaderboardPress,
  onCenterPress,
  onSearchPress,
  onProfilePress,
  activeTab = 'home',
}) => {
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const centerScale = useRef(new Animated.Value(1)).current;

  const quickActions: ShareBloomAction[] = [
    { id: 'reserve', label: 'Reserve', iconText: '🍽️', onPress: onCenterPress },
    { id: 'stats', label: 'Stats', iconText: '🏆', onPress: onLeaderboardPress },
    { id: 'search', label: 'Find', iconText: '🔍', onPress: onSearchPress },
    { id: 'profile', label: 'Profile', iconText: '👤', onPress: onProfilePress },
  ];

  const handleCenterIn = () => {
    if (reducedMotion) return;
    Animated.spring(centerScale, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 60,
      bounciness: 3,
    }).start();
  };

  const handleCenterOut = () => {
    if (reducedMotion) return;
    Animated.spring(centerScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 60,
      bounciness: 3,
    }).start();
  };

  return (
    <View
      style={[styles.dockWrap, { bottom: Math.max(16, insets.bottom + 8) }]}
      pointerEvents="box-none"
    >
      <View style={styles.dockContainer}>
        {/* 1. Native Light BlurView */}
        <BlurView
          intensity={Platform.OS === 'android' ? 50 : 60}
          tint="light"
          style={StyleSheet.absoluteFill}
        />

        {/* 2. Translucent Frosted-Porcelain Surface */}
        <View style={styles.dockTint} pointerEvents="none" />

        {/* 3. Inner Top Highlight + Warm Peach Bottom Refraction */}
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0.55)',
            'rgba(255, 255, 255, 0.06)',
            'rgba(217, 119, 69, 0.18)',
          ]}
          locations={[0, 0.55, 1]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {/* 4. 1.5px Snell Specular Rim */}
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.92)', 'rgba(255, 255, 255, 0.18)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.dockSnellRim}
          pointerEvents="none"
        />

        {/* 5. Warm Peach Bottom Inner Bevel */}
        <View style={styles.dockBottomBevel} pointerEvents="none" />

        {/* Dock Navigation Items (>= 48x48dp touch targets) */}
        <TouchableOpacity
          style={styles.dockItem}
          onPress={() => {
            safeHaptics.selection();
            onHomePress();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Home"
          accessibilityState={{ selected: activeTab === 'home' }}
        >
          <Text style={[styles.dockIcon, activeTab === 'home' && styles.dockIconActive]}>🏠</Text>
          {activeTab === 'home' && (
            <MotiView
              from={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14 }}
              style={styles.activeDot}
            />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dockItem}
          onPress={() => {
            safeHaptics.selection();
            onLeaderboardPress();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Leaderboard"
          accessibilityState={{ selected: activeTab === 'leaderboard' }}
        >
          <Text style={[styles.dockIcon, activeTab === 'leaderboard' && styles.dockIconActive]}>📊</Text>
          {activeTab === 'leaderboard' && (
            <MotiView
              from={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14 }}
              style={styles.activeDot}
            />
          )}
        </TouchableOpacity>

        {/* Center Matte Obsidian Action Button */}
        <TouchableOpacity
          style={styles.centerBtnTouch}
          onPress={() => {
            safeHaptics.impactLight();
            onCenterPress();
          }}
          onPressIn={handleCenterIn}
          onPressOut={handleCenterOut}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Reserve Meal"
        >
          <Animated.View style={[styles.centerBtn, { transform: [{ scale: centerScale }] }]}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.18)', 'rgba(255, 255, 255, 0.02)', 'transparent']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.6 }}
              style={[StyleSheet.absoluteFill, { height: '60%' }]}
              pointerEvents="none"
            />
            <Text style={styles.centerBtnText}>+</Text>
          </Animated.View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dockItem}
          onPress={() => {
            safeHaptics.selection();
            onSearchPress();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Meal Schedule"
          accessibilityState={{ selected: activeTab === 'reservation' }}
        >
          <Text style={[styles.dockIcon, activeTab === 'reservation' && styles.dockIconActive]}>🔍</Text>
          {activeTab === 'reservation' && (
            <MotiView
              from={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14 }}
              style={styles.activeDot}
            />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dockItem}
          onPress={() => {
            safeHaptics.selection();
            onProfilePress();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Profile"
          accessibilityState={{ selected: activeTab === 'profile' }}
        >
          <Text style={[styles.dockIcon, activeTab === 'profile' && styles.dockIconActive]}>👤</Text>
          {activeTab === 'profile' && (
            <MotiView
              from={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14 }}
              style={styles.activeDot}
            />
          )}
        </TouchableOpacity>
      </View>
      <View
        style={styles.bloomDockSlot}
        accessibilityRole="button"
        accessibilityLabel="Quick actions bloom menu"
      >
        <ShareBloomMenu actions={quickActions} label="⚡" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  dockWrap: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  bloomDockSlot: {
    position: 'absolute',
    right: 16,
    bottom: 76,
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockContainer: {
    marginHorizontal: 16,
    width: '92%',
    maxWidth: 420,
    height: 68,
    borderRadius: 32,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  dockTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
  },
  dockSnellRim: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.18,
  },
  dockBottomBevel: {
    position: 'absolute',
    bottom: 0,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: 'rgba(217, 119, 69, 0.18)',
  },
  dockItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    minHeight: 48,
    padding: 8,
  },
  dockIcon: {
    fontFamily: 'sans-serif',
    fontSize: 20,
    lineHeight: 24,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: '#6A6663',
  },
  dockIconActive: {
    color: '#1A1918',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8531E',
    marginTop: 4,
  },
  centerBtnTouch: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    minHeight: 48,
  },
  centerBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#242426',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.2,
    borderTopColor: 'rgba(255, 255, 255, 0.25)',
    borderBottomColor: 'rgba(26, 25, 24, 0.45)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.20,
    shadowRadius: 12,
    elevation: 8,
  },
  centerBtnText: {
    fontFamily: 'sans-serif',
    fontSize: 24,
    lineHeight: 28,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: '#FFFFFF',
    fontWeight: '800',
    zIndex: 2,
  },
});

export default GlassBottomNav;
