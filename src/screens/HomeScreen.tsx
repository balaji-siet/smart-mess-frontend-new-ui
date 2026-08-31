import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  Platform, 
  TouchableOpacity, 
  TextInput, 
  Alert 
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

import { saveProfileCache, getProfileCache } from '../repositories/profileCacheRepository';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp } from '../utils/dateUtils';
import { normalizeRole } from '../utils/roleUtils';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

interface LeaderboardUser {
  name: string;
  roll_number: string;
  department: string;
  hostel_block: string;
  points: number;
}

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout, apiUrl, isSupervisor } = useAuth();
  
  const [studentPoints, setStudentPoints] = useState<number>(user?.points || 0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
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
  const [unreservedTomorrow, setUnreservedTomorrow] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineData, setIsOfflineData] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const fetchUserData = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    if (isOffline && user?.roll_number) {
      // Load offline cache
      try {
        const cached = await getProfileCache(user.roll_number);
        if (cached && cached.payload_json) {
          const payload = cached.payload_json;
          if (payload.points !== undefined) setStudentPoints(payload.points);
          setLastSyncTime(cached.updated_at || null);
          setIsOfflineData(true);
        }
      } catch (e) {
        console.warn('Error reading profile cache:', e);
      }
      return;
    }

    try {
      // 1. Get latest points/profile info
      const profileRes = await axios.get(`${apiUrl}/me`);
      if (profileRes.data && profileRes.data.points !== undefined) {
        setStudentPoints(profileRes.data.points);
        setIsOfflineData(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        // Cache safe profile data in SQLite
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

      // 2. Fetch Leaderboard
      const leaderboardRes = await axios.get(`${apiUrl}/leaderboard`);
      setLeaderboard(leaderboardRes.data || []);

      // 3. Fetch Today's Ratings
      const ratingsRes = await axios.get(`${apiUrl}/ratings/today`);
      const ratingsMap: Record<string, number> = { breakfast: 0, lunch: 0, dinner: 0 };
      const commentsMap: Record<string, string> = { breakfast: '', lunch: '', dinner: '' };
      
      if (ratingsRes.data) {
        ratingsRes.data.forEach((r: { meal_type: string; rating: number; comment: string }) => {
          ratingsMap[r.meal_type] = r.rating;
          commentsMap[r.meal_type] = r.comment || '';
        });
      }
      setRatings(ratingsMap);
      setRatingComments(commentsMap);

      // 4. Smart Reminder Check: Check if tomorrow's reservation is pending
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowDateStr = tomorrow.toISOString().split('T')[0];
      
      const resCheck = await axios.get(`${apiUrl}/reservations/today`, {
        params: { date: tomorrowDateStr }
      });
      
      // If the student has not filled in reservations for tomorrow
      if (resCheck.data && resCheck.data.hasReserved === false) {
        setUnreservedTomorrow(true);
      } else {
        setUnreservedTomorrow(false);
      }

    } catch (err) {
      console.error('Error loading Home Screen data, falling back to cache:', err);
      // Fallback to cache on network failure
      if (user?.roll_number) {
        try {
          const cached = await getProfileCache(user.roll_number);
          if (cached && cached.payload_json) {
            const payload = cached.payload_json;
            if (payload.points !== undefined) setStudentPoints(payload.points);
            setLastSyncTime(cached.updated_at || null);
            setIsOfflineData(true);
          }
        } catch (e) {}
      }
    }
  };

  useEffect(() => {
    fetchUserData();
    const unsubscribe = networkService.on('change', () => {
      fetchUserData();
    });
    return () => {
      networkService.off('change', fetchUserData);
    };
  }, []);


  const handleRateMeal = async (meal: 'breakfast' | 'lunch' | 'dinner', rating: number) => {
    try {
      await axios.post(`${apiUrl}/ratings`, {
        meal_type: meal,
        rating: rating,
        comment: ratingComments[meal] || ''
      });
      
      setRatings(prev => ({ ...prev, [meal]: rating }));
      Alert.alert('Thank You!', `Successfully rated today's ${meal} as ${rating}/5.`);
    } catch (err: any) {
      const errMsg = err.response?.data?.error || 'Failed to submit food rating';
      Alert.alert('Error', errMsg);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Header Banner Card (Alerts style) */}
      <AnimatedCard style={styles.headerCard} delay={0}>
        <Text style={styles.welcomeText}>Welcome Back,</Text>
        <Text style={styles.nameText}>{user?.name || 'Student'}</Text>
        <Text style={styles.taglineText}>Reserve Smart. Save Food. Build Sustainability.</Text>
        
        {isOfflineData && (
          <View style={styles.offlineDataBadge}>
            <Text style={styles.offlineDataBadgeText}>
              📱 OFFLINE DATA • Last synchronized: {formatSyncTimestamp(lastSyncTime)}
            </Text>
          </View>
        )}
      </AnimatedCard>


      {/* Smart Reminder Notification Alert */}
      {unreservedTomorrow && (
        <AnimatedCard style={styles.reminderCard} delay={50}>
          <View style={styles.reminderHeader}>
            <Text style={styles.reminderIcon}>⏰</Text>
            <View>
              <Text style={styles.reminderTitle}>Reservation Pending!</Text>
              <Text style={styles.reminderText}>
                You haven't reserved your meals for tomorrow yet. Reserve now to prevent food waste.
              </Text>
            </View>
          </View>
          <AnimatedButton 
            style={styles.reminderButton}
            onPress={() => navigation.navigate('Reservation')}
          >
            <Text style={styles.reminderButtonText}>Reserve Tomorrow's Meals</Text>
          </AnimatedButton>
        </AnimatedCard>
      )}

      <View style={styles.dashboardGrid}>
        
        {/* Profile Card (Left column) */}
        <AnimatedCard style={styles.infoCard} delay={100}>
          <Text style={styles.sectionTitle}>Profile Details</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Roll Number</Text>
            <Text style={styles.infoValue}>{user?.roll_number}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Department</Text>
            <Text style={styles.infoValue}>{user?.department}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>College Email</Text>
            <Text style={styles.infoValue}>{user?.email}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Participation Points</Text>
            <Text style={[styles.infoValue, styles.pointsValue]}>🏆 {studentPoints} XP</Text>
          </View>
          
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={[styles.infoValue, styles.roleValue]}>{user?.role?.toUpperCase()}</Text>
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

          {isSupervisor && (
            <AnimatedButton 
              style={styles.actionButton}
              onPress={() => navigation.navigate('SupervisorDashboard')}
            >
              <View style={[styles.actionIconContainer, { backgroundColor: 'rgba(244, 63, 94, 0.15)' }]}>
                <Text style={styles.actionIconText}>📊</Text>
              </View>
              <View style={styles.actionInfo}>
                <Text style={styles.actionTitle}>Supervisor Dashboard</Text>
                <Text style={styles.actionDesc}>Review overall attendance, stats, and AI demand predictions.</Text>
              </View>
            </AnimatedButton>
          )}
        </View>
      </View>

      {/* Rate Today's Food Section */}
      <AnimatedCard style={styles.mainSectionCard} delay={150}>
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
                  onPress={() => handleRateMeal(meal, star)}
                  style={styles.starIconContainer}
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
              onBlur={() => ratings[meal] > 0 && handleRateMeal(meal, ratings[meal])}
            />
          </View>
        ))}
      </AnimatedCard>

      {/* Leaderboard Section */}
      <AnimatedCard style={styles.mainSectionCard} delay={200}>
        <Text style={styles.sectionTitle}>🏆 Top Hostel Participants</Text>
        <Text style={styles.sectionSubtitle}>Leaderboard for regular attendance and reservation compliance.</Text>
        
        <View style={styles.leaderboardHeader}>
          <Text style={[styles.leaderboardHeaderCell, { flex: 0.5 }]}>Rank</Text>
          <Text style={[styles.leaderboardHeaderCell, { flex: 2 }]}>Student</Text>
          <Text style={[styles.leaderboardHeaderCell, { flex: 1.2 }]}>Block / Dept</Text>
          <Text style={[styles.leaderboardHeaderCell, { flex: 1, textAlign: 'right' }]}>Points</Text>
        </View>

        {leaderboard.length === 0 ? (
          <Text style={styles.emptyLeaderboardText}>No points recorded yet. Be first on NFC check-in!</Text>
        ) : (
          leaderboard.map((item, idx) => {
            const isTop3 = idx < 3;
            const badgeEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '';
            return (
              <View 
                key={item.roll_number} 
                style={[
                  styles.leaderboardRow, 
                  isTop3 && styles.topThreeRow,
                  styles.currentUserRow
                ]}
              >
                <Text style={[styles.leaderboardRankText, isTop3 && styles.topThreeRank, { flex: 0.5 }]}>
                  {badgeEmoji || `${idx + 1}`}
                </Text>
                <View style={{ flex: 2 }}>
                  <Text style={styles.leaderboardName}>
                    {item.name}
                  </Text>
                  <Text style={styles.leaderboardRoll}>{item.roll_number}</Text>
                </View>
                <View style={{ flex: 1.2 }}>
                  <Text style={styles.leaderboardSubText}>{item.hostel_block || 'N/A'}</Text>
                  <Text style={styles.leaderboardSubText}>{item.department}</Text>
                </View>
                <Text style={[styles.leaderboardPoints, { flex: 1, textAlign: 'right' }]}>
                  {item.points} XP
                </Text>
              </View>
            );
          })
        )}
      </AnimatedCard>

      {/* Sign Out Button */}
      <AnimatedButton style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutButtonText}>Sign Out</Text>
      </AnimatedButton>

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
    maxWidth: 800,
    alignSelf: 'center',
    padding: 24,
    alignItems: 'stretch',
  },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 24,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 4,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  welcomeText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  nameText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#edf96b',
    marginTop: 4,
    marginBottom: 8,
  },
  taglineText: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 18,
  },
  reminderCard: {
    backgroundColor: 'rgba(254, 240, 138, 0.08)',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(254, 240, 138, 0.3)',
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  reminderIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  reminderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fef08a',
  },
  reminderText: {
    fontSize: 12,
    color: '#e2e8f0',
    marginTop: 2,
    lineHeight: 16,
    maxWidth: '90%',
  },
  reminderButton: {
    backgroundColor: 'rgba(254, 240, 138, 0.25)',
    borderRadius: 14,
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
    gap: 20,
    alignItems: 'stretch',
    marginBottom: 20,
  },
  infoCard: {
    flex: 1.2,
    minWidth: 280,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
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
  },
  actionButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  actionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionIconText: {
    fontSize: 20,
  },
  actionInfo: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 2,
  },
  actionDesc: {
    fontSize: 11,
    color: '#94a3b8',
    lineHeight: 15,
  },
  mainSectionCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 24,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  ratingMealRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
    gap: 8,
  },
  mealLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 110,
  },
  ratingMealLabel: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    marginRight: 6,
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
  },
  starIconContainer: {
    paddingHorizontal: 4,
  },
  starIconText: {
    fontSize: 22,
    color: '#334155',
  },
  starActive: {
    color: '#edf96b',
  },
  commentInput: {
    flex: 1,
    minWidth: 180,
    height: 38,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: '#ffffff',
    fontSize: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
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
    borderBottomColor: '#1a1f26',
  },
  topThreeRow: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  currentUserRow: {
    borderColor: '#edf96b',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 8,
    marginVertical: 2,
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
    fontSize: 12,
    fontWeight: '600',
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
  logoutButton: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#edf96b',
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 40,
    backgroundColor: 'transparent',
  },
  logoutButtonText: {
    color: '#edf96b',
    fontSize: 14,
    fontWeight: '800',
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
});


export default HomeScreen;
