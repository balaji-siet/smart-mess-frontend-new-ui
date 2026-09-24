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
  RefreshControl
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import CacheService, { CACHE_KEYS } from '../services/CacheService';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

import { saveMenuCache, getMenuCacheByDate } from '../repositories/menuCacheRepository';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp, getTodayDateString, getTomorrowDateString } from '../utils/dateUtils';
import DatePickerField from '../components/DatePickerField';
import DemoBadge from '../components/DemoBadge';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_WEEKLY_MENU } from '../data/demoData';
import { perfLogger } from '../services/performanceLogger';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'MenuManagement'>;

interface Props {
  navigation: NavigationProp;
}

interface MealDetail {
  name: string;
  items: string; // Comma separated for editing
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

const createDemoMenuState = (date: string): MenuState => ({
  date,
  breakfast: { ...DEMO_WEEKLY_MENU.breakfast },
  lunch: { ...DEMO_WEEKLY_MENU.lunch },
  dinner: { ...DEMO_WEEKLY_MENU.dinner },
  special_notice: 'Demo notice: millet sweet is available at lunch for the presentation day.',
  is_published: true
});

const parseItemsArray = (val: any): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(s => String(s).trim()).filter(Boolean);
  if (typeof val === 'string') return val.split(',').map(s => s.trim()).filter(Boolean);
  return [String(val)];
};

const MenuManagementScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  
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
  const [hasCachedData, setHasCachedData] = useState<boolean>(true);
  const [isDemoMenu, setIsDemoMenu] = useState<boolean>(false);

  // Load cached menu data from SQLite for instant offline-first UI rendering
  const loadCachedMenu = async () => {
    try {
      const cached = await getMenuCacheByDate(selectedDate);
      if (cached && cached.payload_json) {
        setMenuState(cached.payload_json);
        setLastSyncTime(cached.updated_at || null);
        setHasCachedData(true);
        setIsDemoMenu(false);
      } else {
        const memoryCached = await CacheService.get<MenuState>(`${CACHE_KEYS.MENU}_${selectedDate}`);
        if (memoryCached) {
          setMenuState(memoryCached);
          setHasCachedData(true);
          setIsDemoMenu(false);
        } else {
          const demoDisplay = getDisplayData<MenuState>(null, createDemoMenuState(selectedDate));
          setMenuState(demoDisplay.data);
          setHasCachedData(demoDisplay.isDemo);
          setIsDemoMenu(demoDisplay.isDemo);
        }
      }
    } catch (e) {
      console.warn('Error loading cached menu from SQLite:', e);
      const demoDisplay = getDisplayData<MenuState>(null, createDemoMenuState(selectedDate));
      setMenuState(demoDisplay.data);
      setHasCachedData(demoDisplay.isDemo);
      setIsDemoMenu(demoDisplay.isDemo);
    }
  };

  const fetchMenu = async (dateStr: string) => {
    perfLogger.start('MenuManagement_fetch');
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedMenu();
      setLoading(false);
      setRefreshing(false);
      perfLogger.end('MenuManagement_fetch', { mode: 'offline' });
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
            status: m.breakfast?.status || 'Available'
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
            status: m.lunch?.status || 'Available'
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
            status: m.dinner?.status || 'Available'
          },
          special_notice: m.special_notice || '',
          is_published: m.is_published ?? true
        };

        setMenuState(freshMenu);
        setIsOfflineMode(false);
        setHasCachedData(true);
        setIsDemoMenu(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        await CacheService.set(`${CACHE_KEYS.MENU}_${dateStr}`, freshMenu);
        await saveMenuCache({
          id: `menu_${dateStr}`,
          menu_date: dateStr,
          meal_type: 'all',
          payload: freshMenu,
        });
        perfLogger.end('MenuManagement_fetch', { status: 'success' });
      } else {
        const demoDisplay = getDisplayData<MenuState>(null, createDemoMenuState(dateStr));
        setMenuState(demoDisplay.data);
        setHasCachedData(demoDisplay.isDemo);
        setIsDemoMenu(demoDisplay.isDemo);
        setIsOfflineMode(false);
        perfLogger.end('MenuManagement_fetch', { status: 'demo' });
      }
    } catch (err) {
      console.warn('Error fetching menu from server, falling back to SQLite cache:', err);
      setIsOfflineMode(true);
      await loadCachedMenu();
      perfLogger.end('MenuManagement_fetch', { status: 'error_fallback' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadCachedMenu().then(() => {
      fetchMenu(selectedDate);
    });
  }, [selectedDate]);

  const handleSave = async (publish: boolean = true) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Action Blocked Offline',
        'This action requires connection to the SMART MESS server.'
      );
      return;
    }

    setSaving(true);
    try {
      if (isDemoMenu) {
        Alert.alert('Demo Data', 'Sample menu data is display-only. Edit a field or load a real menu before publishing.');
        return;
      }

      await ApiService.post(`${apiUrl}/menu`, {
        date: selectedDate,
        breakfast: { ...menuState.breakfast, items: parseItemsArray(menuState.breakfast.items) },
        lunch: { ...menuState.lunch, items: parseItemsArray(menuState.lunch.items) },
        dinner: { ...menuState.dinner, items: parseItemsArray(menuState.dinner.items) },
        special_notice: menuState.special_notice,
        is_published: publish
      });

      // Send in-app notification to students if published
      if (publish) {
        try {
          await ApiService.post(`${apiUrl}/notifications/create`, {
            title: '🍱 Daily Menu Updated!',
            message: `Today's (${selectedDate}) Mess Menu has been published and updated by the Supervisor. Check the menu and reserve your meal!`,
            category: 'Menu Update'
          });
        } catch (notifErr) {
          console.log('Notification trigger skipped');
        }
      }

      await CacheService.set(`${CACHE_KEYS.MENU}_${selectedDate}`, menuState);
      await saveMenuCache({
        id: `menu_${selectedDate}`,
        menu_date: selectedDate,
        meal_type: 'all',
        payload: menuState,
      });

      Alert.alert('Menu Saved!', `Mess menu for ${selectedDate} ${publish ? 'published' : 'saved as draft'} successfully.`);
      fetchMenu(selectedDate);
    } catch (err: any) {
      const errMsg = err.response?.data?.error || 'Failed to save menu.';
      Alert.alert('Error', errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateYesterday = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Action Blocked Offline',
        'This action requires connection to the SMART MESS server.'
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/menu/duplicate-yesterday`, {});
      fetchMenu(selectedDate);
      Alert.alert('Duplicated!', "Successfully copied yesterday's menu for today.");

    } catch (err) {
      Alert.alert('Error', 'Failed to duplicate yesterday menu.');
    } finally {
      setSaving(false);
    }
  };

  const updateMeal = (meal: 'breakfast' | 'lunch' | 'dinner', field: keyof MealDetail, value: any) => {
    setMenuState(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        [field]: value
      }
    }));
    setIsDemoMenu(false);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#edf96b" />
        <Text style={styles.loadingText}>Loading daily menu management...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchMenu(selectedDate)} tintColor="#edf96b" />}
    >
      <AnimatedCard style={styles.headerCard} delay={0}>
        <Text style={styles.welcomeText}>Supervisor Control Panel</Text>
        <View style={styles.titleRow}>
          <Text style={styles.nameText}>Daily Menu Management</Text>
          {isDemoMenu && <DemoBadge label="SAMPLE MENU" />}
        </View>
        <Text style={styles.taglineText}>Create, edit, publish, and manage daily menus for Breakfast, Lunch, & Dinner.</Text>

        {isOfflineMode && (
          <View style={{ marginTop: 10, backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)', padding: 8, borderRadius: 8 }}>
            <Text style={{ color: '#fca5a5', fontSize: 11, fontWeight: '700' }}>
              {hasCachedData 
                ? `📱 Offline – showing last synchronized menu (Last updated: ${formatSyncTimestamp(lastSyncTime)})`
                : '📱 Offline – No previously synchronized menu is available.'}
            </Text>
            <Text style={{ color: '#fca5a5', fontSize: 10, marginTop: 2, fontStyle: 'italic' }}>
              Menu edits are disabled while offline. Reconnect to publish changes.
            </Text>
          </View>
        )}
      </AnimatedCard>


      {/* Date Selector Row */}
      <AnimatedCard style={styles.dateCard} delay={50}>
        <Text style={styles.sectionTitle}>📅 Menu Date Selection</Text>
        <View style={styles.dateRow}>
          <TouchableOpacity
            style={[styles.dateTab, selectedDate === getTodayDateString() && styles.activeDateTab]}
            onPress={() => setSelectedDate(getTodayDateString())}
          >
            <Text style={[styles.dateTabText, selectedDate === getTodayDateString() && styles.activeDateTabText]}>Today</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dateTab, selectedDate === getTomorrowDateString() && styles.activeDateTab]}
            onPress={() => setSelectedDate(getTomorrowDateString())}
          >
            <Text style={[styles.dateTabText, selectedDate === getTomorrowDateString() && styles.activeDateTabText]}>Tomorrow</Text>
          </TouchableOpacity>
        </View>

        <DatePickerField
          label="Target Menu Date"
          value={selectedDate}
          onChange={(canonical) => setSelectedDate(canonical)}
          disabled={isOfflineMode}
        />
      </AnimatedCard>

      {/* Meal Form Cards */}
      {(['breakfast', 'lunch', 'dinner'] as const).map((meal, idx) => {
        const title = meal.charAt(0).toUpperCase() + meal.slice(1);
        const emoji = meal === 'breakfast' ? '🍳' : meal === 'lunch' ? '🍛' : '🍲';
        const data = menuState[meal];

        return (
          <AnimatedCard key={meal} style={styles.mealCard} delay={100 + idx * 50}>
            <View style={styles.mealHeader}>
              <Text style={styles.mealTitle}>{emoji} {title} Menu</Text>
              <View style={styles.vegRow}>
                <Text style={styles.vegLabel}>{data.is_veg ? '🥗 VEG' : '🍗 NON-VEG'}</Text>
                <Switch
                  value={data.is_veg}
                  onValueChange={(val) => updateMeal(meal, 'is_veg', val)}
                  trackColor={{ false: '#f43f5e', true: '#4ade80' }}
                  thumbColor={data.is_veg ? '#edf96b' : '#ffffff'}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Food Items (Comma-Separated)</Text>
              <TextInput
                style={styles.textInput}
                value={data.items}
                onChangeText={(txt) => updateMeal(meal, 'items', txt)}
                placeholder="Idli, Sambar, Coconut Chutney..."
                placeholderTextColor="#64748b"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Description & Preparation Notes</Text>
              <TextInput
                style={[styles.textInput, { height: 60 }]}
                multiline
                value={data.description}
                onChangeText={(txt) => updateMeal(meal, 'description', txt)}
                placeholder="Freshly cooked traditional South Indian recipe..."
                placeholderTextColor="#64748b"
              />
            </View>

            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <Text style={styles.inputLabel}>Calories (kcal)</Text>
                <TextInput
                  style={styles.textInput}
                  value={data.calories}
                  keyboardType="numeric"
                  onChangeText={(txt) => updateMeal(meal, 'calories', txt)}
                  placeholder="350"
                  placeholderTextColor="#64748b"
                />
              </View>

              <View style={styles.halfField}>
                <Text style={styles.inputLabel}>Image URL (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  value={data.image}
                  onChangeText={(txt) => updateMeal(meal, 'image', txt)}
                  placeholder="https://..."
                  placeholderTextColor="#64748b"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Status</Text>
              <View style={styles.statusChipsRow}>
                {(['Available', 'Unavailable', 'Special Menu', 'Festival Menu', 'Holiday'] as const).map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.statusChip, data.status === st && styles.statusChipActive]}
                    onPress={() => updateMeal(meal, 'status', st)}
                  >
                    <Text style={[styles.statusChipText, data.status === st && styles.statusChipTextActive]}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </AnimatedCard>
        );
      })}

      {/* Special Notice Field */}
      <AnimatedCard style={styles.mealCard} delay={250}>
        <Text style={styles.sectionTitle}>📢 Special Day / Festival Notice</Text>
        <TextInput
          style={styles.textInput}
          value={menuState.special_notice}
          onChangeText={(txt) => setMenuState(prev => ({ ...prev, special_notice: txt }))}
          placeholder="e.g. Diwale Special Sweet Feast & Biryani Night!"
          placeholderTextColor="#64748b"
        />
      </AnimatedCard>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        <AnimatedButton style={styles.saveBtn} onPress={() => handleSave(true)} disabled={saving}>
          {saving ? <ActivityIndicator color="#1e2329" /> : <Text style={styles.saveBtnText}>🚀 Publish Menu Instantly</Text>}
        </AnimatedButton>

        <View style={styles.secondaryBtnRow}>
          <TouchableOpacity style={styles.secBtn} onPress={() => handleSave(false)} disabled={saving}>
            <Text style={styles.secBtnText}>💾 Save Draft</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secBtn} onPress={handleDuplicateYesterday} disabled={saving}>
            <Text style={styles.secBtnText}>📋 Duplicate Yesterday</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  contentContainer: { width: '100%', maxWidth: 800, alignSelf: 'center', padding: 24, paddingBottom: 60 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 13 },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 28, padding: 24, marginBottom: 20,
    borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)'
  },
  welcomeText: { fontSize: 12, color: '#64748b', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  nameText: { fontSize: 24, fontWeight: '800', color: '#edf96b', marginTop: 4, marginBottom: 6 },
  taglineText: { fontSize: 13, color: '#94a3b8', lineHeight: 18 },
  dateCard: { backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 24, padding: 20, marginBottom: 20, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#edf96b', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  dateRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  dateTab: { flex: 1, paddingVertical: 10, borderRadius: 14, backgroundColor: 'rgba(15, 23, 42, 0.4)', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)' },
  activeDateTab: { backgroundColor: '#edf96b', borderColor: '#edf96b' },
  dateTabText: { color: '#94a3b8', fontSize: 12, fontWeight: '800' },
  activeDateTabText: { color: '#1e2329' },
  dateInput: { height: 42, backgroundColor: 'rgba(15, 23, 42, 0.5)', borderRadius: 12, paddingHorizontal: 14, color: '#ffffff', fontWeight: '700', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  mealCard: { backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 24, padding: 20, marginBottom: 16, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)' },
  mealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  mealTitle: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
  vegRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vegLabel: { fontSize: 11, fontWeight: '800', color: '#38bdf8' },
  fieldGroup: { marginBottom: 14 },
  inputLabel: { fontSize: 11, color: '#94a3b8', fontWeight: '700', marginBottom: 6 },
  textInput: { height: 42, backgroundColor: 'rgba(15, 23, 42, 0.5)', borderRadius: 12, paddingHorizontal: 12, color: '#ffffff', fontWeight: '700', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  rowFields: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  halfField: { flex: 1 },
  statusChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: 'rgba(15, 23, 42, 0.4)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)' },
  statusChipActive: { backgroundColor: 'rgba(56, 189, 248, 0.2)', borderColor: '#38bdf8' },
  statusChipText: { fontSize: 10, fontWeight: '700', color: '#94a3b8' },
  statusChipTextActive: { color: '#38bdf8' },
  actionsContainer: { gap: 12, marginTop: 10 },
  saveBtn: { backgroundColor: '#edf96b', borderRadius: 20, paddingVertical: 14, alignItems: 'center' },
  saveBtnText: { color: '#1e2329', fontSize: 14, fontWeight: '800' },
  secondaryBtnRow: { flexDirection: 'row', gap: 12 },
  secBtn: { flex: 1, backgroundColor: 'rgba(56, 189, 248, 0.15)', borderRadius: 16, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#38bdf8' },
  secBtnText: { color: '#38bdf8', fontSize: 12, fontWeight: '800' }
});

export default MenuManagementScreen;
