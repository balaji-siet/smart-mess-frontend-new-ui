import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
  RefreshControl,
  Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import CacheService, { CACHE_KEYS } from '../services/CacheService';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { saveMenuCache, getMenuCacheByDate } from '../repositories/menuCacheRepository';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp } from '../utils/dateUtils';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill } from '../components/ui/StatusPill';
import { MealPill } from '../components/ui/MealPill';
import { Icon } from '../components/ui/Icon';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'MenuManagement'>;

interface Props {
  navigation: NavigationProp;
}

interface MealDetail {
  name: string;
  items: string;
  description: string;
  is_veg: boolean;
  category: string;
  prep_notes: string;
  image: string;
  calories: string;
  quantity: string;
  status: 'Available' | 'Unavailable' | 'Special Menu' | 'Festival Menu' | 'Holiday';
}

interface MenuState {
  date: string;
  breakfast: MealDetail;
  lunch: MealDetail;
  dinner: MealDetail;
  special_notice: string;
  is_published: boolean;
}

const DEFAULT_MEAL_DETAIL = (mealName: string): MealDetail => ({
  name: mealName,
  items: mealName === 'Breakfast' ? 'Idli, Sambar, Coconut Chutney, Tea/Coffee' : mealName === 'Lunch' ? 'Steamed Rice, Sambar, Kootu, Rasum, Curd' : 'Wheat Chapati, Mixed Veg Kurma, Rice, Dal',
  description: '',
  is_veg: true,
  category: 'Standard',
  prep_notes: '',
  image: '',
  calories: mealName === 'Breakfast' ? '350' : mealName === 'Lunch' ? '650' : '500',
  quantity: '500',
  status: 'Available'
});

const parseItemsArray = (val: any): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(s => String(s).trim()).filter(Boolean);
  if (typeof val === 'string') return val.split(',').map(s => s.trim()).filter(Boolean);
  return [String(val)];
};

