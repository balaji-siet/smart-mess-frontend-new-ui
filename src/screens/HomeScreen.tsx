import { GlassBackground } from "../components/GlassBackground";
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Platform,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  Switch
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import AnimatedCard from '../components/AnimatedCard';
import { GlassCard } from '../components/GlassCard';
import { GoldButton } from '../components/GoldButton';
import { LiquidReactionDock, LiquidStarRating, SplitConfirmPill } from '../components/liquid';
import { EclipseModeSwitch } from '../components/liquid/EclipseModeSwitch';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

import { saveProfileCache, getProfileCache } from '../repositories/profileCacheRepository';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp, formatDisplayDate } from '../utils/dateUtils';
import { normalizeRole } from '../utils/roleUtils';
import ChangePasswordModal from '../components/ChangePasswordModal';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import DemoBadge from '../components/DemoBadge';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_LEADERBOARD } from '../data/demoData';
import { optimizeFeedbackPhoto, PhotoState } from '../services/photoOptimizer';
import { safeHaptics } from '../utils/haptics';
import { perfLogger } from '../services/performanceLogger';
import { notificationService } from '../services/notificationService';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

interface LeaderboardUser {
  name: string;
  roll_number: string;
  department: string;
  hostel_block?: string;
  points: number;
}

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout, apiUrl, isSupervisor } = useAuth();

  const [studentPoints, setStudentPoints] = useState<number>(user?.points || 0);
  const [unreservedTomorrow, setUnreservedTomorrow] = useState<boolean>(false);
  const [isOfflineData, setIsOfflineData] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [showChangePassword, setShowChangePassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Today's reservation status for the 4 meals
  const [mealStatuses, setMealStatuses] = useState<{
    breakfast: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
    lunch: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
    snacks: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
    dinner: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
  }>({ breakfast: 'LOADING', lunch: 'LOADING', snacks: 'LOADING', dinner: 'LOADING' });

  // Cutoff / Window status for the 4 meals
  const [mealWindows, setMealWindows] = useState<{
    breakfast: { open: boolean; timing: string; cutoff: string };
    lunch: { open: boolean; timing: string; cutoff: string };
    snacks: { open: boolean; timing: string; cutoff: string };
    dinner: { open: boolean; timing: string; cutoff: string };
  }>({
    breakfast: { open: true, timing: '07:30 AM – 09:30 AM', cutoff: '09:30 AM' },
    lunch: { open: true, timing: '12:30 PM – 02:30 PM', cutoff: '02:30 PM' },
    snacks: { open: true, timing: '04:00 PM – 05:30 PM', cutoff: '03:00 PM' },
    dinner: { open: true, timing: '07:30 PM – 09:30 PM', cutoff: '09:30 PM' },
  });

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [isDemoLeaderboard, setIsDemoLeaderboard] = useState<boolean>(false);

  // Rate Today's Food state
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [highContrastGlass, setHighContrastGlass] = useState(false);
  const [ratings, setRatings] = useState<Record<string, number>>({
    breakfast: 0,
    lunch: 0,
    snacks: 0,
    dinner: 0
  });
  const [ratingComments, setRatingComments] = useState<Record<string, string>>({
    breakfast: '',
    lunch: '',
    snacks: '',
    dinner: ''
  });
  const [ratingPhotos, setRatingPhotos] = useState<Record<string, { uri: string; base64: string }>>({});
  const [photoStates, setPhotoStates] = useState<Record<string, PhotoState>>({
    breakfast: 'IDLE',
    lunch: 'IDLE',
    snacks: 'IDLE',
    dinner: 'IDLE'
  });
  const [submittingMeal, setSubmittingMeal] = useState<Record<string, boolean>>({
    breakfast: false,
    lunch: false,
    snacks: false,
    dinner: false
  });

  // Notification Settings State
  const [mealRemindersEnabled, setMealRemindersEnabled] = useState<boolean>(true);
  const [notifPermissionGranted, setNotifPermissionGranted] = useState<boolean>(true);

  const fetchUserData = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    // Cache-First: Always load local profile cache immediately on mount (<10ms)
    if (user?.roll_number) {
      try {
        const cached = await getProfileCache(user.roll_number);
        if (cached && cached.payload_json) {
          const payload = cached.payload_json;
          if (payload.points !== undefined) setStudentPoints(payload.points);
          setLastSyncTime(cached.updated_at || null);
          if (isOffline) setIsOfflineData(true);
        }
      } catch (e) {
        console.warn('Error reading profile cache:', e);
      }
    }

    if (isOffline) {
      setMealStatuses({ breakfast: 'UNKNOWN', lunch: 'UNKNOWN', snacks: 'UNKNOWN', dinner: 'UNKNOWN' });
      const lbDisplay = getDisplayData(null, DEMO_LEADERBOARD);
      setLeaderboard(lbDisplay.data);
      setIsDemoLeaderboard(lbDisplay.isDemo);
      setLoading(false);
      return;
    }

    const perfStart = Date.now();
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowDateStr = tomorrow.toISOString().split('T')[0];

      // Safe Parallel Execution: Fetch all 5 independent data points simultaneously
      const [profileRes, todayRes, lbRes, ratingsRes, tomorrowRes] = await Promise.allSettled([
        axios.get(`${apiUrl}/me`, { timeout: 8000 }),
        axios.get(`${apiUrl}/reservations/today`, { params: { date: todayStr }, timeout: 8000 }),
        axios.get(`${apiUrl}/leaderboard`, { timeout: 8000 }),
        axios.get(`${apiUrl}/ratings/today`, { timeout: 8000 }),
        axios.get(`${apiUrl}/reservations/today`, { params: { date: tomorrowDateStr }, timeout: 8000 })
      ]);

      perfLogger.record('PERF_DASHBOARD', Date.now() - perfStart);

      // 1. Process Profile
      if (profileRes.status === 'fulfilled' && profileRes.value.data && profileRes.value.data.points !== undefined) {
        const pts = profileRes.value.data.points;
        setStudentPoints(pts);
        setIsOfflineData(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        if (user?.roll_number) {
          saveProfileCache({
            id: `profile_${user.roll_number}`,
            user_identifier: user.roll_number,
            user_role: normalizeRole(user.role),
            payload: {
              points: pts,
              name: user.name,
              roll_number: user.roll_number,
              department: user.department,
              email: user.email,
              lastSync: now,
            },
          }).catch(() => {});
        }
      } else if (user?.points) {
        setStudentPoints(user.points);
      }

      // 2. Process Today's Reservations
      if (todayRes.status === 'fulfilled' && todayRes.value.data) {
        const data = todayRes.value.data;
        const meals = Array.isArray(data.meals) ? data.meals : [];
        const statuses: any = { breakfast: 'NOT_RESERVED', lunch: 'NOT_RESERVED', snacks: 'NOT_RESERVED', dinner: 'NOT_RESERVED' };

        if (typeof data.breakfast === 'boolean' || typeof data.lunch === 'boolean' || typeof data.snacks === 'boolean' || typeof data.dinner === 'boolean') {
          statuses.breakfast = data.breakfast ? 'CONFIRMED' : 'NOT_RESERVED';
          statuses.lunch = data.lunch ? 'CONFIRMED' : 'NOT_RESERVED';
          statuses.snacks = data.snacks ? 'CONFIRMED' : 'NOT_RESERVED';
          statuses.dinner = data.dinner ? 'CONFIRMED' : 'NOT_RESERVED';
        } else if (meals.length > 0) {
          meals.forEach((m: any) => {
            const type = (m.meal_type || '').toLowerCase();
            if (type === 'breakfast' || type === 'lunch' || type === 'snacks' || type === 'dinner') {
              statuses[type] = 'CONFIRMED';
            }
          });
        } else if (data.hasReserved === true) {
          statuses.breakfast = 'CONFIRMED';
          statuses.lunch = 'CONFIRMED';
          statuses.snacks = 'CONFIRMED';
          statuses.dinner = 'CONFIRMED';
        }
        setMealStatuses(statuses);

        if (data.windows) {
          setMealWindows(prev => ({
            breakfast: { ...prev.breakfast, open: data.windows.breakfast !== false },
            lunch: { ...prev.lunch, open: data.windows.lunch !== false },
            snacks: { ...prev.snacks, open: data.windows.snacks !== false },
            dinner: { ...prev.dinner, open: data.windows.dinner !== false },
          }));
        }
      } else {
        setMealStatuses({ breakfast: 'UNKNOWN', lunch: 'UNKNOWN', snacks: 'UNKNOWN', dinner: 'UNKNOWN' });
      }

      // 3. Process Leaderboard
      const lbData = lbRes.status === 'fulfilled' ? lbRes.value.data : null;
      const lbDisplay = getDisplayData(
        lbData,
        DEMO_LEADERBOARD,
        (l) => Array.isArray(l) && l.length > 0
      );
      setLeaderboard(lbDisplay.data);
      setIsDemoLeaderboard(lbDisplay.isDemo);

      // 4. Process Today's Ratings
      if (ratingsRes.status === 'fulfilled' && Array.isArray(ratingsRes.value.data)) {
        const ratingsMap: Record<string, number> = { breakfast: 0, lunch: 0, snacks: 0, dinner: 0 };
        const commentsMap: Record<string, string> = { breakfast: '', lunch: '', snacks: '', dinner: '' };
        ratingsRes.value.data.forEach((r: { meal_type: string; rating: number; comment?: string }) => {
          if (r.meal_type) {
            ratingsMap[r.meal_type] = r.rating || 0;
            commentsMap[r.meal_type] = r.comment || '';
          }
        });
        setRatings(ratingsMap);
        setRatingComments(commentsMap);
      }

      // 5. Process Tomorrow's Reminder
      if (tomorrowRes.status === 'fulfilled' && tomorrowRes.value.data && tomorrowRes.value.data.hasReserved === false) {
        setUnreservedTomorrow(true);
      } else {
        setUnreservedTomorrow(false);
      }

    } catch (err) {
      console.error('Error loading Home Screen data, falling back to cache:', err);
      setMealStatuses({ breakfast: 'UNKNOWN', lunch: 'UNKNOWN', snacks: 'UNKNOWN', dinner: 'UNKNOWN' });
      const lbDisplay = getDisplayData(null, DEMO_LEADERBOARD);
      setLeaderboard(lbDisplay.data);
      setIsDemoLeaderboard(lbDisplay.isDemo);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
    const onNetChange = () => { fetchUserData(); };
    networkService.on('change', onNetChange);

    // Check notification status & preferences
    notificationService.getPreferences().then(p => {
      setMealRemindersEnabled(p.mealRemindersEnabled);
    }).catch(() => {});

    notificationService.getPermissionStatusAsync().then(status => {
      setNotifPermissionGranted(status === 'granted');
    }).catch(() => {});

    return () => { networkService.off('change', onNetChange); };
  }, []);

  const handleToggleMealReminders = async (value: boolean) => {
    setMealRemindersEnabled(value);
    await notificationService.setPreferences({ mealRemindersEnabled: value });
    if (!value) {
      await notificationService.cancelAllStudentReminders();
      Alert.alert('Reminders Disabled', 'Meal reservation reminders have been turned off.');
    } else {
      const granted = await notificationService.requestPermissionsAsync();
      setNotifPermissionGranted(granted);
      if (granted) {
        Alert.alert('Reminders Enabled', 'You will receive reminders 30 minutes before meal reservation cutoffs.');
      } else {
        Alert.alert('Permission Required', 'Enable notifications in Android system settings to receive meal reminders.');
      }
    }
  };

  const handleTriggerDevTest = async () => {
    const testId = await notificationService.scheduleDevTestReminder(5);
    if (testId) {
      Alert.alert('Test Notification Scheduled', 'A test reminder will appear in 5 seconds. Lock your phone or background the app to verify!');
    } else {
      Alert.alert('Notification Blocked', 'Please grant notification permissions in system settings.');
    }
  };

  const getMealEmoji = (meal: string) => {
    switch (meal) {
      case 'breakfast': return '☕';
      case 'lunch': return '☀️';
      case 'snacks': return '🥪';
      case 'dinner': return '🌙';
      default: return '🍽️';
    }
  };

  const getMealStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return '#15803D';
      case 'NOT_RESERVED': return '#E8531E';
      case 'LOADING': return '#6A6663';
      default: return '#6A6663';
    }
  };

  const getMealStatusText = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return 'Reserved';
      case 'NOT_RESERVED': return 'Not Reserved';
      case 'LOADING': return 'Loading...';
      default: return 'Unknown';
    }
  };

  // Photo picker for food feedback with instant preview and background optimization
  const pickImage = async (meal: 'breakfast' | 'lunch' | 'snacks' | 'dinner') => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Needed', 'Camera roll access is needed to upload a photo.');
          return;
        }
      }

      setPhotoStates(prev => ({ ...prev, [meal]: 'PICKING' }));
      const pickStart = Date.now();
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        base64: false, // Do not serialize on main JS thread
      });
      perfLogger.record('PERF_PHOTO_PICK', Date.now() - pickStart);

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];

        // 1. Instant Preview: Render selected image immediately using local file URI
        setRatingPhotos(prev => ({
          ...prev,
          [meal]: { uri: asset.uri, base64: '' }
        }));
        setPhotoStates(prev => ({ ...prev, [meal]: 'PROCESSING' }));

        // 2. Background Photo Preparation: Resize to max edge 1280px & JPEG compress (0.75)
        try {
          const optimized = await optimizeFeedbackPhoto({
            uri: asset.uri,
            width: asset.width,
            height: asset.height,
            fileSize: asset.fileSize,
          });

          setRatingPhotos(prev => ({
            ...prev,
            [meal]: { uri: optimized.uri, base64: optimized.base64 }
          }));
          setPhotoStates(prev => ({ ...prev, [meal]: 'READY' }));
        } catch (optErr) {
          console.warn('Photo background optimization fallback:', optErr);
          setPhotoStates(prev => ({ ...prev, [meal]: 'ERROR' }));
          Alert.alert('Image Optimization', 'Could not process photo. Please try a different photo.');
        }
      } else {
        setPhotoStates(prev => ({ ...prev, [meal]: ratingPhotos[meal]?.base64 ? 'READY' : 'IDLE' }));
      }
    } catch (e: any) {
      console.error('Image picker error:', e);
      setPhotoStates(prev => ({ ...prev, [meal]: 'ERROR' }));
      Alert.alert('Image Error', 'Failed to select image.');
    }
  };

  const removeImage = (meal: 'breakfast' | 'lunch' | 'snacks' | 'dinner') => {
    setRatingPhotos(prev => {
      const next = { ...prev };
      delete next[meal];
      return next;
    });
    setPhotoStates(prev => ({ ...prev, [meal]: 'IDLE' }));
  };

  const handleRateMeal = async (meal: 'breakfast' | 'lunch' | 'snacks' | 'dinner', rating?: number) => {
    const chosenRating = rating !== undefined ? rating : ratings[meal];
    if (!chosenRating || chosenRating < 1) {
      Alert.alert('Rating Required', 'Please select a star rating (1 to 5) before submitting.');
      return;
    }

    if (photoStates[meal] === 'PROCESSING') {
      Alert.alert('Preparing Photo', 'Please wait a moment while your photo is being optimized for upload.');
      return;
    }

    if (submittingMeal[meal]) return; // In-flight protection

    setSubmittingMeal(prev => ({ ...prev, [meal]: true }));
    const submitStart = Date.now();
    try {
      const payload: any = {
        meal_type: meal,
        rating: chosenRating,
        comments: ratingComments[meal] || '',
      };

      if (ratingPhotos[meal]?.base64) {
        payload.photo_base64 = ratingPhotos[meal].base64;
      }

      const uploadStart = Date.now();
      await axios.post(`${apiUrl}/feedback`, payload, { timeout: 15000 });
      const uploadDuration = Date.now() - uploadStart;
      const totalDuration = Date.now() - submitStart;

      perfLogger.record('PERF_PHOTO_UPLOAD', uploadDuration, { hasPhoto: Boolean(payload.photo_base64) });
      perfLogger.record('PERF_FEEDBACK_SUBMIT', totalDuration, { meal, rating: chosenRating });

      setRatings(prev => ({ ...prev, [meal]: chosenRating }));
      setRatingPhotos(prev => {
        const next = { ...prev };
        delete next[meal];
        return next;
      });
      setPhotoStates(prev => ({ ...prev, [meal]: 'IDLE' }));
      setRatingComments(prev => ({ ...prev, [meal]: '' }));
      Alert.alert(
        'Thank You!',
        `Successfully submitted feedback for today's ${meal} (${chosenRating}/5 stars).`,
        [
          { text: 'Done', style: 'cancel' },
          {
            text: 'Track Status',
            onPress: () => navigation.navigate('StudentComplaintHistory'),
          },
        ]
      );
    } catch (err: any) {
      let errMsg = 'Failed to submit food feedback';
      if (err.response) {
        if (err.response.status === 413) {
          errMsg = 'Photo is too large. Please choose a smaller image.';
        } else if (err.response.status === 415) {
          errMsg = 'This photo format is not supported.';
        } else if (err.response.status === 401 || err.response.status === 403) {
          errMsg = 'Session expired. Please log in again to submit feedback.';
        } else if (err.response.data?.error) {
          errMsg = err.response.data.error;
        } else if (err.response.status >= 500) {
          errMsg = 'Unable to submit feedback right now. Please try again.';
        }
      } else if (err.message) {
        if (err.message.includes('Network') || err.message.includes('timeout')) {
          errMsg = 'Unable to submit feedback. Check your connection and try again.';
        } else {
          errMsg = err.message;
        }
      }
      Alert.alert('Feedback Error', errMsg);
    } finally {
      setSubmittingMeal(prev => ({ ...prev, [meal]: false }));
    }
  };

  const todayFormatted = formatDisplayDate(new Date()) || 'Today';

  return (
    <GlassBackground style={styles.container}>
    <ScrollView
      style={[styles.container, { backgroundColor: 'transparent' }]}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 12) + 8,
          paddingBottom: Math.max(insets.bottom, 24) + 16,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >

      {/* ======================================================= */}
      {/* 0. SUPERVISOR PREVIEW RETURN BANNER                     */}
      {/* ======================================================= */}
      {isSupervisor && (
        <TouchableOpacity
          style={styles.supervisorPreviewReturnBar}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Supervisor preview mode, tap to return to dashboard"
        >
          <Text style={styles.supervisorPreviewReturnText}>
            SUPERVISOR PREVIEW MODE • Tap to Return to Dashboard
          </Text>
        </TouchableOpacity>
      )}

      {/* ======================================================= */}
      {/* 1. SMART MESS HEADER / STUDENT INFORMATION              */}
      {/* ======================================================= */}
      <AnimatedCard style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <View style={styles.appBadgePill}>
            <Text style={styles.appBadge}>SMART MESS</Text>
          </View>
          <View style={styles.datePill}>
            <Text style={styles.datePillIcon}>📅</Text>
            <Text style={styles.dateText}>Today: {todayFormatted}</Text>
          </View>
        </View>

        <Text style={styles.nameText}>{user?.name || 'Student'}</Text>

        <View style={styles.headerBottomRow}>
          <View style={styles.profileRow}>
            {Boolean(user?.roll_number) && (
              <View style={styles.pearlChip}>
                <Text style={[styles.profileDetail, styles.tabularText]}>{user?.roll_number}</Text>
              </View>
            )}
            {Boolean(user?.department) && (
              <View style={styles.pearlChip}>
                <Text style={styles.profileDetailVariant}>{user?.department}</Text>
              </View>
            )}
          </View>
          <View style={styles.pointsChip}>
            <Text style={styles.pointsPill}>🏆 {studentPoints} XP</Text>
          </View>
        </View>

        {isOfflineData && (
          <View style={styles.offlineDataBadge}>
            <Text style={styles.offlineDataBadgeText}>
              OFFLINE DATA • Last sync: {formatSyncTimestamp(lastSyncTime)}
            </Text>
          </View>
        )}
      </AnimatedCard>

      {/* Smart Reminder: Tomorrow's Reservation Pending */}
      {unreservedTomorrow && (
        <AnimatedCard style={styles.reminderCard} delay={50}>
          <View style={styles.reminderHeader}>
            <View style={styles.reminderIconWrap}>
              <Text style={styles.reminderIcon}>⏰</Text>
            </View>
            <Text style={styles.reminderTitle}>Reservation Pending!</Text>
            <View style={styles.actionReqBadge}>
              <Text style={styles.actionReqBadgeText}>ACTION REQ.</Text>
            </View>
          </View>
          <Text style={styles.reminderText}>
            You haven't reserved your meals for tomorrow. Reserve now to prevent food waste.
          </Text>
          <GoldButton
            title="Reserve Tomorrow's Meals"
            onPress={() => navigation.navigate('Reservation')}
            accessibilityLabel="Reserve tomorrow's meals"
          />
        </AnimatedCard>
      )}

      {/* ======================================================= */}
      {/* 2. PROFILE DETAILS & MEAL RESERVATION                   */}
      {/* ======================================================= */}
      <View style={styles.dashboardGrid}>

        {/* Profile Card */}
        <AnimatedCard style={styles.infoCard} delay={100}>
          <View style={styles.profileCardHeader}>
            <Text style={styles.profileCardHeaderLabel}>👤 PROFILE DETAILS</Text>
            <View style={styles.roleChip}>
              <Text style={styles.roleChipText}>{user?.role?.toUpperCase() || 'STUDENT'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Roll Number</Text>
            <View style={styles.pearlChip}>
              <Text style={[styles.infoValue, styles.tabularText]}>{user?.roll_number || '—'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Department</Text>
            <Text style={styles.infoValue}>{user?.department || '—'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>College Email</Text>
            <Text style={styles.infoValue} numberOfLines={1}>{user?.email || '—'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Participation Points</Text>
            <Text style={[styles.infoValue, styles.pointsValue]}>🏆 {studentPoints} XP</Text>
          </View>

          <View style={[styles.infoRow, styles.infoRowLast]}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={[styles.infoValue, styles.roleValue]}>{user?.role?.toUpperCase() || 'STUDENT'}</Text>
          </View>
        </AnimatedCard>

        {/* Meal Reservations CTA + Today's 4 Meal Statuses */}
        <View style={styles.actionsContainer}>
          <GlassCard
            style={styles.actionButton}
            onPress={() => navigation.navigate('Reservation')}
            activeOpacity={0.85}
            accessibilityLabel="Open Meal Reservations to book Breakfast, Lunch, Snacks, and Dinner"
          >
            <View style={styles.actionIconContainer}>
              <Text style={styles.actionIconText}>🍽️</Text>
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Meal Reservations</Text>
              <Text style={styles.actionDesc}>Book Breakfast, Lunch, Snacks, & Dinner for today/tomorrow.</Text>
            </View>
            <Text style={styles.actionChevron}>›</Text>
          </GlassCard>

          <AnimatedCard style={styles.mealStatusCard} delay={140}>
            <Text style={styles.sectionTitle}>Today's Meal Windows</Text>
            {(['breakfast', 'lunch', 'snacks', 'dinner'] as const).map((mealKey) => {
              const status = mealStatuses[mealKey];
              const win = mealWindows[mealKey];
              const statusColor = getMealStatusColor(status);
              return (
                <View key={mealKey} style={styles.mealStatusRow}>
                  <View style={styles.mealStatusLeft}>
                    <Text style={styles.mealStatusEmoji}>{getMealEmoji(mealKey)}</Text>
                    <View>
                      <Text style={styles.mealStatusName}>{mealKey.charAt(0).toUpperCase() + mealKey.slice(1)}</Text>
                      <Text style={styles.mealStatusTiming}>{win.timing}</Text>
                    </View>
                  </View>
                  <View style={styles.mealStatusRight}>
                    <Text style={[styles.mealStatusPill, { color: statusColor, borderColor: statusColor }]}>
                      {getMealStatusText(status)}
                    </Text>
                    <Text style={styles.mealStatusCutoff}>Cutoff {win.cutoff}</Text>
                  </View>
                </View>
              );
            })}
          </AnimatedCard>
        </View>
      </View>

      {/* ======================================================= */}
      {/* 3. LEADERBOARD SECTION                                  */}
      {/* ======================================================= */}
      <SectionErrorBoundary sectionName="Leaderboard">
        <AnimatedCard style={styles.mainSectionCard} delay={220} strong>
          <View style={styles.sectionHeaderFlex}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>🏆 Top Hostel Participants</Text>
              <Text style={styles.sectionSubtitle}>Leaderboard for regular attendance and reservation compliance.</Text>
            </View>
            {isDemoLeaderboard && <DemoBadge />}
          </View>

          <View style={styles.leaderboardHeader}>
            <Text style={[styles.leaderboardHeaderCell, { flex: 0.6 }]}>Rank</Text>
            <Text style={[styles.leaderboardHeaderCell, { flex: 2 }]}>Student</Text>
            <Text style={[styles.leaderboardHeaderCell, { flex: 1.2 }]}>Block / Dept</Text>
            <Text style={[styles.leaderboardHeaderCell, { flex: 1, textAlign: 'right' }]}>Points</Text>
          </View>

          {loading ? (
            <Text style={styles.emptyLeaderboardText}>Loading leaderboard...</Text>
          ) : !Array.isArray(leaderboard) || leaderboard.length === 0 ? (
            <Text style={styles.emptyLeaderboardText}>No points recorded yet. Be first on NFC check-in!</Text>
          ) : (
            leaderboard.slice(0, 10).map((item, idx) => {
              const isTop3 = idx < 3;
              const badgeEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '';
              const isCurrentStudent = user?.roll_number && item.roll_number === user.roll_number;
              return (
                <View
                  key={item.roll_number || idx}
                  style={[
                    styles.leaderboardRow,
                    isTop3 && styles.topThreeRow,
                    isCurrentStudent && styles.currentUserRow
                  ]}
                >
                  <Text style={[styles.leaderboardRankText, isTop3 && styles.topThreeRank, { flex: 0.6 }]}>
                    {badgeEmoji || `${idx + 1}`}
                  </Text>
                  <View style={{ flex: 2 }}>
                    <Text style={[styles.leaderboardName, isCurrentStudent && styles.boldText]}>
                      {item.name}
                    </Text>
                    <Text style={styles.leaderboardRoll}>{item.roll_number}</Text>
                  </View>
                  <View style={{ flex: 1.2 }}>
                    <Text style={styles.leaderboardSubText}>{item.hostel_block || 'Hostel'}</Text>
                    <Text style={styles.leaderboardSubText}>{item.department || ''}</Text>
                  </View>
                  <Text style={[styles.leaderboardPoints, { flex: 1, textAlign: 'right' }]}>
                    {item.points ?? 0} XP
                  </Text>
                </View>
              );
            })
          )}
        </AnimatedCard>
      </SectionErrorBoundary>

      {/* ======================================================= */}
      {/* 4. FEEDBACK / RATE TODAY'S FOOD SECTION                 */}
      {/* ======================================================= */}
      <SectionErrorBoundary sectionName="Food Feedback">
        <View style={styles.feedbackSectionHeader}>
          <Text style={styles.sectionTitle}>⭐ Rate Today's Food</Text>
          <Text style={styles.sectionSubtitle}>Slide across stars to rate today's meals and help the kitchen improve.</Text>
        </View>

        <View style={{ marginBottom: 12 }}>
          <LiquidReactionDock
            selectedId={selectedMood}
            onSelect={(id) => setSelectedMood(id)}
          />
        </View>

        <GlassCard
          style={styles.viewComplaintHistoryBtn}
          onPress={() => {
            safeHaptics.impactLight();
            navigation.navigate('StudentComplaintHistory');
          }}
          activeOpacity={0.85}
          strong
          accessibilityLabel="My Complaints and Resolutions, view investigation status and supervisor remarks"
        >
          <View style={styles.viewComplaintHistoryLeft}>
            <Text style={styles.viewComplaintHistoryIcon}>📋</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.viewComplaintHistoryTitle}>My Complaints & Resolutions</Text>
              <Text style={styles.viewComplaintHistorySub}>View investigation status & supervisor remarks</Text>
            </View>
          </View>
          <Text style={styles.viewComplaintHistoryArrow}>›</Text>
        </GlassCard>

        {(['breakfast', 'lunch', 'snacks', 'dinner'] as const).map(meal => {
          const mealConfig = {
            breakfast: { label: 'BREAKFAST', icon: '🍳', defaultDelay: 240 },
            lunch: { label: 'LUNCH', icon: '🍛', defaultDelay: 260 },
            snacks: { label: 'SNACKS', icon: '🥪', defaultDelay: 270 },
            dinner: { label: 'DINNER', icon: '🍲', defaultDelay: 280 },
          }[meal];

          return (
            <AnimatedCard
              key={meal}
              style={styles.mealRatingCard}
              delay={mealConfig.defaultDelay}
              strong
            >
              <View style={styles.mealLabelContainer}>
                <View style={styles.mealTitleRow}>
                  <Text style={styles.mealEmojiIcon}>{mealConfig.icon}</Text>
                  <Text style={styles.ratingMealLabel}>{mealConfig.label}</Text>
                  {ratings[meal] > 0 && (
                    <View style={styles.ratedChip}>
                      <Text style={styles.ratedBadge}>RATED</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.ratingCountLabel, ratings[meal] > 0 && styles.ratingCountLabelActive]}>
                  {ratings[meal] > 0 ? `${ratings[meal]} / 5 Stars` : 'Unrated'}
                </Text>
              </View>

              <LiquidStarRating
                value={ratings[meal]}
                onChange={(star) => setRatings(prev => ({ ...prev, [meal]: star }))}
                disabled={submittingMeal[meal]}
                accessibilityLabel={`Rate ${mealConfig.label} from 1 to 5 stars`}
              />

              <TextInput
                style={styles.commentInput}
                placeholder="Leave feedback (optional)..."
                placeholderTextColor="#6A6663"
                value={ratingComments[meal]}
                onChangeText={(text) => setRatingComments(prev => ({ ...prev, [meal]: text }))}
                accessibilityLabel={`${mealConfig.label} feedback comment`}
              />

              {/* Photo Feedback Upload */}
              <View style={styles.photoContainer}>
                {ratingPhotos[meal] ? (
                  <View style={styles.photoPreviewRow}>
                    <View style={{ alignItems: 'center' }}>
                      <Image source={{ uri: ratingPhotos[meal].uri }} style={styles.photoThumbnail} />
                      {photoStates[meal] === 'PROCESSING' && (
                        <Text style={styles.photoProcessingText}>
                          Preparing...
                        </Text>
                      )}
                      {photoStates[meal] === 'READY' && (
                        <Text style={styles.photoReadyText}>
                          Photo ready
                        </Text>
                      )}
                    </View>
                    <View style={styles.photoActionButtons}>
                      <TouchableOpacity
                        style={[
                          styles.photoReplaceBtn,
                          (submittingMeal[meal] || photoStates[meal] === 'PROCESSING') && styles.btnDisabled
                        ]}
                        onPress={() => pickImage(meal)}
                        disabled={submittingMeal[meal] || photoStates[meal] === 'PROCESSING'}
                        accessibilityRole="button"
                        accessibilityLabel={`Replace ${mealConfig.label} photo`}
                      >
                        <Text style={styles.photoBtnText}>Replace</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.photoRemoveBtn,
                          (submittingMeal[meal] || photoStates[meal] === 'PROCESSING') && styles.btnDisabled
                        ]}
                        onPress={() => removeImage(meal)}
                        disabled={submittingMeal[meal] || photoStates[meal] === 'PROCESSING'}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${mealConfig.label} photo`}
                      >
                        <Text style={styles.photoRemoveText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.addPhotoBtn,
                      (submittingMeal[meal] || photoStates[meal] === 'PICKING') && styles.btnDisabled
                    ]}
                    onPress={() => pickImage(meal)}
                    disabled={submittingMeal[meal] || photoStates[meal] === 'PICKING'}
                    accessibilityRole="button"
                    accessibilityLabel={`Add photo for ${mealConfig.label}`}
                  >
                    <Text style={styles.addPhotoBtnText}>
                      {photoStates[meal] === 'PICKING' ? 'Opening gallery...' : '📷 Add Photo'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Submit Feedback Button (Appears once rating is selected) */}
              {ratings[meal] > 0 && (
                <GoldButton
                  title={
                    photoStates[meal] === 'PROCESSING'
                      ? 'Preparing Photo...'
                      : `Submit ${meal.toUpperCase()} Feedback`
                  }
                  loading={submittingMeal[meal]}
                  disabled={submittingMeal[meal] || photoStates[meal] === 'PROCESSING'}
                  onPress={() => handleRateMeal(meal)}
                  accessibilityLabel={`Submit ${mealConfig.label} feedback`}
                />
              )}
            </AnimatedCard>
          );
        })}
      </SectionErrorBoundary>

      {/* ======================================================= */}
      {/* 5. NOTIFICATION SETTINGS                                */}
      {/* ======================================================= */}
      <AnimatedCard style={styles.mainSectionCard} delay={280} strong>
        <View style={styles.sectionHeaderFlex}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.sectionTitle}>🔔 Meal Reminders</Text>
            <Text style={styles.sectionSubtitle}>Native alerts 30 minutes before meal cutoffs.</Text>
          </View>
          <View style={[styles.notifBadge, notifPermissionGranted ? styles.notifBadgeActive : styles.notifBadgeDisabled]}>
            <Text style={[styles.notifBadgeText, !notifPermissionGranted && styles.notifBadgeTextDisabled]}>
              {notifPermissionGranted ? 'ENABLED' : 'DISABLED'}
            </Text>
          </View>
        </View>

        <View style={styles.notifSettingRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.notifSettingTitle}>Reservation Reminders</Text>
            <Text style={styles.notifSettingDesc}>
              Automatically cancel when meal is reserved. Zero spam.
            </Text>
          </View>
          <Switch
            value={mealRemindersEnabled}
            onValueChange={handleToggleMealReminders}
            trackColor={{ false: 'rgba(26, 25, 24, 0.16)', true: '#E8531E' }}
            thumbColor="#FFFFFF"
            accessibilityRole="switch"
            accessibilityLabel="Reservation reminders"
          />
        </View>

        <View style={[styles.notifSettingRow, { marginTop: 8 }]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.notifSettingTitle}>High-Contrast Glass</Text>
            <Text style={styles.notifSettingDesc}>
              Boosts frosted surface legibility in bright environments.
            </Text>
          </View>
          <EclipseModeSwitch
            value={highContrastGlass}
            onValueChange={setHighContrastGlass}
            accessibilityLabel="Toggle high-contrast glass legibility"
          />
        </View>

        <TouchableOpacity
          style={styles.devTestNotifBtn}
          onPress={handleTriggerDevTest}
          accessibilityRole="button"
          accessibilityLabel="Test notification arrives in 5 seconds"
        >
          <Text style={styles.devTestNotifBtnText}>⚡ Test Notification (Arrives in 5s)</Text>
        </TouchableOpacity>
      </AnimatedCard>

      {/* ======================================================= */}
      {/* 6. ACCOUNT CONTROLS & SIGN OUT                          */}
      {/* ======================================================= */}
      <View style={styles.accountControlsRow}>
        <GoldButton
          variant="secondary"
          title="Change Password"
          onPress={() => setShowChangePassword(true)}
          style={styles.accountControlBtn}
          accessibilityLabel="Change password"
        />
        <SplitConfirmPill
          label="Sign Out"
          cancelLabel="Cancel"
          confirmLabel="Confirm Sign Out"
          confirmedLabel="Signed Out"
          onConfirm={logout}
          style={styles.accountControlBtn}
        />
      </View>

      {/* Change Password Modal */}
      <ChangePasswordModal
        visible={showChangePassword}
        onClose={() => setShowChangePassword(false)}
        defaultIdentifier={user?.roll_number || user?.email || ''}
      />

    </ScrollView>
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  supervisorPreviewReturnBar: {
    backgroundColor: 'rgba(232, 83, 30, 0.14)',
    borderWidth: 1.2,
    borderColor: 'rgba(232, 83, 30, 0.35)',
    borderRadius: 16,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supervisorPreviewReturnText: {
    color: '#E8531E',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  headerCard: {
    padding: 20,
    borderRadius: 32,
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  appBadgePill: {
    backgroundColor: 'rgba(252, 213, 190, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.24)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  appBadge: {
    fontSize: 11,
    color: '#5C2818',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  datePillIcon: {
    fontSize: 12,
  },
  pointsChip: {
    backgroundColor: 'rgba(252, 213, 190, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.24)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  pointsPill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5C2818',
    fontVariant: ['tabular-nums'],
  },
  nameText: {
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    fontWeight: '700',
    color: '#1A1918',
  },
  headerBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  pearlChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  profileDetail: {
    fontSize: 11,
    color: '#1A1918',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  profileDetailVariant: {
    fontSize: 11,
    color: '#524E4B',
    fontWeight: '700',
  },
  profileDivider: {
    fontSize: 13,
    color: '#6A6663',
  },
  dateRow: {
    marginTop: 4,
  },
  dateText: {
    fontSize: 11,
    color: '#1A1918',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  offlineDataBadge: {
    marginTop: 4,
    backgroundColor: 'rgba(209, 59, 28, 0.12)',
    borderColor: 'rgba(209, 59, 28, 0.28)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  offlineDataBadgeText: {
    color: '#D13B1C',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  reminderCard: {
    padding: 20,
    borderRadius: 32,
    gap: 12,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  reminderIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  reminderIcon: {
    fontSize: 18,
  },
  reminderTitle: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    fontWeight: '700',
    color: '#1A1918',
  },
  actionReqBadge: {
    backgroundColor: 'rgba(252, 213, 190, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(209, 59, 28, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  actionReqBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#BA1A1A',
    letterSpacing: 0.6,
  },
  reminderText: {
    fontSize: 14,
    color: '#524E4B',
    lineHeight: 20,
  },
  dashboardGrid: {
    width: '100%',
    gap: 16,
  },
  infoCard: {
    padding: 20,
    borderRadius: 32,
  },
  profileCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  profileCardHeaderLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#5C2818',
    textTransform: 'uppercase',
  },
  roleChip: {
    backgroundColor: 'rgba(252, 213, 190, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.24)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  roleChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5C2818',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(212, 207, 201, 0.45)',
  },
  infoRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  infoLabel: {
    color: '#524E4B',
    fontSize: 14,
    fontWeight: '400',
  },
  infoValue: {
    color: '#1A1918',
    fontSize: 13,
    fontWeight: '600',
    maxWidth: '58%',
    textAlign: 'right',
  },
  pointsValue: {
    color: '#5C2818',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  roleValue: {
    color: '#15803D',
    fontWeight: '700',
    fontSize: 11,
    letterSpacing: 0.8,
  },
  actionsContainer: {
    width: '100%',
    gap: 16,
  },
  actionButton: {
    flexDirection: 'row',
    borderRadius: 32,
    padding: 16,
    alignItems: 'center',
    minHeight: 76,
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  actionIconText: {
    fontSize: 22,
  },
  actionInfo: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.1,
    fontWeight: '600',
    color: '#1A1918',
    marginBottom: 2,
  },
  actionDesc: {
    fontSize: 14,
    color: '#524E4B',
    lineHeight: 19,
  },
  actionChevron: {
    fontSize: 22,
    fontWeight: '600',
    color: '#797470',
    marginLeft: 8,
  },
  mealStatusCard: {
    padding: 18,
    gap: 8,
  },
  mealStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(26, 25, 24, 0.06)',
  },
  mealStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  mealStatusEmoji: {
    fontSize: 18,
  },
  mealStatusName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1A1918',
  },
  mealStatusTiming: {
    fontSize: 11,
    color: '#6A6663',
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  mealStatusRight: {
    alignItems: 'flex-end',
  },
  mealStatusPill: {
    fontSize: 11,
    fontWeight: '800',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  mealStatusCutoff: {
    fontSize: 10.5,
    color: '#6A6663',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },

  // Main Section Cards (Leaderboard & Notification Settings)
  mainSectionCard: {
    padding: 20,
  },
  sectionHeaderFlex: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1A1918',
    marginBottom: 3,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#6A6663',
    marginBottom: 12,
    lineHeight: 16,
  },

  // Leaderboard styles
  leaderboardHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(26, 25, 24, 0.10)',
    paddingBottom: 8,
    marginBottom: 6,
  },
  leaderboardHeaderCell: {
    color: '#6A6663',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(26, 25, 24, 0.05)',
  },
  topThreeRow: {},
  currentUserRow: {
    backgroundColor: 'rgba(232, 83, 30, 0.08)',
    borderRadius: 10,
    paddingHorizontal: 6,
  },
  leaderboardRankText: {
    color: '#6A6663',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  topThreeRank: {
    fontSize: 18,
  },
  leaderboardName: {
    color: '#1A1918',
    fontSize: 13,
    fontWeight: '700',
  },
  boldText: {
    fontWeight: '800',
    color: '#E8531E',
  },
  leaderboardRoll: {
    color: '#6A6663',
    fontSize: 11,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  leaderboardSubText: {
    color: '#6A6663',
    fontSize: 11,
  },
  leaderboardPoints: {
    color: '#15803D',
    fontSize: 12.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  emptyLeaderboardText: {
    color: '#6A6663',
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Feedback styles
  feedbackSectionHeader: {
    marginTop: 4,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  viewComplaintHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 18,
    minHeight: 56,
  },
  viewComplaintHistoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  viewComplaintHistoryIcon: {
    fontSize: 22,
  },
  viewComplaintHistoryTitle: {
    color: '#1A1918',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 19,
  },
  viewComplaintHistorySub: {
    color: '#6A6663',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  viewComplaintHistoryArrow: {
    color: '#E8531E',
    fontSize: 24,
    fontWeight: '700',
    marginLeft: 8,
  },
  mealRatingCard: {
    padding: 18,
    borderRadius: 24,
    gap: 12,
  },
  mealTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mealEmojiIcon: {
    fontSize: 18,
  },
  mealLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingMealLabel: {
    color: '#1A1918',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  ratedChip: {
    backgroundColor: 'rgba(252, 213, 190, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(21, 128, 61, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  ratedBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },
  ratingCountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#524E4B',
    fontVariant: ['tabular-nums'],
  },
  ratingCountLabelActive: {
    color: '#5C2818',
  },
  commentInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 9999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    minHeight: 48,
    color: '#1A1918',
    fontSize: 14,
    borderWidth: 1.25,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  photoContainer: {
    marginTop: 2,
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  photoThumbnail: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: 'rgba(26, 25, 24, 0.08)',
  },
  photoProcessingText: {
    color: '#E8531E',
    fontSize: 11,
    marginTop: 4,
    fontWeight: '700',
  },
  photoReadyText: {
    color: '#15803D',
    fontSize: 11,
    marginTop: 4,
    fontWeight: '700',
  },
  photoActionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  photoReplaceBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(26, 25, 24, 0.12)',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoBtnText: {
    color: '#1A1918',
    fontSize: 12,
    fontWeight: '700',
  },
  photoRemoveBtn: {
    backgroundColor: 'rgba(209, 59, 28, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(209, 59, 28, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoRemoveText: {
    color: '#D13B1C',
    fontSize: 12,
    fontWeight: '700',
  },
  addPhotoBtn: {
    minHeight: 48,
    borderRadius: 9999,
    borderWidth: 1.25,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  addPhotoBtnText: {
    color: '#1A1918',
    fontSize: 13,
    fontWeight: '600',
  },
  btnDisabled: {
    opacity: 0.45,
  },

  accountControlsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
    alignItems: 'center',
  },
  accountControlBtn: {
    flex: 1,
  },
  notifBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  notifBadgeActive: {
    backgroundColor: 'rgba(21, 128, 61, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(21, 128, 61, 0.30)',
  },
  notifBadgeDisabled: {
    backgroundColor: 'rgba(209, 59, 28, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(209, 59, 28, 0.28)',
  },
  notifBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803D',
  },
  notifBadgeTextDisabled: {
    color: '#D13B1C',
  },
  notifSettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    marginVertical: 4,
  },
  notifSettingTitle: {
    color: '#1A1918',
    fontSize: 14,
    fontWeight: '700',
  },
  notifSettingDesc: {
    color: '#6A6663',
    fontSize: 11.5,
    marginTop: 2,
  },
  devTestNotifBtn: {
    minHeight: 48,
    borderRadius: 9999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.25,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  devTestNotifBtnText: {
    color: '#1A1918',
    fontSize: 13,
    fontWeight: '600',
  },
});

export default HomeScreen;
