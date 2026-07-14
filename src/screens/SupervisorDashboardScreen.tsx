import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  ActivityIndicator, 
  Alert,
  TextInput,
  Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

interface Forecast {
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner';
  predicted_count: number;
}

interface HistoryRecord {
  date: string;
  breakfast_count: number;
  lunch_count: number;
  dinner_count: number;
}

type SupervisorDashboardNavigationProp = NativeStackNavigationProp<RootStackParamList, 'SupervisorDashboard'>;

interface Props {
  navigation: SupervisorDashboardNavigationProp;
}

const SupervisorDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, logout, user } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [todayCounts, setTodayCounts] = useState({ breakfast_count: 0, lunch_count: 0, dinner_count: 0 });
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [activeFilter, setActiveFilter] = useState<'Today' | 'Last 7 days' | 'Last month'>('Today');

  // History Range
  const [startDate, setStartDate] = useState('2026-05-01');
  const [endDate, setEndDate] = useState('2026-07-31');
  const [historyData, setHistoryData] = useState<HistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Trigger Notifications Section
  const [triggerMeal, setTriggerMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
  const [triggerDate, setTriggerDate] = useState('2026-07-03');
  const [triggerTime, setTriggerTime] = useState('10:00 PM');
  const [triggerPhone, setTriggerPhone] = useState('8015667502');
  const [triggering, setTriggering] = useState(false);
  const [notificationLog, setNotificationLog] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Today Attendance
      const todayRes = await axios.get(`${apiUrl}/attendance/today`);
      setTodayCounts(todayRes.data);
      
      // 2. Fetch AI Forecasts
      const forecastRes = await axios.get(`${apiUrl}/forecasts`);
      setForecasts(forecastRes.data);
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', 'Failed to fetch supervisor dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    setHistoryLoading(true);
    setHistoryData([]);
    try {
      const res = await axios.get(`${apiUrl}/attendance/history`, {
        params: { start: startDate, end: endDate }
      });
      setHistoryData(res.data);
    } catch (err: any) {
      Alert.alert('History Error', err.response?.data?.error || 'Failed to fetch history range.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const triggerNotification = async () => {
    setTriggering(true);
    setNotificationLog('');
    try {
      const res = await axios.post(`${apiUrl}/debug/trigger-notification`, {
        mealType: triggerMeal,
        date: triggerDate,
        time: triggerTime,
        phoneNumber: triggerPhone
      });
      
      const text = `Notification successfully triggered for ${triggerMeal} on ${triggerDate} at ${triggerTime}!\nSent to: ${triggerPhone}\nConfirmed Attendance Count: ${res.data.count}\nCheck the backend console output to read the generated SMS log.`;
      setNotificationLog(text);
      Alert.alert('Notification Dispatched', 'Summary cutoff trigger executed.');
      fetchData(); // Refresh counts
    } catch (err: any) {
      Alert.alert('Trigger Error', err.response?.data?.error || 'Failed to trigger notification.');
    } finally {
      setTriggering(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchHistory();
  }, []);

  // Compute stats for Center screen
  const totalConfirmedToday = todayCounts.breakfast_count + todayCounts.lunch_count + todayCounts.dinner_count;
  // Calculate matched ratio/score out of a target (e.g. base expected demand = 150 meals per day)
  const maxTarget = forecasts.length > 0 ? forecasts.reduce((acc, f) => acc + f.predicted_count, 0) : 240;
  const matchScore = maxTarget > 0 ? Math.min(10, Math.round((totalConfirmedToday / maxTarget) * 10)) : 7;
  const scoreText = matchScore >= 8 ? 'OPTIMAL' : matchScore >= 5 ? 'GOOD' : 'UNDERFLOW';

  const renderHistoryChart = () => {
    if (historyData.length === 0) {
      return (
        <View style={styles.chartPlaceholder}>
          <Text style={styles.placeholderText}>No history data within range.</Text>
        </View>
      );
    }

    const visibleData = historyData.slice(-7);
    const maxVal = Math.max(
      ...visibleData.map(d => Math.max(d.breakfast_count, d.lunch_count, d.dinner_count)),
      50
    );
    const heightScale = 100 / maxVal;

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartLegendTitle}>History Analysis (Daily Scans)</Text>
        <View style={styles.barsContainer}>
          {visibleData.map((d, index) => {
            const dateParts = d.date.split('-');
            const shortDate = `${dateParts[1]}/${dateParts[2]}`;
            
            return (
              <View key={index} style={styles.barGroup}>
                <View style={styles.barsRow}>
                  <View style={[styles.bar, { height: Math.max(5, d.breakfast_count * heightScale), backgroundColor: '#38bdf8' }]} />
                  <View style={[styles.bar, { height: Math.max(5, d.lunch_count * heightScale), backgroundColor: '#2dd4bf' }]} />
                  <View style={[styles.bar, { height: Math.max(5, d.dinner_count * heightScale), backgroundColor: '#f43f5e' }]} />
                </View>
                <Text style={styles.barLabel}>{shortDate}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#38bdf8' }]} />
            <Text style={styles.legendText}>Breakfast</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#2dd4bf' }]} />
            <Text style={styles.legendText}>Lunch</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#f43f5e' }]} />
            <Text style={styles.legendText}>Dinner</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Top Header Row */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.welcomeText}>System Panel</Text>
          <Text style={styles.nameText}>Dashboard</Text>
        </View>
        <AnimatedButton style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </AnimatedButton>
      </View>

      {/* Pill Filter Row styled exactly like the Center screen */}
      <View style={styles.filterRow}>
        {(['Today', 'Last 7 days', 'Last month'] as const).map((filter) => (
          <AnimatedButton
            key={filter}
            style={[styles.filterPill, activeFilter === filter ? styles.filterPillActive : {}]}
            onPress={() => setActiveFilter(filter)}
          >
            <Text style={[styles.filterText, activeFilter === filter ? styles.filterTextActive : {}]}>{filter}</Text>
          </AnimatedButton>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#38bdf8" style={{ marginVertical: 40 }} />
      ) : (
        <>
          {/* Wellness Score Circular Gauge Card */}
          <AnimatedCard style={styles.gaugeCard} delay={100}>
            <Text style={styles.gaugeHeader}>Mess Activity Score</Text>
            <View style={styles.gaugeSubHeaderRow}>
              <Text style={styles.gaugeSubHeaderSymbol}>📈</Text>
              <Text style={styles.gaugeSubHeaderText}>+13% occupancy this week</Text>
            </View>

            {/* Circular Gauge Ring */}
            <View style={styles.gaugeOuter}>
              <View style={styles.gaugeArc}>
                <View style={styles.gaugeCenterTextWrapper}>
                  <Text style={styles.gaugeValue}>{matchScore} <Text style={styles.gaugeDenominator}>/ 10</Text></Text>
                  <View style={styles.badgeContainer}>
                    <Text style={styles.badgeText}>{scoreText}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Profile Row beneath gauge */}
            <View style={styles.profileRow}>
              <View style={styles.profileAvatarPlaceholder}>
                <Text style={styles.profileAvatarText}>👨‍✈️</Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{user?.name || 'Mess Master'}</Text>
                <Text style={styles.profileRole}>Logged as {user?.role || 'supervisor'}</Text>
              </View>
            </View>
          </AnimatedCard>

          {/* Grid Stats Cards (Heart Rate / Calories layout style) */}
          <View style={styles.statsGrid}>
            <AnimatedCard style={styles.statCard} delay={120}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Breakfast Bookings</Text>
                <Text style={styles.statIcon}>☕</Text>
              </View>
              <Text style={styles.statNumber}>{todayCounts.breakfast_count}</Text>
              <Text style={styles.statSubText}>Today breakfast count</Text>
            </AnimatedCard>

            <AnimatedCard style={styles.statCard} delay={140}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Lunch Bookings</Text>
                <Text style={styles.statIcon}>☀️</Text>
              </View>
              <Text style={styles.statNumber}>{todayCounts.lunch_count}</Text>
              <Text style={styles.statSubText}>Today lunch count</Text>
            </AnimatedCard>

            <AnimatedCard style={styles.statCard} delay={160}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Dinner Bookings</Text>
                <Text style={styles.statIcon}>🌙</Text>
              </View>
              <Text style={styles.statNumber}>{todayCounts.dinner_count}</Text>
              <Text style={styles.statSubText}>Today dinner count</Text>
            </AnimatedCard>
          </View>

          <View style={[styles.statsGrid, { marginTop: 16 }]}>
            <AnimatedCard style={[styles.statCard, { minWidth: '100%' }]} delay={200}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Expected AI Demand</Text>
                <Text style={styles.statIcon}>🤖</Text>
              </View>
              <Text style={styles.statNumber}>{maxTarget}</Text>
              <Text style={styles.statSubText}>Based on predictive model</Text>
            </AnimatedCard>
          </View>
        </>
      )}

      {/* History Section */}
      <Text style={styles.sectionTitle}>Daily Attendance History</Text>
      <AnimatedCard style={styles.historyCard} delay={250}>
        <View style={styles.dateInputsRow}>
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>Start Date</Text>
            <TextInput 
              style={styles.dateInput} 
              value={startDate} 
              onChangeText={setStartDate} 
              placeholder="YYYY-MM-DD" 
              placeholderTextColor="#64748b"
            />
          </View>
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>End Date</Text>
            <TextInput 
              style={styles.dateInput} 
              value={endDate} 
              onChangeText={setEndDate} 
              placeholder="YYYY-MM-DD" 
              placeholderTextColor="#64748b"
            />
          </View>
        </View>

        <AnimatedButton style={styles.fetchBtn} onPress={fetchHistory}>
          {historyLoading ? <ActivityIndicator color="#111827" /> : <Text style={styles.fetchBtnText}>Fetch History & Chart</Text>}
        </AnimatedButton>

        {historyLoading ? (
          <ActivityIndicator size="small" color="#38bdf8" style={{ marginTop: 20 }} />
        ) : (
          renderHistoryChart()
        )}
      </AnimatedCard>

      {/* Cutoff Debug Tools */}
      <Text style={styles.sectionTitle}>Cutoff Dispatcher</Text>
      <AnimatedCard style={styles.debugCard} delay={300}>
        <Text style={styles.debugIntro}>Simulate cutoff calculations. This triggers compilation of reports and sends SMS summaries.</Text>
        <View style={styles.dateInputsRow}>
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>Meal Type</Text>
            <View style={styles.mealSelectorRow}>
              {(['breakfast', 'lunch', 'dinner'] as const).map(meal => (
                <AnimatedButton 
                  key={meal} 
                  style={[styles.mealSelectBtn, triggerMeal === meal ? styles.mealSelectBtnActive : {}]}
                  onPress={() => setTriggerMeal(meal)}
                >
                  <Text style={[styles.mealSelectText, triggerMeal === meal ? styles.mealSelectTextActive : {}]}>
                    {meal.toUpperCase()}
                  </Text>
                </AnimatedButton>
              ))}
            </View>
          </View>
          
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>Target Date</Text>
            <TextInput 
              style={styles.dateInput} 
              value={triggerDate} 
              onChangeText={setTriggerDate} 
            />
          </View>
        </View>

        <View style={styles.dateInputsRow}>
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>Cutoff Time</Text>
            <TextInput 
              style={styles.dateInput} 
              value={triggerTime} 
              onChangeText={setTriggerTime} 
              placeholder="e.g. 10:00 PM"
              placeholderTextColor="#64748b"
            />
          </View>
          
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput 
              style={styles.dateInput} 
              value={triggerPhone} 
              onChangeText={setTriggerPhone} 
              placeholder="e.g. 8015667502"
              placeholderTextColor="#64748b"
              keyboardType="phone-pad"
            />
          </View>
        </View>

        <AnimatedButton style={styles.triggerBtn} onPress={triggerNotification}>
          {triggering ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.triggerBtnText}>Trigger Cutoff SMS</Text>}
        </AnimatedButton>

        {notificationLog ? (
          <View style={styles.logBox}>
            <Text style={styles.logText}>{notificationLog}</Text>
          </View>
        ) : null}
      </AnimatedCard>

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
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeText: {
    color: '#64748b',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  nameText: {
    color: '#edf96b',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: '#232931',
    borderWidth: 1,
    borderColor: '#f43f5e',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  logoutText: {
    color: '#f43f5e',
    fontWeight: '800',
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#1a1f26',
    borderRadius: 18,
    padding: 4,
    marginBottom: 24,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 14,
  },
  filterPillActive: {
    backgroundColor: '#2d353f',
  },
  filterText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#edf96b',
  },
  gaugeCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 36,
    padding: 24,
    alignItems: 'center',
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
  gaugeHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 2,
  },
  gaugeSubHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  gaugeSubHeaderSymbol: {
    fontSize: 12,
    marginRight: 4,
  },
  gaugeSubHeaderText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  gaugeOuter: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  gaugeArc: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 12,
    borderColor: '#1a1f26',
    borderTopColor: '#38bdf8',
    borderRightColor: '#38bdf8',
    transform: [{ rotate: '45deg' }],
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },
  gaugeCenterTextWrapper: {
    transform: [{ rotate: '-45deg' }],
    alignItems: 'center',
  },
  gaugeValue: {
    fontSize: 36,
    fontWeight: '900',
    color: '#edf96b',
  },
  gaugeDenominator: {
    fontSize: 16,
    color: '#64748b',
  },
  badgeContainer: {
    backgroundColor: '#edf96b',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
  },
  badgeText: {
    color: '#1a1f26',
    fontSize: 9,
    fontWeight: '800',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1f26',
    borderRadius: 20,
    padding: 12,
    width: '100%',
    borderWidth: 1,
    borderColor: '#2e3640',
  },
  profileAvatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#2d353f',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  profileAvatarText: {
    fontSize: 18,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#edf96b',
  },
  profileRole: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  statIcon: {
    fontSize: 16,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: '#edf96b',
    marginBottom: 4,
  },
  statSubText: {
    fontSize: 10,
    color: '#94a3b8',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 16,
    marginBottom: 12,
    paddingLeft: 4,
  },
  nfcShortcutsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  shortcutCard: {
    flex: 1,
    minWidth: 120,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderLeftWidth: 4,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  shortcutEmoji: {
    fontSize: 20,
    marginBottom: 6,
  },
  shortcutTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#edf96b',
    textAlign: 'center',
  },
  historyCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 24,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  dateInputsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dateInputGroup: {
    flex: 1,
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateInput: {
    backgroundColor: '#1a1f26',
    borderWidth: 1,
    borderColor: '#2e3640',
    borderRadius: 12,
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  fetchBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  fetchBtnText: {
    color: '#111827',
    fontWeight: '800',
    fontSize: 13,
  },
  chartContainer: {
    marginTop: 10,
    backgroundColor: 'rgba(26, 31, 38, 0.45)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  chartLegendTitle: {
    color: '#edf96b',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 16,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
    borderBottomWidth: 1,
    borderBottomColor: '#2e3640',
    paddingBottom: 6,
  },
  barGroup: {
    alignItems: 'center',
    flex: 1,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    marginBottom: 4,
  },
  bar: {
    width: 5,
    borderRadius: 3,
  },
  barLabel: {
    color: '#64748b',
    fontSize: 9,
    marginTop: 4,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  legendText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  chartPlaceholder: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1f26',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2e3640',
  },
  placeholderText: {
    color: '#64748b',
    fontSize: 12,
  },
  debugCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1.5,
    borderRadius: 28,
    padding: 20,
    marginBottom: 40,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  debugIntro: {
    color: '#94a3b8',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 16,
  },
  mealSelectorRow: {
    flexDirection: 'row',
    backgroundColor: '#1a1f26',
    borderWidth: 1,
    borderColor: '#2e3640',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  mealSelectBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  mealSelectBtnActive: {
    backgroundColor: '#f43f5e',
  },
  mealSelectText: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '800',
  },
  mealSelectTextActive: {
    color: '#ffffff',
  },
  triggerBtn: {
    backgroundColor: '#f43f5e',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  triggerBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  logBox: {
    marginTop: 16,
    backgroundColor: '#1a1f26',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2e3640',
  },
  logText: {
    color: '#2dd4bf',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    lineHeight: 15,
  }
});

export default SupervisorDashboardScreen;
