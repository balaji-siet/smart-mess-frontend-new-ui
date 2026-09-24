import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  Platform, 
  ActivityIndicator,
  Modal,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  Switch
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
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
  const { user, logout, apiUrl } = useAuth();
  
  const [studentPoints, setStudentPoints] = useState<number>(user?.points || 0);
  const [unreservedTomorrow, setUnreservedTomorrow] = useState<boolean>(false);
  const [isOfflineData, setIsOfflineData] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [showChangePassword, setShowChangePassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Today's reservation status for the 3 meals
  const [mealStatuses, setMealStatuses] = useState<{
    breakfast: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
    lunch: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
    dinner: 'LOADING' | 'CONFIRMED' | 'NOT_RESERVED' | 'UNKNOWN';
  }>({ breakfast: 'LOADING', lunch: 'LOADING', dinner: 'LOADING' });

  // Cutoff / Window status for the 3 meals
  const [mealWindows, setMealWindows] = useState<{
    breakfast: { open: boolean; timing: string; cutoff: string };
    lunch: { open: boolean; timing: string; cutoff: string };
    dinner: { open: boolean; timing: string; cutoff: string };
  }>({
    breakfast: { open: true, timing: '07:30 AM – 09:30 AM', cutoff: '09:30 AM' },
    lunch: { open: true, timing: '12:30 PM – 02:30 PM', cutoff: '02:30 PM' },
    dinner: { open: true, timing: '07:30 PM – 09:30 PM', cutoff: '09:30 PM' },
  });

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [isDemoLeaderboard, setIsDemoLeaderboard] = useState<boolean>(false);

  // Rate Today's Food state
  const [ratings, setRatings] = useState<Record<string, number>>({
    breakfast: 0,
    lunch: 0,
    dinner: 0
  });
  const [ratingComments, setRatingComments] = useState<Record<string, string>>({
    breakfast: '',
    lunch: '',
    dinner: ''
  });
  const [ratingPhotos, setRatingPhotos] = useState<Record<string, { uri: string; base64: string }>>({});
  const [photoStates, setPhotoStates] = useState<Record<string, PhotoState>>({
    breakfast: 'IDLE',
    lunch: 'IDLE',
    dinner: 'IDLE'
  });
  const [submittingMeal, setSubmittingMeal] = useState<Record<string, boolean>>({
    breakfast: false,
    lunch: false,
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
      setMealStatuses({ breakfast: 'UNKNOWN', lunch: 'UNKNOWN', dinner: 'UNKNOWN' });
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
        const statuses: any = { breakfast: 'NOT_RESERVED', lunch: 'NOT_RESERVED', dinner: 'NOT_RESERVED' };

        if (typeof data.breakfast === 'boolean' || typeof data.lunch === 'boolean' || typeof data.dinner === 'boolean') {
          statuses.breakfast = data.breakfast ? 'CONFIRMED' : 'NOT_RESERVED';
          statuses.lunch = data.lunch ? 'CONFIRMED' : 'NOT_RESERVED';
          statuses.dinner = data.dinner ? 'CONFIRMED' : 'NOT_RESERVED';
        } else if (meals.length > 0) {
          meals.forEach((m: any) => {
            const type = (m.meal_type || '').toLowerCase();
            if (type === 'breakfast' || type === 'lunch' || type === 'dinner') {
              statuses[type] = 'CONFIRMED';
            }
          });
        } else if (data.hasReserved === true) {
          statuses.breakfast = 'CONFIRMED';
          statuses.lunch = 'CONFIRMED';
          statuses.dinner = 'CONFIRMED';
        }
        setMealStatuses(statuses);

        if (data.windows) {
          setMealWindows(prev => ({
            breakfast: { ...prev.breakfast, open: data.windows.breakfast !== false },
            lunch: { ...prev.lunch, open: data.windows.lunch !== false },
            dinner: { ...prev.dinner, open: data.windows.dinner !== false },
          }));
        }
      } else {
        setMealStatuses({ breakfast: 'UNKNOWN', lunch: 'UNKNOWN', dinner: 'UNKNOWN' });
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
        const ratingsMap: Record<string, number> = { breakfast: 0, lunch: 0, dinner: 0 };
        const commentsMap: Record<string, string> = { breakfast: '', lunch: '', dinner: '' };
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
      setMealStatuses({ breakfast: 'UNKNOWN', lunch: 'UNKNOWN', dinner: 'UNKNOWN' });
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
      case 'dinner': return '🌙';
      default: return '🍽️';
    }
  };

  const getMealStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return '#34d399';
      case 'NOT_RESERVED': return '#fbbf24';
      case 'LOADING': return '#94a3b8';
      default: return '#64748b';
    }
  };

  const getMealStatusText = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return '✅ Reserved';
      case 'NOT_RESERVED': return '⚠️ Not Reserved';
      case 'LOADING': return '⏳ Loading...';
      default: return '— Status Unknown';
    }
  };

  // Photo picker for food feedback with instant preview and background optimization
  const pickImage = async (meal: 'breakfast' | 'lunch' | 'dinner') => {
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

  const removeImage = (meal: 'breakfast' | 'lunch' | 'dinner') => {
    setRatingPhotos(prev => {
      const next = { ...prev };
      delete next[meal];
      return next;
    });
    setPhotoStates(prev => ({ ...prev, [meal]: 'IDLE' }));
  };

  const handleRateMeal = async (meal: 'breakfast' | 'lunch' | 'dinner', rating?: number) => {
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
      Alert.alert('Thank You!', `Successfully submitted feedback for today's ${meal} (${chosenRating}/5 stars).`);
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
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* ======================================================= */}
      {/* 1. SMART MESS HEADER / STUDENT INFORMATION              */}
      {/* ======================================================= */}
      <AnimatedCard style={styles.headerCard} delay={0}>
        <View style={styles.headerTopRow}>
          <Text style={styles.appBadge}>SMART MESS</Text>
        </View>

        <Text style={styles.nameText}>{user?.name || 'Student'}</Text>
        <View style={styles.profileRow}>
          <Text style={styles.profileDetail}>{user?.roll_number || ''}</Text>
          <Text style={styles.profileDivider}>•</Text>
          <Text style={styles.profileDetail}>{user?.department || ''}</Text>
          <Text style={styles.profileDivider}>•</Text>
          <Text style={[styles.profileDetail, styles.pointsHighlight]}>🏆 {studentPoints} XP</Text>
        </View>

        <View style={styles.dateRow}>
          <Text style={styles.dateText}>📅 Today: {todayFormatted}</Text>
        </View>
        
        {isOfflineData && (
          <View style={styles.offlineDataBadge}>
            <Text style={styles.offlineDataBadgeText}>
              📱 OFFLINE DATA • Last synchronized: {formatSyncTimestamp(lastSyncTime)}
            </Text>
          </View>
        )}
      </AnimatedCard>

      {/* Smart Reminder: Tomorrow's Reservation Pending */}
      {unreservedTomorrow && (
        <AnimatedCard style={styles.reminderCard} delay={50}>
          <View style={styles.reminderHeader}>
            <Text style={styles.reminderIcon}>⏰</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.reminderTitle}>Reservation Pending!</Text>
              <Text style={styles.reminderText}>
                You haven't reserved your meals for tomorrow. Reserve now to prevent food waste.
              </Text>
            </View>
          </View>
          <AnimatedButton 
            style={styles.reminderButton}
            onPress={() => navigation.navigate('Reservation')}
          >
            <Text style={styles.reminderButtonText}>Reserve Tomorrow's Meals →</Text>
          </AnimatedButton>
        </AnimatedCard>
      )}

      {/* ======================================================= */}
      {/* 2. PROFILE DETAILS & MEAL RESERVATION                   */}
      {/* ======================================================= */}
      <View style={styles.dashboardGrid}>
        
        {/* Profile Card (Left column) */}
        <AnimatedCard style={styles.infoCard} delay={100}>
          <Text style={styles.sectionTitle}>Profile Details</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Roll Number</Text>
            <Text style={styles.infoValue}>{user?.roll_number || '—'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Department</Text>
            <Text style={styles.infoValue}>{user?.department || '—'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>College Email</Text>
            <Text style={styles.infoValue}>{user?.email || '—'}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Participation Points</Text>
            <Text style={[styles.infoValue, styles.pointsValue]}>🏆 {studentPoints} XP</Text>
          </View>
          
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={[styles.infoValue, styles.roleValue]}>{user?.role?.toUpperCase() || 'STUDENT'}</Text>
          </View>
        </AnimatedCard>

        {/* Navigation Action Buttons (Right column) */}
        <View style={styles.actionsContainer}>
          <AnimatedButton 
            style={styles.actionButton}
            onPress={() => navigation.navigate('Reservation')}
          >
            <View style={[styles.actionIconContainer, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
              <Text style={styles.actionIconText}>🍽️</Text>
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Meal Reservations</Text>
              <Text style={styles.actionDesc}>Book Breakfast, Lunch, & Dinner for today/tomorrow.</Text>
            </View>
          </AnimatedButton>
        </View>
      </View>

      {/* ======================================================= */}
      {/* 3. LEADERBOARD SECTION                                  */}
      {/* ======================================================= */}
      <SectionErrorBoundary sectionName="Leaderboard">
        <AnimatedCard style={styles.mainSectionCard} delay={220}>
          <View style={styles.sectionHeaderFlex}>
            <View>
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

          {!Array.isArray(leaderboard) || leaderboard.length === 0 ? (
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
        <AnimatedCard style={styles.mainSectionCard} delay={260}>
          <Text style={styles.sectionTitle}>⭐ Rate Today's Food</Text>
          <Text style={styles.sectionSubtitle}>Help the kitchen improve by rating today's meals.</Text>
          
          {(['breakfast', 'lunch', 'dinner'] as const).map(meal => (
            <View key={meal} style={styles.ratingMealRow}>
              <View style={styles.mealLabelContainer}>
                <Text style={styles.ratingMealLabel}>{meal.toUpperCase()}</Text>
                {ratings[meal] > 0 && <Text style={styles.ratedBadge}>RATED</Text>}
              </View>
              
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map(star => (
                  <TouchableOpacity 
                    key={star}
                    onPress={() => setRatings(prev => ({ ...prev, [meal]: star }))}
                    style={styles.starIconContainer}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.starIconText, star <= ratings[meal] && styles.starActive]}>
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <TextInput
                style={styles.commentInput}
                placeholder="Leave feedback (optional)..."
                placeholderTextColor="#64748b"
                value={ratingComments[meal]}
                onChangeText={(text) => setRatingComments(prev => ({ ...prev, [meal]: text }))}
              />

              {/* Photo Feedback Upload */}
              <View style={styles.photoContainer}>
                {ratingPhotos[meal] ? (
                  <View style={styles.photoPreviewRow}>
                    <View style={{ alignItems: 'center' }}>
                      <Image source={{ uri: ratingPhotos[meal].uri }} style={styles.photoThumbnail} />
                      {photoStates[meal] === 'PROCESSING' && (
                        <Text style={{ color: '#fbbf24', fontSize: 11, marginTop: 4, fontWeight: '600' }}>
                          ⏳ Preparing...
                        </Text>
                      )}
                      {photoStates[meal] === 'READY' && (
                        <Text style={{ color: '#34d399', fontSize: 11, marginTop: 4, fontWeight: '600' }}>
                          ✅ Photo ready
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
                  >
                    <Text style={styles.addPhotoBtnText}>
                      {photoStates[meal] === 'PICKING' ? '⏳ Opening gallery...' : '📷 Add Photo'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Submit Feedback Button */}
              <TouchableOpacity
                style={[
                  styles.submitFeedbackBtn,
                  (ratings[meal] === 0 || submittingMeal[meal] || photoStates[meal] === 'PROCESSING') && styles.btnDisabled
                ]}
                onPress={() => handleRateMeal(meal)}
                disabled={ratings[meal] === 0 || submittingMeal[meal] || photoStates[meal] === 'PROCESSING'}
              >
                {submittingMeal[meal] ? (
                  <ActivityIndicator color="#0f172a" size="small" />
                ) : (
                  <Text style={styles.submitFeedbackBtnText}>
                    {photoStates[meal] === 'PROCESSING'
                      ? 'Preparing Photo...'
                      : ratings[meal] > 0
                      ? `Submit ${meal.toUpperCase()} Feedback`
                      : 'Select Stars Above'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ))}
        </AnimatedCard>
      </SectionErrorBoundary>

      {/* ======================================================= */}
      {/* 5. NOTIFICATION SETTINGS                                */}
      {/* ======================================================= */}
      <AnimatedCard style={styles.mainSectionCard} delay={280}>
        <View style={styles.sectionHeaderFlex}>
          <View>
            <Text style={styles.sectionTitle}>🔔 Meal Reminders</Text>
            <Text style={styles.sectionSubtitle}>Android native alerts 30 minutes before meal cutoffs.</Text>
          </View>
          <View style={[styles.notifBadge, notifPermissionGranted ? styles.notifBadgeActive : styles.notifBadgeDisabled]}>
            <Text style={styles.notifBadgeText}>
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
            trackColor={{ false: '#334155', true: '#38bdf8' }}
            thumbColor={mealRemindersEnabled ? '#ffffff' : '#94a3b8'}
          />
        </View>

        <TouchableOpacity 
          style={styles.devTestNotifBtn}
          onPress={handleTriggerDevTest}
        >
          <Text style={styles.devTestNotifBtnText}>⚡ Test Notification (Arrives in 5s)</Text>
        </TouchableOpacity>
      </AnimatedCard>

      {/* ======================================================= */}
      {/* 6. ACCOUNT CONTROLS & SIGN OUT                          */}
      {/* ======================================================= */}
      <View style={styles.accountControlsRow}>
        <AnimatedButton 
          style={styles.changePasswordButton} 
          onPress={() => setShowChangePassword(true)}
        >
          <Text style={styles.changePasswordButtonText}>Change Password</Text>
        </AnimatedButton>
        <AnimatedButton 
          style={styles.logoutButton} 
          onPress={logout}
        >
          <Text style={styles.logoutButtonText}>Sign Out</Text>
        </AnimatedButton>
      </View>

      {/* Change Password Modal */}
      <ChangePasswordModal
        visible={showChangePassword}
        onClose={() => setShowChangePassword(false)}
        defaultIdentifier={user?.roll_number || user?.email || ''}
      />

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: 20,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.55)',
    borderRadius: 24,
    padding: 22,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  appBadge: {
    fontSize: 10,
    color: '#edf96b',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  menuIconButton: {
    backgroundColor: 'rgba(237, 249, 107, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(237, 249, 107, 0.3)',
  },
  menuIconText: {
    color: '#edf96b',
    fontSize: 11,
    fontWeight: '800',
  },
  nameText: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 8,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  profileDetail: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  profileDivider: {
    fontSize: 12,
    color: '#475569',
  },
  pointsHighlight: {
    color: '#34d399',
    fontWeight: '800',
  },
  dateRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  dateText: {
    fontSize: 12,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  offlineDataBadge: {
    marginTop: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  offlineDataBadgeText: {
    color: '#fca5a5',
    fontSize: 11,
    fontWeight: '700',
  },
  reminderCard: {
    backgroundColor: 'rgba(254, 240, 138, 0.08)',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(254, 240, 138, 0.3)',
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reminderIcon: {
    fontSize: 22,
    marginRight: 10,
    marginTop: 2,
  },
  reminderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fef08a',
  },
  reminderText: {
    fontSize: 12,
    color: '#e2e8f0',
    marginTop: 2,
    lineHeight: 16,
  },
  reminderButton: {
    backgroundColor: 'rgba(254, 240, 138, 0.25)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fef08a',
  },
  reminderButtonText: {
    color: '#fef08a',
    fontSize: 12,
    fontWeight: '800',
  },
  dashboardGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    alignItems: 'stretch',
    marginBottom: 8,
  },
  infoCard: {
    flex: 1.2,
    minWidth: 280,
    backgroundColor: 'rgba(35, 41, 49, 0.55)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  infoLabel: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  infoValue: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  pointsValue: {
    color: '#34d399',
    fontWeight: '800',
  },
  roleValue: {
    color: '#38bdf8',
  },
  actionsContainer: {
    flex: 1.5,
    minWidth: 280,
    gap: 12,
    justifyContent: 'flex-start',
  },
  actionButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(35, 41, 49, 0.55)',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionIconText: {
    fontSize: 24,
  },
  actionInfo: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 3,
  },
  actionDesc: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 16,
  },

  // Main Section Cards (Leaderboard & Feedback)
  mainSectionCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.55)',
    borderRadius: 24,
    padding: 20,
    marginTop: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  sectionHeaderFlex: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#94a3b8',
    marginBottom: 14,
    lineHeight: 15,
  },

  // Leaderboard styles
  leaderboardHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 8,
    marginBottom: 8,
  },
  leaderboardHeaderCell: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  topThreeRow: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  currentUserRow: {
    borderColor: '#edf96b',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    marginVertical: 2,
    backgroundColor: 'rgba(237, 249, 107, 0.05)',
  },
  leaderboardRankText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '800',
  },
  topThreeRank: {
    fontSize: 18,
  },
  leaderboardName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  boldText: {
    fontWeight: '800',
    color: '#edf96b',
  },
  leaderboardRoll: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 1,
  },
  leaderboardSubText: {
    color: '#94a3b8',
    fontSize: 10,
  },
  leaderboardPoints: {
    color: '#34d399',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyLeaderboardText: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Feedback styles
  ratingMealRow: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    gap: 8,
  },
  mealLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingMealLabel: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    marginRight: 8,
  },
  ratedBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: '#34d399',
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  starsRow: {
    flexDirection: 'row',
    marginVertical: 4,
  },
  starIconContainer: {
    paddingHorizontal: 4,
  },
  starIconText: {
    fontSize: 24,
    color: '#334155',
  },
  starActive: {
    color: '#edf96b',
  },
  commentInput: {
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  photoContainer: {
    marginTop: 4,
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    borderRadius: 12,
    padding: 8,
  },
  photoThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#0f172a',
  },
  photoActionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  photoReplaceBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  photoBtnText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
  },
  photoRemoveBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  photoRemoveText: {
    color: '#f87171',
    fontSize: 11,
    fontWeight: '700',
  },
  addPhotoBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  addPhotoBtnText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },
  submitFeedbackBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.4,
    backgroundColor: '#334155',
  },
  submitFeedbackBtnText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '800',
  },

  accountControlsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  changePasswordButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  changePasswordButtonText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '800',
  },
  logoutButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#edf96b',
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  logoutButtonText: {
    color: '#edf96b',
    fontSize: 13,
    fontWeight: '800',
  },

  // Modal styles for secondary navigation menu
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#232931',
    borderRadius: 24,
    width: '100%',
    maxWidth: 420,
    padding: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  modalCloseBtn: {
    fontSize: 18,
    color: '#94a3b8',
    padding: 4,
    fontWeight: '700',
  },
  modalUserCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalUserName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  modalUserSub: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  modalUserPoints: {
    fontSize: 13,
    fontWeight: '700',
    color: '#34d399',
    marginTop: 6,
  },
  modalMenuSection: {
    gap: 10,
    marginBottom: 18,
  },
  modalMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalMenuIcon: {
    fontSize: 22,
    marginRight: 12,
  },
  modalMenuText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  modalMenuSubText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  modalMenuArrow: {
    fontSize: 16,
    color: '#edf96b',
    fontWeight: '800',
    marginLeft: 8,
  },
  modalLogoutBtn: {
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  modalLogoutText: {
    color: '#fca5a5',
    fontSize: 13,
    fontWeight: '700',
  },
  modalDismissBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalDismissText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  notifBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  notifBadgeActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  notifBadgeDisabled: {
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    borderWidth: 1,
    borderColor: '#64748b',
  },
  notifBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38bdf8',
  },
  notifSettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 14,
    padding: 14,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  notifSettingTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  notifSettingDesc: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  devTestNotifBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  devTestNotifBtnText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default HomeScreen;
