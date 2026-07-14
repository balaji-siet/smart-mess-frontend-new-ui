import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  Switch, 
  ActivityIndicator, 
  ScrollView, 
  Alert,
  Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

const ReservationScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>('today');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverTime, setServerTime] = useState<string>('');
  
  // Developer Bypass state
  const [devBypass, setDevBypass] = useState(false);
  
  // State for the reservations and their window status
  const [reservations, setReservations] = useState<{ breakfast: boolean; lunch: boolean; dinner: boolean }>({
    breakfast: false,
    lunch: false,
    dinner: false
  });
  const [windows, setWindows] = useState<{ breakfast: boolean; lunch: boolean; dinner: boolean }>({
    breakfast: false,
    lunch: false,
    dinner: false
  });
  
  // Display counts returned from successful submits
  const [counts, setCounts] = useState<{ breakfast: number; lunch: number; dinner: number } | null>(null);

  // Helper to format date strings for the backend
  const getDateString = (type: 'today' | 'tomorrow') => {
    const d = new Date();
    if (serverTime) {
      const sTime = new Date(serverTime);
      d.setTime(sTime.getTime());
    }
    if (type === 'tomorrow') {
      d.setDate(d.getDate() + 1);
    }
    return d.toISOString().split('T')[0];
  };

  const targetDate = getDateString(activeTab);

  // Fetch reservations for the selected date
  const fetchReservations = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiUrl}/reservations/today`, {
        params: {
          date: targetDate,
          bypass: devBypass ? 'true' : 'false'
        }
      });
      
      setReservations(response.data.reservations);
      setWindows(response.data.windows);
      setServerTime(response.data.serverTime);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to fetch reservations.';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, [activeTab, devBypass]);

  const handleToggle = (meal: 'breakfast' | 'lunch' | 'dinner') => {
    setReservations(prev => ({
      ...prev,
      [meal]: !prev[meal]
    }));
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const headers: Record<string, string> = {};
      if (devBypass) {
        headers['x-bypass-windows'] = 'shakthi_mess_supervisor_token_xyz';
      }

      const response = await axios.post(`${apiUrl}/reservations`, {
        date: targetDate,
        breakfast: reservations.breakfast,
        lunch: reservations.lunch,
        dinner: reservations.dinner
      }, { headers });

      setCounts(response.data.attendance);
      Alert.alert('Success', 'Your reservations have been saved.');
      fetchReservations();
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to submit reservations.';
      Alert.alert('Reservation Denied', errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const renderMealItem = (
    meal: 'breakfast' | 'lunch' | 'dinner',
    title: string,
    hoursInfo: string,
    emoji: string
  ) => {
    const isReserved = reservations[meal];
    const isOpen = devBypass || windows[meal];
    
    // Choose border color accent depending on the meal
    const borderAccentStyle = meal === 'breakfast' 
      ? { borderLeftColor: '#f97316' } 
      : meal === 'lunch' 
        ? { borderLeftColor: '#2dd4bf' } 
        : { borderLeftColor: '#f43f5e' };

    const badgeStyle = meal === 'breakfast' 
      ? { backgroundColor: 'rgba(249, 115, 22, 0.15)' } 
      : meal === 'lunch' 
        ? { backgroundColor: 'rgba(45, 212, 191, 0.15)' } 
        : { backgroundColor: 'rgba(244, 63, 94, 0.15)' };

    return (
      <View style={[styles.mealCard, borderAccentStyle, !isOpen ? styles.mealCardClosed : {}]}>
        <View style={styles.mealHeader}>
          <View style={styles.mealMeta}>
            <View style={[styles.mealBadge, badgeStyle]}>
              <Text style={styles.mealBadgeText}>{emoji}</Text>
            </View>
            <View>
              <Text style={styles.mealTitle}>{title}</Text>
              <Text style={styles.mealHours}>{hoursInfo}</Text>
            </View>
          </View>
          <View style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeClosed]}>
            <Text style={[styles.badgeText, isOpen ? styles.badgeTextOpen : styles.badgeTextClosed]}>
              {isOpen ? 'WINDOW OPEN' : 'CLOSED'}
            </Text>
          </View>
        </View>

        <View style={styles.mealActions}>
          <View>
            <Text style={styles.statusLabel}>Your Reservation Selection:</Text>
            <Text style={[styles.statusValue, isReserved ? styles.statusYes : styles.statusNo]}>
              {isReserved ? 'Reserved' : 'Not Reserved'}
            </Text>
          </View>
          <Switch 
            value={isReserved}
            onValueChange={() => handleToggle(meal)}
            disabled={!isOpen}
            trackColor={{ false: '#1a1f26', true: '#38bdf8' }}
            thumbColor={isReserved ? '#ffffff' : '#64748b'}
          />
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Dev Bypass Section */}
      <AnimatedCard style={styles.devPanel} delay={0}>
        <View style={styles.devRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.devTitle}>🛠️ Developer Bypass Mode</Text>
            <Text style={styles.devDesc}>Forces reservation windows to stay open for test inputs.</Text>
          </View>
          <Switch 
            value={devBypass}
            onValueChange={setDevBypass}
            trackColor={{ false: '#1a1f26', true: '#f43f5e' }}
            thumbColor={devBypass ? '#ffffff' : '#64748b'}
          />
        </View>
        {serverTime ? (
          <Text style={styles.timeInfo}>Mock Server Time: {new Date(serverTime).toLocaleString()}</Text>
        ) : null}
      </AnimatedCard>

      {/* Tab Selector */}
      <View style={styles.tabsContainer}>
        <AnimatedButton 
          style={[styles.tabButton, activeTab === 'today' ? styles.activeTabButton : {}]}
          onPress={() => {
            setCounts(null);
            setActiveTab('today');
          }}
        >
          <Text style={[styles.tabText, activeTab === 'today' ? styles.activeTabText : {}]}>
            Today ({getDateString('today')})
          </Text>
        </AnimatedButton>
        <AnimatedButton 
          style={[styles.tabButton, activeTab === 'tomorrow' ? styles.activeTabButton : {}]}
          onPress={() => {
            setCounts(null);
            setActiveTab('tomorrow');
          }}
        >
          <Text style={[styles.tabText, activeTab === 'tomorrow' ? styles.activeTabText : {}]}>
            Tomorrow ({getDateString('tomorrow')})
          </Text>
        </AnimatedButton>
      </View>

      {/* Loading state */}
      {loading ? (
        <ActivityIndicator size="large" color="#38bdf8" style={{ marginVertical: 35 }} />
      ) : (
        <View style={styles.cardsList}>
          {renderMealItem('breakfast', 'Breakfast', 'Opens previous evening 6:00 PM - 10:00 PM', '🍳')}
          {renderMealItem('lunch', 'Lunch', 'Opens same day 6:00 AM - 10:00 AM', '🍛')}
          {renderMealItem('dinner', 'Dinner', 'Opens same day 12:00 PM - 4:00 PM', '🍲')}
        </View>
      )}

      {/* Submission Counts Preview */}
      {counts && (
        <AnimatedCard style={styles.countsCard} delay={100}>
          <Text style={styles.countsTitle}>Live Total Attendance Counts for {targetDate}</Text>
          <View style={styles.countsRow}>
            <View style={styles.countItem}>
              <Text style={styles.countNumber}>{counts.breakfast}</Text>
              <Text style={styles.countLabel}>Breakfast</Text>
            </View>
            <View style={styles.countItem}>
              <Text style={styles.countNumber}>{counts.lunch}</Text>
              <Text style={styles.countLabel}>Lunch</Text>
            </View>
            <View style={styles.countItem}>
              <Text style={styles.countNumber}>{counts.dinner}</Text>
              <Text style={styles.countLabel}>Dinner</Text>
            </View>
          </View>
        </AnimatedCard>
      )}

      {/* Submit Button */}
      <AnimatedButton 
        style={[styles.submitButton, saving ? styles.submitButtonDisabled : {}]}
        onPress={handleSubmit}
      >
        {saving ? (
          <ActivityIndicator color="#111827" />
        ) : (
          <Text style={styles.submitButtonText}>Submit Reservations</Text>
        )}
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
    maxWidth: 600,
    alignSelf: 'center',
    padding: 24,
    alignItems: 'stretch',
  },
  devPanel: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 20,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  devRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  devTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  devDesc: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 2,
  },
  timeInfo: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 8,
    fontStyle: 'italic',
  },
  tabsContainer: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#1a1f26',
    borderRadius: 18,
    padding: 4,
    marginBottom: 20,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 14,
  },
  activeTabButton: {
    backgroundColor: '#2d353f',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  activeTabText: {
    color: '#ffffff',
  },
  cardsList: {
    width: '100%',
    gap: 16,
  },
  mealCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderLeftWidth: 5,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  mealCardClosed: {
    opacity: 0.6,
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
    paddingBottom: 12,
    marginBottom: 16,
  },
  mealMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  mealBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  mealBadgeText: {
    fontSize: 18,
  },
  mealTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  mealHours: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeOpen: {
    backgroundColor: 'rgba(45, 212, 191, 0.15)',
  },
  badgeClosed: {
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  badgeTextOpen: {
    color: '#2dd4bf',
  },
  badgeTextClosed: {
    color: '#f43f5e',
  },
  mealActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  statusYes: {
    color: '#38bdf8',
  },
  statusNo: {
    color: '#64748b',
  },
  countsCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    marginTop: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  countsTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  countsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  countItem: {
    alignItems: 'center',
  },
  countNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#38bdf8',
  },
  countLabel: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  submitButton: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '800',
  },
});

export default ReservationScreen;