export const MenuManagementScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [activeMealTab, setActiveMealTab] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
  
  const [menuState, setMenuState] = useState<MenuState>({
    date: selectedDate,
    breakfast: DEFAULT_MEAL_DETAIL('Breakfast'),
    lunch: DEFAULT_MEAL_DETAIL('Lunch'),
    dinner: DEFAULT_MEAL_DETAIL('Dinner'),
    special_notice: '',
    is_published: true
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const loadCachedMenu = async () => {
    try {
      const cached = await getMenuCacheByDate(selectedDate);
      if (cached && cached.payload_json) {
        setMenuState(cached.payload_json);
        setLastSyncTime(cached.updated_at || null);
      } else {
        const memoryCached = await CacheService.get<MenuState>(`${CACHE_KEYS.MENU}_${selectedDate}`);
        if (memoryCached) setMenuState(memoryCached);
      }
    } catch (e) {
      console.warn('Error loading cached menu from SQLite:', e);
    }
  };

  const fetchMenu = async (dateStr: string) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedMenu();
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const res = await ApiService.get(`${apiUrl}/menu/date/${dateStr}`);
      if (res.data && res.data.menu) {
        const m = res.data.menu;
        const freshMenu: MenuState = {
          date: dateStr,
          breakfast: {
            name: m.breakfast?.name || 'Breakfast',
            items: Array.isArray(m.breakfast?.items) ? m.breakfast.items.join(', ') : String(m.breakfast?.items || ''),
            description: m.breakfast?.description || '',
            is_veg: m.breakfast?.is_veg ?? true,
            category: m.breakfast?.category || 'Standard',
            prep_notes: m.breakfast?.prep_notes || '',
            image: m.breakfast?.image || '',
            calories: String(m.breakfast?.calories || 350),
            quantity: String(m.breakfast?.quantity || 500),
            status: m.breakfast?.status || 'Available',
          },
          lunch: {
            name: m.lunch?.name || 'Lunch',
            items: Array.isArray(m.lunch?.items) ? m.lunch.items.join(', ') : String(m.lunch?.items || ''),
            description: m.lunch?.description || '',
            is_veg: m.lunch?.is_veg ?? true,
            category: m.lunch?.category || 'Standard',
            prep_notes: m.lunch?.prep_notes || '',
            image: m.lunch?.image || '',
            calories: String(m.lunch?.calories || 650),
            quantity: String(m.lunch?.quantity || 500),
            status: m.lunch?.status || 'Available',
          },
          dinner: {
            name: m.dinner?.name || 'Dinner',
            items: Array.isArray(m.dinner?.items) ? m.dinner.items.join(', ') : String(m.dinner?.items || ''),
            description: m.dinner?.description || '',
            is_veg: m.dinner?.is_veg ?? true,
            category: m.dinner?.category || 'Standard',
            prep_notes: m.dinner?.prep_notes || '',
            image: m.dinner?.image || '',
            calories: String(m.dinner?.calories || 500),
            quantity: String(m.dinner?.quantity || 500),
            status: m.dinner?.status || 'Available',
          },
          special_notice: res.data.menu.special_notice || '',
          is_published: res.data.menu.is_published ?? true,
        };

        setMenuState(freshMenu);
        setIsOfflineMode(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        saveMenuCache({
          id: `menu_${dateStr}`,
          menu_date: dateStr,
          meal_type: 'all',
          payload: freshMenu,
        }).catch(() => {});
      }
    } catch (err) {
      console.warn('Network error loading menu, falling back to cache:', err);
      setIsOfflineMode(true);
      await loadCachedMenu();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchMenu(selectedDate);
    const unsubscribe = networkService.on('change', () => fetchMenu(selectedDate));
    return () => {
      networkService.off('change', fetchMenu);
    };
  }, [selectedDate]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMenu(selectedDate);
  };

  const handleUpdateMeal = (meal: 'breakfast' | 'lunch' | 'dinner', field: keyof MealDetail, value: any) => {
    setMenuState(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        [field]: value
      }
    }));
  };

  const handleSaveMenu = async (published: boolean = true) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert('Offline Mode', 'This action requires connection to the SMART MESS server.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        date: selectedDate,
        breakfast: {
          ...menuState.breakfast,
          items: parseItemsArray(menuState.breakfast.items),
          calories: Number(menuState.breakfast.calories) || 350,
          quantity: Number(menuState.breakfast.quantity) || 500,
        },
        lunch: {
          ...menuState.lunch,
          items: parseItemsArray(menuState.lunch.items),
          calories: Number(menuState.lunch.calories) || 650,
          quantity: Number(menuState.lunch.quantity) || 500,
        },
        dinner: {
          ...menuState.dinner,
          items: parseItemsArray(menuState.dinner.items),
          calories: Number(menuState.dinner.calories) || 500,
          quantity: Number(menuState.dinner.quantity) || 500,
        },
        special_notice: menuState.special_notice,
        is_published: published,
      };

      await ApiService.post(`${apiUrl}/menu`, payload);
      Alert.alert('Success', `Menu ${published ? 'published' : 'saved as draft'} successfully.`);
      fetchMenu(selectedDate);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to save menu.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateToTomorrow = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert('Offline Mode', 'This action requires connection to the SMART MESS server.');
      return;
    }

    const tomorrow = new Date(selectedDate);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    setSaving(true);
    try {
      const payload = {
        date: tomorrowStr,
        breakfast: {
          ...menuState.breakfast,
          items: parseItemsArray(menuState.breakfast.items),
          calories: Number(menuState.breakfast.calories) || 350,
          quantity: Number(menuState.breakfast.quantity) || 500,
        },
        lunch: {
          ...menuState.lunch,
          items: parseItemsArray(menuState.lunch.items),
          calories: Number(menuState.lunch.calories) || 650,
          quantity: Number(menuState.lunch.quantity) || 500,
        },
        dinner: {
          ...menuState.dinner,
          items: parseItemsArray(menuState.dinner.items),
          calories: Number(menuState.dinner.calories) || 500,
          quantity: Number(menuState.dinner.quantity) || 500,
        },
        special_notice: menuState.special_notice,
        is_published: true,
      };

      await ApiService.post(`${apiUrl}/menu`, payload);
      Alert.alert('Success', `Menu duplicated to tomorrow (${tomorrowStr}).`);
      setSelectedDate(tomorrowStr);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to duplicate menu.');
    } finally {
      setSaving(false);
    }
  };

  const changeDateByDays = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const currentMeal = menuState[activeMealTab];

  return (
    <View style={styles.screenWrapper}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentYellow}
          />
        }
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <View style={styles.topMetaRow}>
            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>MENU MANAGER</Text>
            </View>
            <StatusPill
              label={menuState.is_published ? 'PUBLISHED' : 'DRAFT'}
              type={menuState.is_published ? 'reserved' : 'pending'}
              size="sm"
            />
          </View>

          <Text style={styles.headerTitle}>Menu Setup</Text>
          <Text style={styles.headerSubtitle}>
            Configure scheduled breakfast, lunch, and dinner offerings
          </Text>

          {/* OFFLINE STATUS PILL */}
          {isOfflineMode && (
            <View style={styles.offlineNotice}>
              <Text style={styles.offlineNoticeText}>
                OFFLINE READ-ONLY • Cached ({formatSyncTimestamp(lastSyncTime)})
              </Text>
            </View>
          )}

          {/* DATE SELECTOR ROW */}
          <View style={styles.dateSelectorRow}>
            <TouchableOpacity
              style={styles.dateNavBtn}
              onPress={() => changeDateByDays(-1)}
              accessibilityRole="button"
              accessibilityLabel="Previous Day"
            >
              <Text style={styles.dateNavBtnText}>◀ Prev</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dateTodayBtn}
              onPress={() => setSelectedDate(new Date().toISOString().split('T')[0])}
            >
              <Text style={styles.dateTodayText}>📅 {selectedDate}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dateNavBtn}
              onPress={() => changeDateByDays(1)}
              accessibilityRole="button"
              accessibilityLabel="Next Day"
            >
              <Text style={styles.dateNavBtnText}>Next ▶</Text>
            </TouchableOpacity>
          </View>

          {/* MEAL PILLS SELECTOR */}
          <View style={styles.mealSelectorRow}>
            <MealPill
              label="Breakfast"
              isSelected={activeMealTab === 'breakfast'}
              onPress={() => setActiveMealTab('breakfast')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Lunch"
              isSelected={activeMealTab === 'lunch'}
              onPress={() => setActiveMealTab('lunch')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Dinner"
              isSelected={activeMealTab === 'dinner'}
              onPress={() => setActiveMealTab('dinner')}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {/* ACTIVE MEAL EDITOR CARD (Radius 28, Pure Surface) */}
        <View style={styles.mainContent}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colors.accentYellow} />
              <Text style={styles.loadingText}>Loading menu details...</Text>
            </View>
          ) : (
            <View style={[styles.editorCard, shadows.medium]}>
              <View style={styles.editorCardHeader}>
                <View>
                  <Text style={styles.editorSupertitle}>CONFIGURING SLOT</Text>
                  <Text style={styles.editorTitle}>
                    {activeMealTab.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.vegSwitchRow}>
                  <Text style={styles.vegLabel}>{currentMeal.is_veg ? 'VEG' : 'NON-VEG'}</Text>
                  <Switch
                    value={currentMeal.is_veg}
                    onValueChange={(val) => handleUpdateMeal(activeMealTab, 'is_veg', val)}
                    trackColor={{ false: colors.inputBorder, true: colors.accentYellow }}
                    thumbColor={currentMeal.is_veg ? colors.primaryDarkText : '#889299'}
                  />
                </View>
              </View>

              {/* Items List (Comma separated) */}
              <Text style={styles.fieldLabel}>Scheduled Dishes (comma separated)</Text>
              <TextInput
                style={[styles.roundedInput, { minHeight: 70, textAlignVertical: 'top', paddingTop: spacing.sm }]}
                multiline
                value={currentMeal.items}
                onChangeText={(val) => handleUpdateMeal(activeMealTab, 'items', val)}
                placeholder="e.g. Veg Dum Biryani, Onion Raita, Fresh Fruit"
                placeholderTextColor="#9EA6AB"
              />

              {/* Quantity and Calories Row */}
              <View style={styles.metaFieldsRow}>
                <View style={{ flex: 1, marginRight: spacing.xs }}>
                  <Text style={styles.fieldLabel}>Target Portions</Text>
                  <TextInput
                    style={styles.roundedInput}
                    keyboardType="number-pad"
                    value={currentMeal.quantity}
                    onChangeText={(val) => handleUpdateMeal(activeMealTab, 'quantity', val)}
                    placeholder="500"
                    placeholderTextColor="#9EA6AB"
                  />
                </View>

                <View style={{ flex: 1, marginLeft: spacing.xs }}>
                  <Text style={styles.fieldLabel}>Calories (kcal)</Text>
                  <TextInput
                    style={styles.roundedInput}
                    keyboardType="number-pad"
                    value={currentMeal.calories}
                    onChangeText={(val) => handleUpdateMeal(activeMealTab, 'calories', val)}
                    placeholder="650"
                    placeholderTextColor="#9EA6AB"
                  />
                </View>
              </View>

              {/* Chef / Prep Notes */}
              <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Chef Preparation Notes</Text>
              <TextInput
                style={styles.roundedInput}
                value={currentMeal.prep_notes}
                onChangeText={(val) => handleUpdateMeal(activeMealTab, 'prep_notes', val)}
                placeholder="e.g. Mild spice level, gluten-free option on counter"
                placeholderTextColor="#9EA6AB"
              />

              {/* Notice Banner */}
              <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Special Announcement</Text>
              <TextInput
                style={styles.roundedInput}
                value={menuState.special_notice}
                onChangeText={(val) => setMenuState(prev => ({ ...prev, special_notice: val }))}
                placeholder="e.g. Festival sweet served with lunch"
                placeholderTextColor="#9EA6AB"
              />

              {/* ACTION BUTTONS */}
              <View style={styles.actionsContainer}>
                <PillButton
                  label="SAVE & PUBLISH MENU"
                  onPress={() => handleSaveMenu(true)}
                  variant="accent"
                  size="lg"
                  loading={saving}
                />

                <View style={styles.secondaryActionsRow}>
                  <PillButton
                    label="Duplicate Tomorrow"
                    onPress={handleDuplicateToTomorrow}
                    variant="dark"
                    size="sm"
                    style={{ flex: 1, marginRight: spacing.xs }}
                  />
                  <PillButton
                    label="Save Draft"
                    onPress={() => handleSaveMenu(false)}
                    variant="dark"
                    size="sm"
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.deepDark,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: spacing.xxl,
  },
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  topMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  badgePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  badgePillText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.accentYellow,
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  offlineNotice: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.error,
    alignSelf: 'flex-start',
  },
  offlineNoticeText: {
    fontSize: typography.micro,
    color: colors.error,
    fontWeight: '700',
  },
  dateSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  dateNavBtn: {
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
  },
  dateNavBtnText: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  dateTodayBtn: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.lg,
  },
  dateTodayText: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.accentYellow,
  },
  mealSelectorRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  loadingBox: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textOnDarkMuted,
    fontSize: typography.caption,
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  editorCard: {
    backgroundColor: colors.pureSurface, // #F7F8F6
    borderRadius: radius.card, // 28
    padding: spacing.xl,
  },
  editorCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  editorSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.5,
  },
  editorTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  vegSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vegLabel: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.primaryDarkText,
    marginRight: spacing.xs,
  },
  fieldLabel: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.primaryDarkText,
    marginBottom: spacing.xs,
  },
  roundedInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.primaryDarkText,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  metaFieldsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  actionsContainer: {
    marginTop: spacing.xl,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
});

export default MenuManagementScreen;
