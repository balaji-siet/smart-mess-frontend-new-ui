import { safeHaptics } from "../utils/haptics";
import { GlassCard } from "../components/GlassCard";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { GoldButton } from "../components/GoldButton";
import { LiquidSegmentedTabs, HoldToDeletePill, MagneticSavePill, LiquidStepperPill } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState, useEffect } from "react";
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
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import ApiService, { isQaBuild } from "../services/ApiService";
import CacheService, { CACHE_KEYS } from "../services/CacheService";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../navigation/AppNavigator";

import { saveMenuCache, getMenuCacheByDate } from "../repositories/menuCacheRepository";
import { networkService, NetworkState } from "../services/networkService";
import { formatSyncTimestamp } from "../utils/dateUtils";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "MenuManagement">;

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
  status: "Available" | "Unavailable" | "Special Menu" | "Festival Menu" | "Holiday";
}

interface MenuState {
  date: string;
  breakfast: MealDetail;
  lunch: MealDetail;
  snacks: MealDetail;
  dinner: MealDetail;
  special_notice: string;
  is_published: boolean;
}

const DEFAULT_MEAL_DETAIL = (mealName: string): MealDetail => ({
  name: mealName,
  items: mealName === "Breakfast"
    ? "Idli, Sambar, Coconut Chutney, Tea/Coffee"
    : mealName === "Lunch"
    ? "Steamed Rice, Sambar, Kootu, Rasam, Curd"
    : mealName === "Snacks"
    ? "Tea/Coffee, Samosa, Biscuits"
    : "Wheat Chapati, Mixed Veg Kurma, Rice, Dal",
  description: mealName === "Snacks" ? "Evening refreshment served with tea or coffee." : "Freshly cooked traditional South Indian recipe...",
  is_veg: true,
  category: mealName === "Snacks" ? "Evening Refreshment" : "Standard",
  prep_notes: "",
  image: "",
  calories: mealName === "Breakfast" ? "350" : mealName === "Lunch" ? "650" : mealName === "Snacks" ? "250" : "500",
  quantity: "500",
  status: "Available"
});

const parseItemsArray = (val: any): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(s => String(s).trim()).filter(Boolean);
  if (typeof val === "string") return val.split(",").map(s => s.trim()).filter(Boolean);
  return [String(val)];
};

const MenuManagementScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const { isDark, colors } = useTheme();
  const darkGlassPill = isDark
    ? { backgroundColor: "rgba(16, 14, 13, 0.78)", borderColor: "rgba(255, 255, 255, 0.16)", borderWidth: 1 }
    : undefined;
  const darkHeading = isDark ? { color: "#FF9E57" } : undefined;
  const darkText = isDark ? { color: "#FFFFFF" } : undefined;
  const darkSubtext = isDark ? { color: "#E7E5E4" } : undefined;
  const insets = useSafeAreaInsets();
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);

  const [menuState, setMenuState] = useState<MenuState>({
    date: selectedDate,
    breakfast: DEFAULT_MEAL_DETAIL("Breakfast"),
    lunch: DEFAULT_MEAL_DETAIL("Lunch"),
    snacks: DEFAULT_MEAL_DETAIL("Snacks"),
    dinner: DEFAULT_MEAL_DETAIL("Dinner"),
    special_notice: "",
    is_published: true
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [hasCachedData, setHasCachedData] = useState<boolean>(true);
  const [presetBookmarked, setPresetBookmarked] = useState<boolean>(false);
  const [portionHeadcount, setPortionHeadcount] = useState<number>(250);

  // Load cached menu data from SQLite for instant offline-first UI rendering
  const loadCachedMenu = async () => {
    try {
      const cached = await getMenuCacheByDate(selectedDate);
      if (cached && cached.payload_json) {
        setMenuState(cached.payload_json);
        setLastSyncTime(cached.updated_at || null);
        setHasCachedData(true);
      } else {
        const memoryCached = await CacheService.get<MenuState>(`${CACHE_KEYS.MENU}_${selectedDate}`);
        if (memoryCached) {
          setMenuState(memoryCached);
          setHasCachedData(true);
        } else {
          setHasCachedData(false);
        }
      }
    } catch (e) {
      console.warn("Error loading cached menu from SQLite:", e);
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
            name: m.breakfast?.name || "Breakfast",
            items: Array.isArray(m.breakfast?.items) ? m.breakfast.items.join(", ") : String(m.breakfast?.items || ""),
            description: m.breakfast?.description || "Freshly cooked traditional South Indian recipe...",
            is_veg: m.breakfast?.is_veg ?? true,
            category: m.breakfast?.category || "Standard",
            prep_notes: m.breakfast?.prep_notes || "",
            image: m.breakfast?.image || "",
            calories: String(m.breakfast?.calories || 350),
            quantity: String(m.breakfast?.quantity || 500),
            status: m.breakfast?.status || "Available"
          },
          lunch: {
            name: m.lunch?.name || "Lunch",
            items: Array.isArray(m.lunch?.items) ? m.lunch.items.join(", ") : String(m.lunch?.items || ""),
            description: m.lunch?.description || "Freshly cooked traditional South Indian recipe...",
            is_veg: m.lunch?.is_veg ?? true,
            category: m.lunch?.category || "Standard",
            prep_notes: m.lunch?.prep_notes || "",
            image: m.lunch?.image || "",
            calories: String(m.lunch?.calories || 650),
            quantity: String(m.lunch?.quantity || 500),
            status: m.lunch?.status || "Available"
          },
          snacks: {
            name: m.snacks?.name || "Snacks",
            items: Array.isArray(m.snacks?.items) ? m.snacks.items.join(", ") : String(m.snacks?.items || "Tea/Coffee, Samosa, Biscuits"),
            description: m.snacks?.description || "Evening refreshment served with tea or coffee.",
            is_veg: m.snacks?.is_veg ?? true,
            category: m.snacks?.category || "Evening Refreshment",
            prep_notes: m.snacks?.prep_notes || "",
            image: m.snacks?.image || "",
            calories: String(m.snacks?.calories || 250),
            quantity: String(m.snacks?.quantity || 500),
            status: m.snacks?.status || "Available"
          },
          dinner: {
            name: m.dinner?.name || "Dinner",
            items: Array.isArray(m.dinner?.items) ? m.dinner.items.join(", ") : String(m.dinner?.items || ""),
            description: m.dinner?.description || "Freshly cooked traditional South Indian recipe...",
            is_veg: m.dinner?.is_veg ?? true,
            category: m.dinner?.category || "Standard",
            prep_notes: m.dinner?.prep_notes || "",
            image: m.dinner?.image || "",
            calories: String(m.dinner?.calories || 500),
            quantity: String(m.dinner?.quantity || 500),
            status: m.dinner?.status || "Available"
          },
          special_notice: m.special_notice || "",
          is_published: m.is_published ?? true
        };

        setMenuState(freshMenu);
        setIsOfflineMode(false);
        setHasCachedData(true);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        await CacheService.set(`${CACHE_KEYS.MENU}_${dateStr}`, freshMenu);
        await saveMenuCache({
          id: `menu_${dateStr}`,
          menu_date: dateStr,
          meal_type: "all",
          payload: freshMenu,
        });
      }
    } catch (err) {
      console.warn("Error fetching menu from server, falling back to SQLite cache:", err);
      setIsOfflineMode(true);
      await loadCachedMenu();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchMenu(selectedDate);
  };

  useEffect(() => {
    loadCachedMenu().catch(() => {});
    fetchMenu(selectedDate);
  }, [selectedDate]);

  const handleSave = async (publish: boolean = true) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Action Blocked Offline",
        "This action requires connection to the SMART MESS server."
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/menu`, {
        date: selectedDate,
        breakfast: { ...menuState.breakfast, items: parseItemsArray(menuState.breakfast.items) },
        lunch: { ...menuState.lunch, items: parseItemsArray(menuState.lunch.items) },
        snacks: { ...menuState.snacks, items: parseItemsArray(menuState.snacks.items) },
        dinner: { ...menuState.dinner, items: parseItemsArray(menuState.dinner.items) },
        special_notice: menuState.special_notice,
        is_published: publish
      });

      // Send in-app notification to students if published
      if (publish) {
        try {
          await ApiService.post(`${apiUrl}/notifications/create`, {
            title: "🍱 Daily Menu Updated!",
            message: `Today's (${selectedDate}) Mess Menu has been published and updated by the Supervisor. Check the menu and reserve your meal!`,
            category: "Menu Update"
          });
        } catch (notifErr) {
          console.log("Notification trigger skipped");
        }
      }

      await CacheService.set(`${CACHE_KEYS.MENU}_${selectedDate}`, menuState);
      await saveMenuCache({
        id: `menu_${selectedDate}`,
        menu_date: selectedDate,
        meal_type: "all",
        payload: menuState,
      });

      Alert.alert("Menu Saved!", `Mess menu for ${selectedDate} ${publish ? "published" : "saved as draft"} successfully.`);
      fetchMenu(selectedDate);
    } catch (err: any) {
      const errMsg = err.response?.data?.error || "Failed to save menu.";
      Alert.alert("Error", errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateYesterday = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Action Blocked Offline",
        "This action requires connection to the SMART MESS server."
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/menu/duplicate-yesterday`, {});
      fetchMenu(selectedDate);
      Alert.alert("Duplicated!", "Successfully copied yesterday's menu for today.");
    } catch (err) {
      Alert.alert("Error", "Failed to duplicate yesterday menu.");
    } finally {
      setSaving(false);
    }
  };

  const updateMeal = (meal: "breakfast" | "lunch" | "snacks" | "dinner", field: keyof MealDetail, value: any) => {
    setMenuState(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        [field]: value
      }
    }));
  };

  const todayStr = new Date().toISOString().split("T")[0];
  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split("T")[0];

  if (loading) {
    return (
      <GlassBackground style={styles.container}>
        <SafeAreaView style={styles.loadingContainer} edges={["top", "left", "right"]}>
          <ActivityIndicator size="large" color={smartMessGlassTheme.colors.warmOrange} />
          <Text style={styles.loadingText}>Loading daily menu management...</Text>
        </SafeAreaView>
      </GlassBackground>
    );
  }

  return (
    <GlassBackground style={styles.container}>
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
    <ScrollView
      style={[styles.container, { backgroundColor: "transparent" }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: Math.max(110, insets.bottom + 110) },
      ]}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
      nestedScrollEnabled={true}
      decelerationRate="normal"
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={smartMessGlassTheme.colors.warmOrange}
        />
      }
      showsVerticalScrollIndicator={false}
      removeClippedSubviews={true}
    >
      {/* Top Navigation Row */}
      <View style={styles.navBar}>
        <View style={styles.navLeft}>
          <TouchableOpacity
            style={[styles.navCircleBtn, darkGlassPill]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Back to Supervisor Dashboard"
          >
            <Text style={[styles.navArrowText, darkText]}>‹</Text>
          </TouchableOpacity>

          <View style={styles.navTitleRow}>
            <Text style={[styles.navTitleText, darkText]} numberOfLines={1}>Daily Menu</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.navCircleBtn}
          onPress={() => fetchMenu(selectedDate)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Refresh daily menu"
        >
          <Text style={[styles.navDotsText, darkText]}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* 1. Floating Hero Control Panel Card */}
      <GlassCard strong style={styles.heroCard}>
        {isOfflineMode && (
          <View style={styles.heroBadgeRow}>
            <View style={[styles.syncedPill, darkGlassPill]}>
              <View style={[styles.syncedDot, { backgroundColor: "#D13B1C" }]} />
              <Text style={[styles.syncedText, { color: "#D13B1C" }]}>
                Offline
              </Text>
            </View>
          </View>
        )}

        <Text style={[styles.mainTitle, darkHeading]}>Daily Menu Management</Text>
        <Text style={[styles.mainSubTitle, darkSubtext]}>
          Create, edit, publish, and manage daily menus for Breakfast, Lunch, Snacks & Dinner.
        </Text>

        {isOfflineMode && (
          <View style={styles.offlineBox}>
            <Text style={styles.offlineBoxTitle}>
              {hasCachedData
                ? `📱 Offline – showing last synchronized menu (Last updated: ${formatSyncTimestamp(lastSyncTime)})`
                : "📱 Offline – No previously synchronized menu is available."}
            </Text>
            <Text style={styles.offlineBoxSub}>
              Menu edits are disabled while offline. Reconnect to publish changes.
            </Text>
          </View>
        )}
      </GlassCard>

      {/* Menu Date Selection Card */}
      <GlassCard style={styles.dateCard}>
        <View style={styles.dateCardHeader}>
          <Text style={styles.dateCardIcon}>📅</Text>
          <Text style={styles.dateCardTitle}>MENU DATE SELECTION</Text>
        </View>

        <LiquidSegmentedTabs
          tabs={[
            { key: todayStr, label: "Today" },
            { key: tomorrowStr, label: "Tomorrow" },
          ]}
          activeKey={selectedDate === tomorrowStr ? tomorrowStr : todayStr}
          onChange={(key) => {
            safeHaptics.selection();
            setSelectedDate(key);
          }}
          accessibilityLabel="Select menu date"
          style={{ marginBottom: 12 }}
        />

        <View style={[styles.dateInputWrap, darkGlassPill]}>
          <TextInput
            style={[styles.dateInputField, darkText]}
            value={selectedDate}
            onChangeText={setSelectedDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Custom menu date in YYYY-MM-DD format"
          />
          <Text style={styles.dateRightCalIcon}>📅</Text>
        </View>
      </GlassCard>

      {/* Meal Form Cards */}
      {(["breakfast", "lunch", "snacks", "dinner"] as const).map((meal) => {
        const title = meal.charAt(0).toUpperCase() + meal.slice(1);
        const emoji = meal === "breakfast" ? "🍳" : meal === "lunch" ? "🍛" : meal === "snacks" ? "🥪" : "🍲";
        const iconBg =
          meal === "breakfast"
            ? "rgba(232, 83, 30, 0.14)"
            : meal === "lunch"
            ? "rgba(21, 128, 61, 0.12)"
            : meal === "snacks"
            ? "rgba(255, 158, 87, 0.18)"
            : "rgba(36, 36, 38, 0.10)";
        const data = menuState[meal];

        return (
          <GlassCard key={meal} style={styles.mealCard}>
            {/* Meal Header */}
            <View style={styles.mealHeader}>
              <View style={styles.mealHeaderLeft}>
                <View style={styles.mealIconBox}>
                  <Text style={styles.mealEmoji}>{emoji}</Text>
                </View>
                <Text style={[styles.mealTitle, darkHeading]}>{title} Menu</Text>
              </View>

              <View style={styles.mealHeaderRight}>
                <View
                  style={[
                    styles.vegBadge,
                    {
                      backgroundColor: data.is_veg
                        ? "rgba(21, 128, 61, 0.12)"
                        : "rgba(209, 59, 28, 0.12)",
                      borderColor: data.is_veg
                        ? "rgba(21, 128, 61, 0.30)"
                        : "rgba(209, 59, 28, 0.30)",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.vegDot,
                      {
                        backgroundColor: data.is_veg
                          ? "#15803D"
                          : "#D13B1C",
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.vegBadgeText,
                      {
                        color: data.is_veg
                          ? "#15803D"
                          : "#D13B1C",
                      },
                    ]}
                  >
                    {data.is_veg ? "VEG" : "NON-VEG"}
                  </Text>
                </View>
                <View style={styles.switchContainer}>
                  <Switch
                    value={data.is_veg}
                    onValueChange={(val) => updateMeal(meal, "is_veg", val)}
                    trackColor={{ false: "rgba(209, 59, 28, 0.25)", true: "rgba(21, 128, 61, 0.35)" }}
                    thumbColor={data.is_veg ? "#15803D" : "#D13B1C"}
                    accessibilityLabel={`Toggle vegetarian status for ${title}`}
                    style={Platform.OS === "ios" ? { transform: [{ scale: 0.85 }] } : {}}
                  />
                </View>
              </View>
            </View>

            {/* Food Items */}
            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>FOOD ITEMS (COMMA-SEPARATED)</Text>
              <TextInput
                style={[styles.whiteInput, darkGlassPill, darkText]}
                value={data.items}
                onChangeText={(txt) => updateMeal(meal, "items", txt)}
                placeholder="Idli, Sambar, Coconut Chutney, Tea/Coffee"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={`${title} food items`}
              />
            </View>

            {/* Description & Preparation Notes */}
            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>DESCRIPTION & PREPARATION NOTES</Text>
              <TextInput
                style={[styles.darkTextarea, darkGlassPill, darkText]}
                multiline
                numberOfLines={2}
                value={data.description}
                onChangeText={(txt) => updateMeal(meal, "description", txt)}
                placeholder="Freshly cooked traditional South Indian recipe..."
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={`${title} description and preparation notes`}
              />
            </View>

            {/* Calories & Image URL Row */}
            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>CALORIES (KCAL)</Text>
                <TextInput
                  style={[styles.whiteInput, styles.tabularInput, darkGlassPill, darkText]}
                  value={data.calories}
                  keyboardType="numeric"
                  onChangeText={(txt) => updateMeal(meal, "calories", txt)}
                  placeholder="350"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={`${title} calories in kcal`}
                />
              </View>

              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>IMAGE URL (OPTIONAL)</Text>
                <TextInput
                  style={[styles.whiteInput, darkGlassPill, darkText]}
                  value={data.image}
                  onChangeText={(txt) => updateMeal(meal, "image", txt)}
                  placeholder="https://..."
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  accessibilityLabel={`${title} optional image URL`}
                />
              </View>
            </View>

            {/* Status Chips */}
            <View style={styles.statusSection}>
              <Text style={styles.fieldLabel}>STATUS</Text>
              <View style={styles.statusChipsWrap}>
                {(["Available", "Unavailable", "Special Menu", "Festival Menu", "Holiday"] as const).map((st) => {
                  const isActive = data.status === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.statusChip, darkGlassPill, isActive && styles.statusChipActive]}
                      onPress={() => updateMeal(meal, "status", st)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Set ${title} status to ${st}`}
                      accessibilityState={{ selected: isActive }}
                    >
                      {isActive && <View style={styles.chipActiveDot} />}
                      <Text style={[styles.statusChipText, isActive && styles.statusChipTextActive]}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </GlassCard>
        );
      })}

      {/* Special Day / Festival Notice Card */}
      <GlassCard style={styles.noticeCard}>
        <View style={styles.noticeHeader}>
          <Text style={styles.noticeIcon}>🚩</Text>
          <Text style={styles.noticeTitle}>SPECIAL DAY / FESTIVAL NOTICE</Text>
        </View>
        <TextInput
          style={styles.whiteInput}
          value={menuState.special_notice}
          onChangeText={(txt) => setMenuState(prev => ({ ...prev, special_notice: txt }))}
          placeholder="e.g. Diwali Special Sweet Feast & Biryani"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Special day or festival notice"
        />
      </GlassCard>

      {/* Action Buttons Card */}
      <GlassCard style={styles.actionsCard}>
        <GoldButton
          title="🚀  Publish Menu Instantly"
          onPress={() => handleSave(true)}
          loading={saving}
          disabled={saving}
          variant="primary"
          accessibilityLabel="Publish Menu Instantly"
          style={{ minHeight: 54, borderRadius: 9999 }}
        />

        {/* Secondary Buttons Row */}
        <View style={styles.secondaryRow}>
          <GoldButton
            title={isQaBuild() ? "🔒 Save Draft (Disabled)" : "💾  Save Draft"}
            onPress={() => handleSave(false)}
            disabled={saving || isQaBuild()}
            variant="secondary"
            accessibilityLabel="Save Draft"
            style={{ flex: 1, minHeight: 48, borderRadius: 9999 }}
          />

          <GoldButton
            title={isQaBuild() ? "🔒 Duplicate (Disabled)" : "📋  Duplicate Yesterday"}
            onPress={handleDuplicateYesterday}
            disabled={saving || isQaBuild()}
            variant="secondary"
            accessibilityLabel="Duplicate Yesterday"
            style={{ flex: 1, minHeight: 48, borderRadius: 9999 }}
          />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginTop: 12, marginBottom: 4 }}>
          <LiquidStepperPill
            value={portionHeadcount}
            onChange={(next) => setPortionHeadcount(next)}
            min={50}
            max={1000}
            step={25}
            label="Portions"
            accessibilityLabel="Adjust planned portion headcount"
          />
          <MagneticSavePill
            saved={presetBookmarked}
            onToggle={(next) => {
              setPresetBookmarked(next);
              safeHaptics.selection();
            }}
            label="Save Draft"
            savedLabel="Draft Saved"
            collectionLabel={selectedDate}
          />
        </View>

        <HoldToDeletePill
          label="Hold to Reset Draft Edits"
          holdingLabel="Keep Holding to Reset…"
          confirmedLabel="✓ Reset to Defaults"
          onDeleteConfirm={() => {
            setMenuState({
              date: selectedDate,
              breakfast: DEFAULT_MEAL_DETAIL("Breakfast"),
              lunch: DEFAULT_MEAL_DETAIL("Lunch"),
              snacks: DEFAULT_MEAL_DETAIL("Snacks"),
              dinner: DEFAULT_MEAL_DETAIL("Dinner"),
              special_notice: "",
              is_published: true,
            });
          }}
          disabled={saving}
          style={{ marginTop: 4 }}
        />
      </GlassCard>

      <View style={{ height: 40 }} />

    </ScrollView>
    <GlassBottomNav role="supervisor" activeRoute="MenuManagement" navigation={navigation} />
    </SafeAreaView>
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  safeArea: {
    flex: 1,
  },
  contentContainer: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "transparent",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    marginTop: 12,
    fontSize: 13,
    fontWeight: "600",
  },

  // Nav Bar
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  navLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  navCircleBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 3,
  },
  navArrowText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
    fontWeight: "700",
  },
  navDotsText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 18,
    fontWeight: "800",
  },
  navTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    paddingHorizontal: 4,
  },
  navAccentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E8531E",
    marginRight: 8,
    shadowColor: "#E8531E",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 6,
    elevation: 3,
  },
  navTitleText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    flexShrink: 1,
  },

  // Hero Control Panel Card
  heroCard: {
    padding: 20,
    marginBottom: 16,
  },
  heroBadgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  badgePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  accentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8531E",
    marginRight: 6,
  },
  badgeText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  syncedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "transparent",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  syncedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  syncedText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
  },
  mainTitle: {
    fontFamily: "sans-serif",
    fontSize: 22,
    fontWeight: "700",
    color: "#1A1918",
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  mainSubTitle: {
    fontFamily: "sans-serif",
    fontSize: 14,
    color: "#1A1918",
    lineHeight: 20,
  },
  offlineBox: {
    marginTop: 10,
    backgroundColor: "transparent",
    borderWidth: 0,
    padding: 12,
    borderRadius: 14,
  },
  offlineBoxTitle: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 12,
    fontWeight: "700",
  },
  offlineBoxSub: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 11,
    marginTop: 2,
    fontStyle: "italic",
  },

  // Date Selection Card
  dateCard: {
    padding: 18,
    marginBottom: 18,
  },
  dateCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  dateCardIcon: {
    fontFamily: "sans-serif",
    fontSize: 14,
    marginRight: 8,
  },
  dateCardTitle: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "800",
    color: "#E8531E",
    letterSpacing: 0.6,
  },
  dateInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 9999,
    minHeight: 52,
    paddingHorizontal: 18,
  },
  dateInputField: {
    fontFamily: "sans-serif",
    flex: 1,
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  dateRightCalIcon: {
    fontFamily: "sans-serif",
    fontSize: 16,
  },

  // Meal Cards
  mealCard: {
    padding: 18,
    marginBottom: 18,
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 36,
    marginBottom: 16,
  },
  mealHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  mealIconBox: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  mealEmoji: {
    fontFamily: "sans-serif",
    fontSize: 16,
  },
  mealTitle: {
    fontFamily: "sans-serif",
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
  },
  mealHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  vegBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: 8,
  },
  vegDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  vegBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 9,
    lineHeight: 12,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  switchContainer: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },

  // Fields
  inputGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#6A6663",
    fontWeight: "800",
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  whiteInput: {
    fontFamily: "sans-serif",
    minHeight: 52,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderRadius: 9999,
    paddingHorizontal: 18,
    color: "#1A1918",
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "500",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  tabularInput: {
    fontVariant: ["tabular-nums"],
  },
  darkTextarea: {
    fontFamily: "sans-serif",
    minHeight: 72,
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "400",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    textAlignVertical: "top",
  },
  twoColRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  halfCol: {
    flex: 1,
  },

  // Status section
  statusSection: {
    marginTop: 2,
  },
  statusChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9999,
    backgroundColor: "transparent",
    borderWidth: 0,
  },
  statusChipActive: {
    borderColor: "rgba(232, 83, 30, 0.28)",
    backgroundColor: "rgba(252, 213, 190, 0.72)",
  },
  chipActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8531E",
    marginRight: 6,
  },
  statusChipText: {
    fontFamily: "sans-serif",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "600",
    color: "#524E4B",
  },
  statusChipTextActive: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontWeight: "700",
  },

  // Notice Card
  noticeCard: {
    padding: 18,
    marginBottom: 20,
  },
  noticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  noticeIcon: {
    fontFamily: "sans-serif",
    fontSize: 13,
    marginRight: 8,
  },
  noticeTitle: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#E8531E",
    letterSpacing: 0.6,
  },

  // Actions
  actionsCard: {
    padding: 20,
    gap: 12,
    marginTop: 4,
    marginBottom: 10,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 12,
  },
});

export default MenuManagementScreen;
