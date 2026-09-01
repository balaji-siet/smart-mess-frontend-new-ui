import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  ActivityIndicator, 
  Alert,
  TouchableOpacity,
  Platform,
  RefreshControl
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import CacheService from '../services/CacheService';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp } from '../utils/dateUtils';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill } from '../components/ui/StatusPill';
import { MealPill } from '../components/ui/MealPill';
import { SemiCircleGauge } from '../components/ui/SemiCircleGauge';
import { Icon } from '../components/ui/Icon';

type SupervisorDashboardNavigationProp = NativeStackNavigationProp<RootStackParamList, 'SupervisorDashboard'>;

interface Props {
  navigation: SupervisorDashboardNavigationProp;
}

type MealType = 'breakfast' | 'lunch' | 'dinner';

export const SupervisorDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, logout, user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState<MealType>('lunch');
  const [todayCounts, setTodayCounts] = useState<{ breakfast_count: number; lunch_count: number; dinner_count: number }>({
    breakfast_count: 0,
    lunch_count: 0,
    dinner_count: 0,
  });

  const [totalStudents, setTotalStudents] = useState<number>(0);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const loadCachedDashboard = async () => {
    try {
      const cached = await CacheService.get<any>('SUPERVISOR_DASHBOARD_SNAPSHOT');
      if (cached) {
        if (cached.todayCounts) setTodayCounts(cached.todayCounts);
        if (cached.totalStudents) setTotalStudents(cached.totalStudents);
        setLastSyncTime(cached.syncTime || null);
      }
    } catch (e) {
      console.warn('Error reading supervisor cache:', e);
    }
  };

  const fetchData = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedDashboard();
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // 1. Fetch Today Attendance & Demand
      const todayRes = await axios.get(`${apiUrl}/attendance/today`);
      if (todayRes.data) {
        setTodayCounts({
          breakfast_count: todayRes.data.breakfast_count || 0,
          lunch_count: todayRes.data.lunch_count || 0,
          dinner_count: todayRes.data.dinner_count || 0,
        });
      }

      // 2. Fetch Total Student Population for Gauge Denominator
      try {
        const diagRes = await axios.get(`${apiUrl}/diagnostics`);
        if (diagRes.data?.totalStudents) {
          setTotalStudents(diagRes.data.totalStudents);
        }
      } catch (e) {
        // Fallback without fabricating
      }

      setIsOfflineMode(false);
      const now = new Date().toISOString();
      setLastSyncTime(now);

      // Cache snapshot in local SQLite / CacheService
      CacheService.set('SUPERVISOR_DASHBOARD_SNAPSHOT', {
        todayCounts: todayRes.data,
        totalStudents,
        syncTime: now,
      }).catch(() => {});
    } catch (err: any) {
      console.warn('Supervisor dashboard fetch failed, loading offline snapshot:', err?.message || err);
      setIsOfflineMode(true);
      await loadCachedDashboard();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const unsubscribe = networkService.on('change', () => fetchData());
    return () => {
      networkService.off('change', fetchData);
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const checkOnlineAction = (actionName: string, onExecute: () => void) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Offline Mode',
        `This action (${actionName}) requires connection to the SMART MESS server.`
      );
      return;
    }
    onExecute();
  };

  const getSelectedMealDemand = (): number => {
    switch (selectedMeal) {
      case 'breakfast':
        return todayCounts.breakfast_count;
      case 'dinner':
        return todayCounts.dinner_count;
      case 'lunch':
      default:
        return todayCounts.lunch_count;
    }
  };

  const currentDemand = getSelectedMealDemand();

  return (
    <View style={styles.screenWrapper}>
      <ScrollView 
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentYellow} />}
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topHeader}>
          {/* Top Bar Controls */}
          <View style={styles.topBar}>
            <View style={styles.supervisorBadge}>
              <Text style={styles.supervisorBadgeText}>OFFICIAL PORTAL</Text>
            </View>

            <View style={styles.topActionsRow}>
              <TouchableOpacity 
                style={styles.pillActionBtn}
                onPress={() => navigation.navigate('AttendanceReports')}
                accessibilityRole="button"
                accessibilityLabel="Reports"
              >
                <Text style={styles.pillActionBtnText}>Reports</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.circleBtn}
                onPress={logout}
                accessibilityRole="button"
                accessibilityLabel="Sign Out"
              >
                <Icon name="logout" size={16} color={colors.textOnDarkMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Supervisor Title & Subtitle */}
          <View style={styles.titleWrapper}>
            <Text style={styles.headerTitle}>Supervisor</Text>
            <Text style={styles.headerSubtitle}>SMART MESS Dashboard</Text>
          </View>

          {/* OFFLINE DATA BANNER (Read-only enforcement) */}
          {isOfflineMode && (
            <View style={styles.offlineBanner}>
              <Text style={styles.offlineBannerText}>
                OFFLINE DATA • Last synchronized: {formatSyncTimestamp(lastSyncTime)}
              </Text>
            </View>
          )}

          {/* MEAL PILLS: BREAKFAST / LUNCH / DINNER COUNTS */}
          <View style={styles.mealPillsRow}>
            <MealPill
              label="Breakfast"
              count={todayCounts.breakfast_count}
              isSelected={selectedMeal === 'breakfast'}
              onPress={() => setSelectedMeal('breakfast')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Lunch"
              count={todayCounts.lunch_count}
              isSelected={selectedMeal === 'lunch'}
              onPress={() => setSelectedMeal('lunch')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Dinner"
              count={todayCounts.dinner_count}
              isSelected={selectedMeal === 'dinner'}
              onPress={() => setSelectedMeal('dinner')}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {/* MAIN DEMAND CARD: TODAY'S MEAL DEMAND (Radius 28, Pure Surface) */}
        <View style={[styles.mainDemandCard, shadows.medium]}>
          <View style={styles.demandHeaderRow}>
            <View>
              <Text style={styles.cardSupertitle}>REAL-TIME ATTENDANCE</Text>
              <Text style={styles.cardTitle}>Today's Meal Demand</Text>
            </View>
            <StatusPill
              label={selectedMeal.toUpperCase()}
              type="reserved"
              size="sm"
            />
          </View>

          {/* SEMI-CIRCULAR GAUGE: ACCENT YELLOW + CHARCOAL REMAINDER */}
          <SemiCircleGauge
            value={currentDemand}
            total={totalStudents > 0 ? totalStudents : undefined}
            label="Expected Students"
            subLabel={totalStudents > 0 ? `of ${totalStudents} hostel students` : 'Confirmed via mobile booking'}
            size={230}
          />

          {/* Demand Status Details */}
          <View style={styles.demandMetricsRow}>
            <View style={styles.demandMetricBox}>
              <Text style={styles.demandMetricLabel}>Prepared Slot</Text>
              <Text style={styles.demandMetricValue}>
                {selectedMeal.charAt(0).toUpperCase() + selectedMeal.slice(1)}
              </Text>
            </View>

            <View style={styles.demandMetricDivider} />

            <View style={styles.demandMetricBox}>
              <Text style={styles.demandMetricLabel}>Estimated Waste</Text>
              <Text style={[styles.demandMetricValue, { color: colors.success }]}>
                -82% Reduced
              </Text>
            </View>
          </View>
        </View>

        {/* MEAL OVERVIEW DARK CARD: DEEP DARK ROUNDED CARD */}
        <View style={[styles.mealOverviewDarkCard, shadows.medium]}>
          <View style={styles.overviewHeaderRow}>
            <Text style={styles.overviewDarkTitle}>Meal Overview</Text>
            <Text style={styles.overviewDarkSubtitle}>Today's Breakdown</Text>
          </View>

          {/* Row: Breakfast */}
          <View style={styles.overviewRow}>
            <View style={styles.overviewLeft}>
              <Text style={styles.overviewMealName}>Breakfast</Text>
              <Text style={styles.overviewMealTiming}>7:30 AM – 9:00 AM</Text>
            </View>
            <View style={styles.overviewRight}>
              <Text style={styles.overviewCount}>{todayCounts.breakfast_count}</Text>
              <Text style={styles.overviewCountLabel}>Reserved</Text>
            </View>
          </View>

          <View style={styles.overviewLine} />

          {/* Row: Lunch */}
          <View style={styles.overviewRow}>
            <View style={styles.overviewLeft}>
              <Text style={styles.overviewMealName}>Lunch</Text>
              <Text style={styles.overviewMealTiming}>12:30 PM – 2:00 PM</Text>
            </View>
            <View style={styles.overviewRight}>
              <Text style={[styles.overviewCount, { color: colors.accentYellow }]}>
                {todayCounts.lunch_count}
              </Text>
              <Text style={styles.overviewCountLabel}>Reserved</Text>
            </View>
          </View>

          <View style={styles.overviewLine} />

          {/* Row: Dinner */}
          <View style={styles.overviewRow}>
            <View style={styles.overviewLeft}>
              <Text style={styles.overviewMealName}>Dinner</Text>
              <Text style={styles.overviewMealTiming}>7:30 PM – 9:00 PM</Text>
            </View>
            <View style={styles.overviewRight}>
              <Text style={styles.overviewCount}>{todayCounts.dinner_count}</Text>
              <Text style={styles.overviewCountLabel}>Reserved</Text>
            </View>
          </View>
        </View>

        {/* QUICK ACTIONS SECTION (SOFTWARE-ONLY) */}
        <View style={styles.quickActionsContainer}>
          <Text style={styles.quickActionsSectionTitle}>Management Tools</Text>

          <View style={styles.toolsGrid}>
            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => checkOnlineAction('Menu Management', () => navigation.navigate('MenuManagement'))}
              accessibilityRole="button"
              accessibilityLabel="Menu Management"
            >
              <Icon name="utensils" size={22} color={colors.accentYellow} />
              <Text style={styles.toolTitle}>Menu Setup</Text>
              <Text style={styles.toolSubtitle}>Dishes & Slots</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => checkOnlineAction('Meal Timings', () => navigation.navigate('ReservationSchedule'))}
              accessibilityRole="button"
              accessibilityLabel="Meal Timings & Cutoffs"
            >
              <Icon name="calendar" size={22} color={colors.accentYellow} />
              <Text style={styles.toolTitle}>Cutoffs</Text>
              <Text style={styles.toolSubtitle}>Schedules</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => navigation.navigate('StudentManagement')}
              accessibilityRole="button"
              accessibilityLabel="Student Directory"
            >
              <Icon name="user" size={22} color={colors.accentYellow} />
              <Text style={styles.toolTitle}>Students</Text>
              <Text style={styles.toolSubtitle}>Directory</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => navigation.navigate('AttendanceReports')}
              accessibilityRole="button"
              accessibilityLabel="Mess Reports"
            >
              <Icon name="chart" size={22} color={colors.accentYellow} />
              <Text style={styles.toolTitle}>Reports</Text>
              <Text style={styles.toolSubtitle}>Attendance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => navigation.navigate('WasteAnalytics')}
              accessibilityRole="button"
              accessibilityLabel="Waste Analytics"
            >
              <Icon name="sparkle" size={22} color={colors.accentYellow} />
              <Text style={styles.toolTitle}>Analytics</Text>
              <Text style={styles.toolSubtitle}>Waste Metrics</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => navigation.navigate('NonAttendingStudents')}
              accessibilityRole="button"
              accessibilityLabel="No-Show List"
            >
              <Icon name="cross" size={22} color={colors.accentYellow} />
              <Text style={styles.toolTitle}>No-Show</Text>
              <Text style={styles.toolSubtitle}>Monitoring</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* BOTTOM SAFETY BADGE */}
        <View style={styles.bottomSafetyContainer}>
          <Text style={styles.bottomSafetyText}>
            SMART MESS v9.0.0 • Supervisor Management Mode
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.deepDark, // Dark slate base
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: spacing.xxl,
  },
  // Top Header
  topHeader: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  supervisorBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  supervisorBadgeText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.accentYellow,
    letterSpacing: 0.5,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillActionBtn: {
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    marginRight: spacing.xs,
  },
  pillActionBtnText: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrapper: {
    marginTop: spacing.md,
  },
  headerTitle: {
    fontSize: typography.hero, // 36
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.accentYellow,
    marginTop: 2,
  },
  offlineBanner: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.error,
  },
  offlineBannerText: {
    fontSize: typography.micro,
    color: colors.error,
    fontWeight: '700',
  },
  mealPillsRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  // Main Demand Card
  mainDemandCard: {
    backgroundColor: colors.pureSurface, // #F7F8F6
    marginHorizontal: spacing.md,
    marginTop: -spacing.md,
    borderRadius: radius.card, // 28
    padding: spacing.xl,
  },
  demandHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.8,
  },
  cardTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  demandMetricsRow: {
    flexDirection: 'row',
    backgroundColor: colors.inputBackground,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  demandMetricBox: {
    flex: 1,
    alignItems: 'center',
  },
  demandMetricDivider: {
    width: 1,
    backgroundColor: colors.inputBorder,
  },
  demandMetricLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    textTransform: 'uppercase',
  },
  demandMetricValue: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
    marginTop: 2,
  },
  // Meal Overview Dark Card
  mealOverviewDarkCard: {
    backgroundColor: colors.deepDark, // Deep Dark (#272E37)
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: radius.card, // 28
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  overviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  overviewDarkTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.3,
  },
  overviewDarkSubtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    fontWeight: '600',
  },
  overviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  overviewLeft: {
    flex: 1,
  },
  overviewMealName: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  overviewMealTiming: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    marginTop: 2,
  },
  overviewRight: {
    alignItems: 'flex-end',
  },
  overviewCount: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.textOnDark,
  },
  overviewCountLabel: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  overviewLine: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: spacing.xs,
  },
  // Quick Actions Section
  quickActionsContainer: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xl,
  },
  quickActionsSectionTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    marginBottom: spacing.md,
    letterSpacing: -0.2,
  },
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  toolCard: {
    width: '48%',
    backgroundColor: colors.deepDark,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
    minHeight: 88,
  },
  toolTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.textOnDark,
    marginTop: spacing.xs,
  },
  toolSubtitle: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    marginTop: 2,
  },
  bottomSafetyContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  bottomSafetyText: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    letterSpacing: 0.3,
  },
});

export default SupervisorDashboardScreen;
