import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import {
  LiquidSegmentedTabs,
  ShareBloomMenu,
  type LiquidTabItem,
  type ShareBloomAction,
} from './liquid';

export type GlassNavRole = 'student' | 'supervisor';

export type StudentNavRoute =
  | 'Home'
  | 'Reservation'
  | 'Attendance'
  | 'StudentComplaintHistory'
  | 'Leaderboard';

export type SupervisorNavRoute =
  | 'SupervisorDashboard'
  | 'ReservationSchedule'
  | 'FeedbackReview'
  | 'MenuManagement'
  | 'AttendanceReports';

export interface GlassBottomNavProps {
  role?: GlassNavRole;
  activeRoute?: StudentNavRoute | SupervisorNavRoute | string;
  onNavigate?: (routeName: string) => void;
  navigation?: { navigate: (routeName: string) => void };
  // Backwards-compatible legacy props
  onHomePress?: () => void;
  onLeaderboardPress?: () => void;
  onCenterPress?: () => void;
  onSearchPress?: () => void;
  onProfilePress?: () => void;
  activeTab?: 'home' | 'leaderboard' | 'reservation' | 'profile';
}

const STUDENT_TABS: LiquidTabItem[] = [
  { key: 'Home', label: 'Home', accessibilityLabel: 'Home' },
  { key: 'Reservation', label: 'Reserve', accessibilityLabel: 'Meal Reservation' },
  { key: 'Attendance', label: 'Attend', accessibilityLabel: 'Attendance' },
  {
    key: 'StudentComplaintHistory',
    label: 'Issues',
    accessibilityLabel: 'Student Complaint History',
  },
  { key: 'Leaderboard', label: 'Ranks', accessibilityLabel: 'Leaderboard' },
];

const SUPERVISOR_TABS: LiquidTabItem[] = [
  {
    key: 'SupervisorDashboard',
    label: 'Dash',
    accessibilityLabel: 'Supervisor Dashboard',
  },
  {
    key: 'ReservationSchedule',
    label: 'Schedule',
    accessibilityLabel: 'Reservation Schedule',
  },
  {
    key: 'FeedbackReview',
    label: 'Feedback',
    accessibilityLabel: 'Feedback Review',
  },
  {
    key: 'MenuManagement',
    label: 'Menu',
    accessibilityLabel: 'Menu Management',
  },
  {
    key: 'AttendanceReports',
    label: 'Reports',
    accessibilityLabel: 'Attendance Reports',
  },
];

function resolveLegacyRoute(
  role: GlassNavRole,
  activeTab: GlassBottomNavProps['activeTab'],
): string {
  if (role === 'supervisor') {
    switch (activeTab) {
      case 'leaderboard':
        return 'AttendanceReports';
      case 'reservation':
        return 'ReservationSchedule';
      case 'profile':
        return 'MenuManagement';
      case 'home':
      default:
        return 'SupervisorDashboard';
    }
  }
  switch (activeTab) {
    case 'leaderboard':
      return 'Leaderboard';
    case 'reservation':
      return 'Reservation';
    case 'profile':
      return 'StudentComplaintHistory';
    case 'home':
    default:
      return 'Home';
  }
}

