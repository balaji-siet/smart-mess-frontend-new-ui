import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  Alert,
  Platform,
  RefreshControl
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

import { saveProfileCache, getProfileCache } from '../repositories/profileCacheRepository';
import { getMenuCacheByDate, saveMenuCache } from '../repositories/menuCacheRepository';
import { getReservationCache, saveReservationCache } from '../repositories/reservationCacheRepository';
import { addOperation, getPendingOperations } from '../services/offlineOperationRepository';
import { networkService, NetworkState } from '../services/networkService';
import { offlineSyncService } from '../services/offlineSyncService';
import { formatSyncTimestamp } from '../utils/dateUtils';
import { normalizeRole } from '../utils/roleUtils';
import { formatCutoffDisplay, MealWindowInfo } from '../utils/scheduleUtils';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill, StatusPillType } from '../components/ui/StatusPill';
import { MealPill } from '../components/ui/MealPill';
import { Icon } from '../components/ui/Icon';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

type MealType = 'breakfast' | 'lunch' | 'dinner';

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout, apiUrl } = useAuth();

  const [studentPoints, setStudentPoints] = useState<number>(user?.points || 0);
  const [selectedMeal, setSelectedMeal] = useState<MealType>('lunch');
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineData, setIsOfflineData] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // Reservation states for today
  const [reservations, setReservations] = useState<Record<MealType, boolean>>({
    breakfast: false,
    lunch: false,
    dinner: false,
  });

  const [windows, setWindows] = useState<Record<MealType, boolean>>({
    breakfast: false,
    lunch: false,
    dinner: false,
  });

  const [windowDetails, setWindowDetails] = useState<Record<MealType, MealWindowInfo>>({
    breakfast: {},
    lunch: {},
    dinner: {},
  });

  const [mealStatuses, setMealStatuses] = useState<Record<MealType, 'CONFIRMED' | 'NOT_RESERVED' | 'PENDING_SYNC' | 'CANCELLATION_PENDING' | 'SYNCING' | 'SYNC_FAILED'>>({
    breakfast: 'NOT_RESERVED',
    lunch: 'NOT_RESERVED',
    dinner: 'NOT_RESERVED',
  });

  // Menu items for today
  const [menuData, setMenuData] = useState<Record<MealType, { items: string[]; servingTime: string; cutoffTime: string }>>({
    breakfast: { items: ['Idli with Sambar', 'Coconut Chutney', 'Filter Coffee / Tea'], servingTime: '7:30 AM – 9:00 AM', cutoffTime: '10:00 PM (prev day)' },
    lunch: { items: ['Veg Dum Biryani', 'Cucumber Onion Raita', 'Boiled Egg / Paneer', 'Fresh Seasonal Fruit'], servingTime: '12:30 PM – 2:00 PM', cutoffTime: '10:30 AM' },
    dinner: { items: ['Soft Phulka / Chapati', 'Paneer Butter Masala', 'Steamed Rice with Rasam', 'Warm Milk'], servingTime: '7:30 PM – 9:00 PM', cutoffTime: '5:30 PM' },
  });

  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [unreservedTomorrow, setUnreservedTomorrow] = useState<boolean>(false);

  const todayStr = new Date().toISOString().split('T')[0];

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning,';
    if (hour < 17) return 'Good Afternoon,';
    return 'Good Evening,';
  };

  const formatDisplayDate = () => {
    const d = new Date();
    const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    return d.toLocaleDateString('en-US', options);
  };

  const loadOfflineSnapshot = async () => {
    if (!user?.roll_number) return;
    try {
      // 1. Profile
      const cachedProf = await getProfileCache(user.roll_number);
      if (cachedProf?.payload_json?.points !== undefined) {
        setStudentPoints(cachedProf.payload_json.points);
        setLastSyncTime(cachedProf.updated_at || null);
      }

      // 2. Reservations & Windows
      const cachedRes = await getReservationCache(user.roll_number, todayStr);
      const pending = await getPendingOperations();
      const currentRes = { breakfast: false, lunch: false, dinner: false };
      const currentStatuses = { ...mealStatuses };

      if (cachedRes?.payload_json) {
        const payload = cachedRes.payload_json;
        const resData = payload.reservations || (payload.breakfast !== undefined ? payload : null);
        if (resData) {
          currentRes.breakfast = Boolean(resData.breakfast);
          currentRes.lunch = Boolean(resData.lunch);
          currentRes.dinner = Boolean(resData.dinner);
          currentStatuses.breakfast = currentRes.breakfast ? 'CONFIRMED' : 'NOT_RESERVED';
          currentStatuses.lunch = currentRes.lunch ? 'CONFIRMED' : 'NOT_RESERVED';
          currentStatuses.dinner = currentRes.dinner ? 'CONFIRMED' : 'NOT_RESERVED';
        }
        if (payload.windows) {
          setWindows(payload.windows);
        }
        if (payload.windowDetails) {
          setWindowDetails(payload.windowDetails);
        } else if (payload.settings) {
          setWindowDetails(payload.settings);
        }
      }

      // Overlay pending operations
      pending.forEach(op => {
        const mealType = op.payload_json?.meal_type;
        if (mealType && (mealType === 'breakfast' || mealType === 'lunch' || mealType === 'dinner')) {
          const m = mealType as MealType;
          if (op.operation_type === 'RESERVE_MEAL') {
            currentRes[m] = true;
            currentStatuses[m] = op.status === 'SYNCING' ? 'SYNCING' : 'PENDING_SYNC';
          } else if (op.operation_type === 'CANCEL_RESERVATION') {
            currentRes[m] = false;
            currentStatuses[m] = op.status === 'SYNCING' ? 'SYNCING' : 'CANCELLATION_PENDING';
          }
        }
      });

      setReservations(currentRes);
      setMealStatuses(currentStatuses);

      // 3. Menu cache
      const cachedMenu = await getMenuCacheByDate(todayStr);
      if (cachedMenu?.payload_json) {
        setMenuData(prev => ({ ...prev, ...cachedMenu.payload_json }));
      }

      setIsOfflineData(true);
    } catch (e) {
      console.warn('Error reading offline data for HomeScreen:', e);
    }
  };

  const fetchDashboardData = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    if (isOffline) {
      await loadOfflineSnapshot();
      return;
    }

    try {
      // 1. Fetch Profile
      const profileRes = await axios.get(`${apiUrl}/me`);
      if (profileRes.data && profileRes.data.points !== undefined) {
        setStudentPoints(profileRes.data.points);
        setIsOfflineData(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        if (user?.roll_number) {
          saveProfileCache({
            id: `profile_${user.roll_number}`,
            user_identifier: user.roll_number,
            user_role: normalizeRole(user.role),
            payload: {
              points: profileRes.data.points,
              name: user.name,
              roll_number: user.roll_number,
              department: user.department,
              email: user.email,
              lastSync: now,
            },
          }).catch(() => {});
        }
      }

      // 2. Fetch Today's Reservations & Authoritative Window Details
      const resResponse = await axios.get(`${apiUrl}/reservations/today`, {
        params: { date: todayStr }
      });

      if (resResponse.data?.reservations) {
        const resObj = resResponse.data.reservations;
        const newRes: Record<MealType, boolean> = {
          breakfast: Boolean(resObj.breakfast),
          lunch: Boolean(resObj.lunch),
          dinner: Boolean(resObj.dinner),
        };
        setReservations(newRes);

        const newStatuses: Record<MealType, 'CONFIRMED' | 'NOT_RESERVED' | 'PENDING_SYNC' | 'CANCELLATION_PENDING' | 'SYNCING' | 'SYNC_FAILED'> = {
          breakfast: newRes.breakfast ? 'CONFIRMED' : 'NOT_RESERVED',
          lunch: newRes.lunch ? 'CONFIRMED' : 'NOT_RESERVED',
          dinner: newRes.dinner ? 'CONFIRMED' : 'NOT_RESERVED',
        };

        if (resResponse.data?.windows) {
          setWindows(resResponse.data.windows);
        }

        if (resResponse.data?.windowDetails) {
          setWindowDetails(resResponse.data.windowDetails);
        } else if (resResponse.data?.settings) {
          setWindowDetails(resResponse.data.settings);
        }

        // Overlay any local pending operations
        const pending = await getPendingOperations();
        pending.forEach(op => {
          const mealType = op.payload_json?.meal_type;
          if (mealType && (mealType === 'breakfast' || mealType === 'lunch' || mealType === 'dinner')) {
            const m = mealType as MealType;
            if (op.operation_type === 'RESERVE_MEAL') {
              newRes[m] = true;
              newStatuses[m] = op.status === 'SYNCING' ? 'SYNCING' : 'PENDING_SYNC';
            } else if (op.operation_type === 'CANCEL_RESERVATION') {
              newRes[m] = false;
              newStatuses[m] = op.status === 'SYNCING' ? 'SYNCING' : 'CANCELLATION_PENDING';
            }
          }
        });

        setMealStatuses(newStatuses);

        if (user?.roll_number) {
          saveReservationCache({
            id: `res_${user.roll_number}_${todayStr}`,
            roll_number: user.roll_number,
            reservation_date: todayStr,
            meal_type: 'all',
            status: 'CONFIRMED',
            payload: {
              reservations: newRes,
              windows: resResponse.data.windows || windows,
              windowDetails: resResponse.data.windowDetails,
              settings: resResponse.data.settings,
            },
          }).catch(() => {});
        }
      }

      // 3. Fetch Menu
      try {
        const menuRes = await axios.get(`${apiUrl}/menu/today`);
        if (menuRes.data && Array.isArray(menuRes.data)) {
          const updatedMenu = { ...menuData };
          menuRes.data.forEach((m: any) => {
            if (m.meal_type && updatedMenu[m.meal_type as MealType]) {
              updatedMenu[m.meal_type as MealType] = {
                items: Array.isArray(m.items) ? m.items : (m.dishes || [m.dish_name || 'Standard Hostel Menu']),
                servingTime: m.serving_time || updatedMenu[m.meal_type as MealType].servingTime,
                cutoffTime: m.cutoff_time || updatedMenu[m.meal_type as MealType].cutoffTime,
              };
            }
          });
          setMenuData(updatedMenu);

          saveMenuCache({
            id: `menu_${todayStr}`,
            menu_date: todayStr,
            meal_type: 'all',
            payload: updatedMenu,
          }).catch(() => {});
        }
      } catch (e) {
        // Fallback to default menu items
      }

      // 4. Tomorrow reservation check for reminder
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowDateStr = tomorrow.toISOString().split('T')[0];
      const checkTomorrow = await axios.get(`${apiUrl}/reservations/today`, {
        params: { date: tomorrowDateStr }
      });
      setUnreservedTomorrow(Boolean(checkTomorrow.data && checkTomorrow.data.hasReserved === false));

    } catch (err) {
      console.warn('Network error loading student dashboard, loading offline snapshot');
      await loadOfflineSnapshot();
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchDashboardData();
    }, [apiUrl, user?.roll_number])
  );

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 30000); // 30s auto-refresh for dynamic window flip

    const unsubscribeNet = networkService.on('change', () => fetchDashboardData());
    const unsubscribeSync = offlineSyncService.on('stateChange', () => fetchDashboardData());
    return () => {
      clearInterval(interval);
      networkService.off('change', fetchDashboardData);
      offlineSyncService.off('stateChange', fetchDashboardData);
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  };

  const handleToggleMealReservation = async () => {
    const isReserved = reservations[selectedMeal];
    const newReserved = !isReserved;
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    // Guard: If trying to reserve when window is closed
    if (newReserved && !windows[selectedMeal] && !isOffline) {
      Alert.alert(
        'Reservation Window Closed',
        `The reservation window for ${selectedMeal.toUpperCase()} is currently closed according to the mess schedule.`
      );
      return;
    }

    setActionLoading(true);

    if (isOffline) {
      // Offline mode: queue operation in SQLite
      try {
        const opType = newReserved ? 'RESERVE_MEAL' : 'CANCEL_RESERVATION';
        await addOperation({
          operation_type: opType,
          user_identifier: user?.roll_number || 'UNKNOWN',
          user_role: 'student',
          payload_json: {
            meal_type: selectedMeal,
            date: todayStr,
            roll_number: user?.roll_number || 'UNKNOWN',
            [selectedMeal]: newReserved,
          },
        });

        // Update optimistic state
        const updatedRes = { ...reservations, [selectedMeal]: newReserved };
        setReservations(updatedRes);
        setMealStatuses(prev => ({
          ...prev,
          [selectedMeal]: newReserved ? 'PENDING_SYNC' : 'CANCELLATION_PENDING',
        }));

        if (user?.roll_number) {
          await saveReservationCache({
            id: `res_${user.roll_number}_${todayStr}`,
            roll_number: user.roll_number,
            reservation_date: todayStr,
            meal_type: selectedMeal,
            status: newReserved ? 'PENDING_SYNC' : 'CANCELLATION_PENDING',
            payload: {
              reservations: updatedRes,
              windows,
              windowDetails,
            },
          });
        }

        Alert.alert(
          'Offline Mode',
          `Your ${selectedMeal.toUpperCase()} ${newReserved ? 'booking' : 'cancellation'} is saved locally and marked PENDING SYNC. It will automatically synchronize when connection is restored.`
        );
      } catch (e: any) {
        Alert.alert('Error', e.message || 'Failed to record offline operation.');
      } finally {
        setActionLoading(false);
      }
      return;
    }

    // Online mode: direct authoritative backend call
    try {
      const payload = {
        date: todayStr,
        breakfast: selectedMeal === 'breakfast' ? newReserved : reservations.breakfast,
        lunch: selectedMeal === 'lunch' ? newReserved : reservations.lunch,
        dinner: selectedMeal === 'dinner' ? newReserved : reservations.dinner,
      };

      await axios.post(`${apiUrl}/reservations`, payload);

      const updatedRes = { ...reservations, [selectedMeal]: newReserved };
      setReservations(updatedRes);
      setMealStatuses(prev => ({
        ...prev,
        [selectedMeal]: newReserved ? 'CONFIRMED' : 'NOT_RESERVED',
      }));

      Alert.alert(
        'Success',
        `${selectedMeal.toUpperCase()} ${newReserved ? 'reserved successfully!' : 'cancelled successfully.'}`
      );
      fetchDashboardData();
    } catch (err: any) {
      const errMsg = err.response?.data?.error || err.message || 'Failed to update reservation';
      Alert.alert('Reservation Notice', errMsg);
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusPillInfo = (status: string): { label: string; type: StatusPillType } => {
    switch (status) {
      case 'CONFIRMED':
        return { label: 'CONFIRMED', type: 'reserved' };
      case 'PENDING_SYNC':
        return { label: 'PENDING SYNC', type: 'pending' };
      case 'SYNCING':
        return { label: 'SYNCHRONIZING', type: 'syncing' };
      case 'CANCELLATION_PENDING':
        return { label: 'CANCEL PENDING', type: 'pending' };
      case 'SYNC_FAILED':
        return { label: 'SYNC FAILED', type: 'failed' };
      case 'NOT_RESERVED':
      default:
        return { label: 'NOT RESERVED', type: 'not_reserved' };
    }
  };

  const currentMealInfo = menuData[selectedMeal];
  const currentStatusInfo = getStatusPillInfo(mealStatuses[selectedMeal]);
  const isSelectedMealOpen = windows[selectedMeal];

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
          <View style={styles.topRow}>
            {/* Student Avatar & Greeting */}
            <View style={styles.avatarGreetingRow}>
              <View style={[styles.avatarCircle, shadows.subtle]}>
                <Text style={styles.avatarInitials}>
                  {user?.name ? user.name.slice(0, 2).toUpperCase() : 'ST'}
                </Text>
              </View>
              <View style={{ marginLeft: spacing.sm }}>
                <Text style={styles.greetingText}>{getGreeting()}</Text>
                <Text style={styles.studentNameText} numberOfLines={1}>
                  {user?.name || 'Student'}
                </Text>
              </View>
            </View>

            {/* Quick Circle Action Icons */}
            <View style={styles.headerActionsRow}>
              <TouchableOpacity 
                style={styles.circleBtn} 
                onPress={() => navigation.navigate('Leaderboard')}
                accessibilityRole="button"
                accessibilityLabel="Leaderboard"
              >
                <Icon name="chart" size={16} color={colors.textOnDark} />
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

          {/* Subheader: Today's Meals & Dynamic Date */}
          <View style={styles.dateSubheaderRow}>
            <View>
              <Text style={styles.todaysMealsTitle}>Today's Meals</Text>
              <Text style={styles.dynamicDateText}>{formatDisplayDate()}</Text>
            </View>

            {/* Participation XP Badge */}
            <View style={styles.xpBadge}>
              <Text style={styles.xpBadgeText}>🏆 {studentPoints} XP</Text>
            </View>
          </View>

          {/* OFFLINE DATA BANNER (If loaded from local cache) */}
          {isOfflineData && (
            <View style={styles.offlineCachePill}>
              <Text style={styles.offlineCacheText}>
                OFFLINE DATA • Last synced: {formatSyncTimestamp(lastSyncTime)}
              </Text>
            </View>
          )}

          {/* MEAL SELECTOR: THREE HORIZONTALLY ARRANGED PILLS WITH DYNAMIC STATUS */}
          <View style={styles.mealSelectorRow}>
            <MealPill
              label="Breakfast"
              status={reservations.breakfast ? 'Reserved' : (windows.breakfast ? 'Open' : 'Closed')}
              isSelected={selectedMeal === 'breakfast'}
              onPress={() => setSelectedMeal('breakfast')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Lunch"
              status={reservations.lunch ? 'Reserved' : (windows.lunch ? 'Open' : 'Closed')}
              isSelected={selectedMeal === 'lunch'}
              onPress={() => setSelectedMeal('lunch')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Dinner"
              status={reservations.dinner ? 'Reserved' : (windows.dinner ? 'Open' : 'Closed')}
              isSelected={selectedMeal === 'dinner'}
              onPress={() => setSelectedMeal('dinner')}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {/* SMART REMINDER CARD (If tomorrow's reservation is pending) */}
        {unreservedTomorrow && (
          <View style={[styles.reminderCard, shadows.subtle]}>
            <View style={styles.reminderHeader}>
              <Icon name="bell" size={18} color={colors.accentYellow} style={{ marginRight: spacing.sm }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.reminderTitle}>Reservation Pending!</Text>
                <Text style={styles.reminderDesc}>
                  You haven't reserved your meals for tomorrow yet.
                </Text>
              </View>
            </View>
            <PillButton
              label="Reserve Tomorrow"
              onPress={() => navigation.navigate('Reservation')}
              variant="accent"
              size="sm"
              style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}
            />
          </View>
        )}

        {/* MAIN MEAL CARD: TODAY'S MEAL OVERVIEW (Radius 28, Pure Surface) */}
        <View style={[styles.mainMealCard, shadows.medium]}>
          <View style={styles.mealCardTopRow}>
            <View>
              <Text style={styles.overviewSupertitle}>TODAY'S MEAL OVERVIEW</Text>
              <Text style={styles.mealNameTitle}>
                {selectedMeal.toUpperCase()}
              </Text>
            </View>
            <StatusPill
              label={currentStatusInfo.label}
              type={currentStatusInfo.type}
              size="sm"
            />
          </View>

          {/* Menu Items List */}
          <View style={styles.menuItemsContainer}>
            <Text style={styles.menuSectionHeader}>Scheduled Menu</Text>
            {currentMealInfo.items.map((item, idx) => (
              <View key={idx} style={styles.menuItemRow}>
                <View style={styles.menuBullet} />
                <Text style={styles.menuItemText}>{item}</Text>
              </View>
            ))}
          </View>

          {/* Timings Meta Box (Dynamic Cutoff from Supervisor Schedule) */}
          <View style={styles.timingsMetaBox}>
            <View style={styles.timingItem}>
              <Text style={styles.timingLabel}>Serving Time</Text>
              <Text style={styles.timingValue}>{currentMealInfo.servingTime}</Text>
            </View>
            <View style={styles.timingDivider} />
            <View style={styles.timingItem}>
              <Text style={styles.timingLabel}>Cutoff Time</Text>
              <Text style={styles.timingValue}>
                {formatCutoffDisplay(windowDetails[selectedMeal], todayStr) || currentMealInfo.cutoffTime}
              </Text>
            </View>
          </View>

          {/* RESERVE / CANCEL CTA */}
          <View style={styles.ctaRow}>
            {reservations[selectedMeal] ? (
              <PillButton
                label="Cancel Reservation"
                onPress={handleToggleMealReservation}
                variant="dark"
                size="lg"
                loading={actionLoading}
                style={{ flex: 1 }}
              />
            ) : isSelectedMealOpen || isOfflineData ? (
              <PillButton
                label={`Reserve ${selectedMeal.charAt(0).toUpperCase() + selectedMeal.slice(1)}`}
                onPress={handleToggleMealReservation}
                variant="accent"
                size="lg"
                loading={actionLoading}
                style={{ flex: 1 }}
              />
            ) : (
              <PillButton
                label="Window Closed"
                onPress={() => Alert.alert(
                  'Cutoff Passed',
                  `Reservation window for ${selectedMeal.toUpperCase()} is currently closed.`
                )}
                variant="dark"
                size="lg"
                style={{ flex: 1, opacity: 0.6 }}
              />
            )}
          </View>
        </View>

        {/* FLOATING-STYLE BOTTOM RESERVATION CARD (Inspired by Stitch) */}
        <View style={[styles.bottomReservationCard, shadows.subtle]}>
          <View style={styles.bottomResHeaderRow}>
            <Text style={styles.bottomResTitle}>Your Reservation</Text>
            <StatusPill
              label={currentStatusInfo.label}
              type={currentStatusInfo.type}
              size="sm"
            />
          </View>
          <View style={styles.bottomResDetailsRow}>
            <View style={styles.bottomResCol}>
              <Text style={styles.bottomResLabel}>Meal</Text>
              <Text style={styles.bottomResValue}>
                {selectedMeal.charAt(0).toUpperCase() + selectedMeal.slice(1)}
              </Text>
            </View>
            <View style={styles.bottomResCol}>
              <Text style={styles.bottomResLabel}>Date</Text>
              <Text style={styles.bottomResValue}>Today</Text>
            </View>
            <View style={styles.bottomResCol}>
              <Text style={styles.bottomResLabel}>Status</Text>
              <Text style={[
                styles.bottomResValue, 
                reservations[selectedMeal] ? styles.statusConfirmedText : styles.statusOpenText
              ]}>
                {reservations[selectedMeal] ? 'Confirmed' : (isSelectedMealOpen ? 'Window Open' : 'Closed')}
              </Text>
            </View>
          </View>
        </View>

        {/* QUICK ACTIONS ROW */}
        <View style={styles.quickActionsContainer}>
          <Text style={styles.quickActionsTitle}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            <TouchableOpacity 
              style={styles.quickActionTile}
              onPress={() => navigation.navigate('Reservation')}
            >
              <Icon name="calendar" size={20} color={colors.accentYellow} />
              <Text style={styles.quickActionLabel}>Schedule</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionTile}
              onPress={() => navigation.navigate('Leaderboard')}
            >
              <Icon name="chart" size={20} color={colors.accentYellow} />
              <Text style={styles.quickActionLabel}>XP Board</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionTile}
              onPress={() => Alert.alert('Notifications', 'All meal reminders are active for your device.')}
            >
              <Icon name="bell" size={20} color={colors.accentYellow} />
              <Text style={styles.quickActionLabel}>Alerts</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* STUDENT BOTTOM NAVIGATION PILL BAR */}
      <View style={[styles.bottomNavContainer, shadows.medium]}>
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => {}}
          accessibilityRole="tab"
          accessibilityState={{ selected: true }}
        >
          <Icon name="utensils" size={18} color={colors.accentYellow} />
          <Text style={[styles.navLabel, styles.navLabelActive]}>Today</Text>
          <View style={styles.navActiveDot} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => navigation.navigate('Reservation')}
          accessibilityRole="tab"
          accessibilityState={{ selected: false }}
        >
          <Icon name="calendar" size={18} color={colors.textOnDarkMuted} />
          <Text style={styles.navLabel}>Reserve</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => navigation.navigate('Leaderboard')}
          accessibilityRole="tab"
          accessibilityState={{ selected: false }}
        >
          <Icon name="chart" size={18} color={colors.textOnDarkMuted} />
          <Text style={styles.navLabel}>Leaderboard</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={logout}
          accessibilityRole="tab"
          accessibilityState={{ selected: false }}
        >
          <Icon name="user" size={18} color={colors.textOnDarkMuted} />
          <Text style={styles.navLabel}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.deepDark, // Dark slate background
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  avatarGreetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  greetingText: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    fontWeight: '600',
  },
  studentNameText: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.3,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  dateSubheaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: spacing.lg,
  },
  todaysMealsTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.5,
  },
  dynamicDateText: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '600',
  },
  xpBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  xpBadgeText: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.accentYellow,
  },
  offlineCachePill: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.error,
  },
  offlineCacheText: {
    fontSize: typography.micro,
    color: colors.error,
    fontWeight: '700',
  },
  mealSelectorRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  // Reminder Card
  reminderCard: {
    backgroundColor: colors.deepDark,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.accentYellow,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reminderTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  reminderDesc: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
  },
  // Main Meal Card
  mainMealCard: {
    backgroundColor: colors.pureSurface, // #F7F8F6
    marginHorizontal: spacing.md,
    marginTop: -spacing.md,
    borderRadius: radius.card, // 28
    padding: spacing.xl,
  },
  mealCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  overviewSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.8,
  },
  mealNameTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  menuItemsContainer: {
    marginTop: spacing.md,
  },
  menuSectionHeader: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  menuItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  menuBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accentYellow,
    marginRight: spacing.sm,
  },
  menuItemText: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.primaryDarkText,
  },
  timingsMetaBox: {
    flexDirection: 'row',
    backgroundColor: colors.inputBackground,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  timingItem: {
    flex: 1,
  },
  timingDivider: {
    width: 1,
    backgroundColor: colors.inputBorder,
    marginHorizontal: spacing.md,
  },
  timingLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    textTransform: 'uppercase',
  },
  timingValue: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.primaryDarkText,
    marginTop: 2,
  },
  ctaRow: {
    marginTop: spacing.lg,
  },
  // Floating Bottom Reservation Card
  bottomReservationCard: {
    backgroundColor: colors.lightSurface,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: radius.card,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.subtleBorderLight,
  },
  bottomResHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  bottomResTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  bottomResDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  bottomResCol: {
    flex: 1,
  },
  bottomResLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    textTransform: 'uppercase',
  },
  bottomResValue: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.primaryDarkText,
    marginTop: 2,
  },
  statusConfirmedText: {
    color: '#808C00',
  },
  statusOpenText: {
    color: colors.secondaryDarkText,
  },
  // Quick Actions
  quickActionsContainer: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
  },
  quickActionsTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    marginBottom: spacing.sm,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionTile: {
    flex: 1,
    backgroundColor: colors.deepDark,
    borderRadius: radius.smallCard,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
    minHeight: 50,
  },
  quickActionLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.textOnDark,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  // Bottom Navigation Bar
  bottomNavContainer: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.deepDark,
    borderRadius: radius.pill,
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  navLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.textOnDarkMuted,
    marginTop: 2,
  },
  navLabelActive: {
    color: colors.accentYellow,
  },
  navActiveDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accentYellow,
    marginTop: 2,
  },
});

export default HomeScreen;