export const GlassBottomNav: React.FC<GlassBottomNavProps> = ({
  role = 'student',
  activeRoute,
  onNavigate,
  navigation,
  onHomePress,
  onLeaderboardPress,
  onCenterPress,
  onSearchPress,
  onProfilePress,
  activeTab = 'home',
}) => {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const tabs = role === 'supervisor' ? SUPERVISOR_TABS : STUDENT_TABS;
  const resolvedActiveKey = activeRoute ?? resolveLegacyRoute(role, activeTab);

  const handleSelectRoute = (routeKey: string) => {
    if (onNavigate) {
      onNavigate(routeKey);
      return;
    }
    if (navigation?.navigate) {
      navigation.navigate(routeKey);
      return;
    }

    // Backwards-compatible callback routing
    switch (routeKey) {
      case 'Home':
      case 'SupervisorDashboard':
        onHomePress?.();
        break;
      case 'Reservation':
      case 'ReservationSchedule':
        onCenterPress?.();
        break;
      case 'Attendance':
      case 'FeedbackReview':
        onSearchPress?.();
        break;
      case 'Leaderboard':
      case 'AttendanceReports':
        onLeaderboardPress?.();
        break;
      case 'StudentComplaintHistory':
      case 'MenuManagement':
        onProfilePress?.();
        break;
      default:
        onHomePress?.();
        break;
    }
  };

  const quickActions: ShareBloomAction[] = useMemo(() => {
    if (role === 'supervisor') {
      return [
        {
          id: 'schedule',
          label: 'Schedule',
          iconText: '📅',
          onPress: () => handleSelectRoute('ReservationSchedule'),
        },
        {
          id: 'feedback',
          label: 'Feedback',
          iconText: '💬',
          onPress: () => handleSelectRoute('FeedbackReview'),
        },
        {
          id: 'menu',
          label: 'Menu',
          iconText: '🍽️',
          onPress: () => handleSelectRoute('MenuManagement'),
        },
        {
          id: 'reports',
          label: 'Reports',
          iconText: '📊',
          onPress: () => handleSelectRoute('AttendanceReports'),
        },
      ];
    }

    return [
      {
        id: 'reserve',
        label: 'Reserve',
        iconText: '🍽️',
        onPress: () => (onCenterPress ? onCenterPress() : handleSelectRoute('Reservation')),
      },
      {
        id: 'attend',
        label: 'Attend',
        iconText: '🪪',
        onPress: () => (onSearchPress ? onSearchPress() : handleSelectRoute('Attendance')),
      },
      {
        id: 'issues',
        label: 'Issues',
        iconText: '📋',
        onPress: () =>
          onProfilePress ? onProfilePress() : handleSelectRoute('StudentComplaintHistory'),
      },
      {
        id: 'ranks',
        label: 'Ranks',
        iconText: '🏆',
        onPress: () =>
          onLeaderboardPress ? onLeaderboardPress() : handleSelectRoute('Leaderboard'),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, onNavigate, navigation, onCenterPress, onSearchPress, onProfilePress, onLeaderboardPress]);

  const snellColors: readonly [string, string, string] = isDark
    ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 158, 87, 0.10)']
    : ['rgba(255, 255, 255, 0.38)', 'rgba(255, 255, 255, 0.04)', 'rgba(242, 106, 33, 0.10)'];

  return (
    <View
      style={[styles.dockWrap, { bottom: Math.max(16, insets.bottom + 8) }]}
      pointerEvents="box-none"
    >
      <View
        style={[
          styles.dockContainer,
          isDark
            ? {
                backgroundColor: 'rgba(16, 14, 13, 0.64)',
                borderWidth: 1.25,
                borderTopColor: 'rgba(255, 255, 255, 0.34)',
                borderLeftColor: 'rgba(255, 255, 255, 0.34)',
                borderRightColor: 'rgba(255, 158, 87, 0.22)',
                borderBottomColor: 'rgba(255, 158, 87, 0.22)',
                shadowColor: '#000000',
                shadowOpacity: 0.42,
                elevation: 0,
              }
            : {
                backgroundColor: 'rgba(255, 255, 255, 0.44)',
                borderWidth: 1.25,
                borderTopColor: 'rgba(255, 255, 255, 0.96)',
                borderLeftColor: 'rgba(255, 255, 255, 0.96)',
                borderRightColor: 'rgba(255, 255, 255, 0.42)',
                borderBottomColor: 'rgba(255, 255, 255, 0.42)',
                shadowColor: '#5C2818',
                shadowOpacity: 0.16,
                elevation: 0,
              },
        ]}
      >
        {/* Single Optical Sheen (diagonal specular glint + faint chromatic prism edge whisper) */}
        <LinearGradient
          colors={snellColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />

        {/* 6. Velocity-Stretched Mercury Capsule Role Navigation */}
        <LiquidSegmentedTabs
          tabs={tabs}
          activeKey={resolvedActiveKey}
          onChange={handleSelectRoute}
          style={styles.segmentedDock}
          accessibilityLabel={
            role === 'supervisor' ? 'Supervisor navigation tabs' : 'Student navigation tabs'
          }
        />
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
    bottom: 78,
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockContainer: {
    marginHorizontal: 16,
    width: '92%',
    maxWidth: 420,
    minHeight: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 5,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(242, 106, 33, 0.26)',
    borderBottomColor: 'rgba(255, 255, 255, 0.22)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  dockTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
  },
  dockTopMeniscus: {
    position: 'absolute',
    top: 1,
    left: 24,
    right: 24,
    height: 1.5,
    borderRadius: 1,
  },
  dockBottomMeniscus: {
    position: 'absolute',
    bottom: 1,
    left: 28,
    right: 28,
    height: 1.5,
    borderRadius: 1,
  },
  segmentedDock: {
    width: '100%',
  },
});

export default GlassBottomNav;
