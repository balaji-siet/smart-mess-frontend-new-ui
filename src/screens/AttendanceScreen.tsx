import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TextInput, Alert, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_STUDENT_ATTENDANCE, DEMO_STUDENTS } from '../data/demoData';

const AttendanceScreen: React.FC = () => {
  const { apiUrl, user, isSupervisor } = useAuth();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [isDemoData, setIsDemoData] = useState<boolean>(false);
  const [searchRoll, setSearchRoll] = useState('');
  const [searchedRoll, setSearchedRoll] = useState('');

  const fetchAttendance = async (roll?: string) => {
    const targetRoll = roll || searchRoll;
    if (isSupervisor && !targetRoll.trim()) {
      Alert.alert('Validation Error', 'Please enter a student Roll Number.');
      return;
    }

    try {
      setLoading(true);
      let url = `${apiUrl}/nfc/attendance/me`;
      if (isSupervisor) {
        url = `${apiUrl}/nfc/attendance/student/${targetRoll.trim().toUpperCase()}`;
      }
      const res = await axios.get(url);
      const studentName = user?.name || 'Arun Kumar';
      const defaultData = {
        ...DEMO_STUDENT_ATTENDANCE,
        student_name: isSupervisor ? (DEMO_STUDENTS.find(s => s.roll_number.toLowerCase() === targetRoll.trim().toLowerCase())?.name || targetRoll.trim().toUpperCase()) : studentName,
        roll_number: isSupervisor ? targetRoll.trim().toUpperCase() : (user?.roll_number || 'STU001'),
      };
      const display = getDisplayData(
        res.data,
        defaultData,
        (d) => !!(d && (d.today_status || (Array.isArray(d.history) && d.history.length > 0)))
      );
      setData(display.data);
      setIsDemoData(display.isDemo);
      if (isSupervisor) {
        setSearchedRoll(targetRoll.trim().toUpperCase());
      }
    } catch (err: any) {
      console.warn('Error fetching student attendance, using demo data:', err);
      const studentName = user?.name || 'Arun Kumar';
      const matched = isSupervisor ? DEMO_STUDENTS.find(s => s.roll_number.toLowerCase() === targetRoll.trim().toLowerCase()) : null;
      const defaultData = {
        ...DEMO_STUDENT_ATTENDANCE,
        student_name: matched?.name || (isSupervisor ? targetRoll.trim().toUpperCase() : studentName),
        roll_number: isSupervisor ? targetRoll.trim().toUpperCase() : (user?.roll_number || 'STU001'),
        department: matched?.department || user?.department || 'CSE'
      };
      const display = getDisplayData(null, defaultData);
      setData(display.data);
      setIsDemoData(display.isDemo);
      if (isSupervisor) {
        setSearchedRoll(targetRoll.trim().toUpperCase());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSupervisor) {
      fetchAttendance();
    }
  }, [user, isSupervisor]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#edf96b" />
      </View>
    );
  }

  const history = data?.history || [];
  const pct = data?.attendance_percentage ?? 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Header card styled like the alerts status banner */}
      <View style={styles.cardHeader}>
        <View style={styles.headerLeftIcon}>
          <Text style={styles.headerIconText}>⚡</Text>
        </View>
        <View style={styles.headerContent}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.cardHeaderTitle}>Live Mess Attendance</Text>
            {isDemoData && <DemoBadge text="DEMO" />}
          </View>
          <Text style={styles.cardHeaderSubtitle}>
            {isSupervisor 
              ? 'Query check-in status and attendance history of hostel students.' 
              : 'Verify your mess entry at the entrance attendance terminal.'}
          </Text>
        </View>
        <View style={styles.headerIndicator} />
      </View>

      {/* Supervisor Search Bar */}
      {isSupervisor && (
        <AnimatedCard style={styles.searchCard} delay={50}>
          <Text style={styles.searchTitle}>Student Lookup</Text>
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="e.g. STU001 or RA1001"
              placeholderTextColor="#64748b"
              value={searchRoll}
              onChangeText={setSearchRoll}
              autoCapitalize="characters"
            />
            <AnimatedButton style={styles.searchBtn} onPress={() => fetchAttendance()}>
              <Text style={styles.searchBtnText}>Search</Text>
            </AnimatedButton>
          </View>
        </AnimatedCard>
      )}

      {/* Supervisor Student Info Header */}
      {isSupervisor && data && (
        <View style={styles.studentInfoCard}>
          <Text style={styles.studentInfoLabel}>Viewing Attendance for:</Text>
          <Text style={styles.studentInfoName}>{data.student_name}</Text>
          <Text style={styles.studentInfoRoll}>Roll Number: {searchedRoll}</Text>
        </View>
      )}

      {/* Empty State for Supervisor */}
      {isSupervisor && !data && (
        <AnimatedCard style={styles.card} delay={100}>
          <Text style={styles.emptyText}>
            No student record selected. Enter a valid student roll number in the search bar above to view their details.
          </Text>
        </AnimatedCard>
      )}

      {data && (
        <SectionErrorBoundary sectionName="Student Attendance Record">
          {/* Stats Grid */}
          <View style={styles.grid}>
            {/* Status Card */}
            <AnimatedCard style={[styles.card, styles.statusCard]} delay={100}>
              <Text style={styles.cardLabel}>Today's Status</Text>
              <Text style={[styles.statusText, data?.today_status === 'Present' ? styles.presentText : styles.absentText]}>
                {data?.today_status || 'Absent'}
              </Text>
              {data?.entry_time && (
                <View style={styles.timeBadge}>
                  <Text style={styles.timeBadgeText}>⏱️ Entry: {data.entry_time} ({(data.meal_type || 'meal').toUpperCase()})</Text>
                </View>
              )}
            </AnimatedCard>

            {/* Percentage Circular Ring Card */}
            <AnimatedCard style={[styles.card, styles.pctCard]} delay={150}>
              <Text style={styles.cardLabel}>Attendance Rate</Text>
              <View style={styles.progressCircle}>
                <Text style={styles.pctText}>{pct}%</Text>
              </View>
              <Text style={styles.pctSub}>Reserved vs Attended</Text>
            </AnimatedCard>
          </View>

          {/* History List */}
          <AnimatedCard style={styles.historyCard} delay={200}>
            <Text style={styles.sectionTitle}>Attendance History</Text>
            {history.length === 0 ? (
              <Text style={styles.emptyText}>No attendance records found yet.</Text>
            ) : (
              history.map((item: any, idx: number) => (
                <View key={item.date ? `${item.date}-${idx}` : idx} style={styles.historyRow}>
                  <View>
                    <Text style={styles.historyDate}>{item.date || 'Today'}</Text>
                    <Text style={styles.historyMeal}>{(item.meal_type || 'meal').toUpperCase()}</Text>
                  </View>
                  <View style={[styles.statusBadge, (item.status || '').toLowerCase() === 'present' ? styles.presentBadge : styles.absentBadge]}>
                    <Text style={styles.statusBadgeText}>{(item.status || 'ABSENT').toUpperCase()}</Text>
                  </View>
                </View>
              ))
            )}
          </AnimatedCard>
        </SectionErrorBoundary>
      )}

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
    gap: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    backgroundColor: 'rgba(237, 249, 107, 0.35)',
    borderRadius: 24,
    padding: 16,
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#edf96b',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  headerLeftIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerIconText: {
    fontSize: 18,
  },
  headerContent: {
    flex: 1,
  },
  cardHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1a1f26',
    marginBottom: 2,
  },
  cardHeaderSubtitle: {
    fontSize: 11,
    color: '#4a5568',
    lineHeight: 15,
  },
  headerIndicator: {
    width: 8,
    height: 24,
    borderRadius: 4,
    backgroundColor: '#1a1f26',
    marginLeft: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  card: {
    flex: 1,
    minWidth: 240,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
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
  statusCard: {
    borderLeftWidth: 5,
    borderLeftColor: '#edf96b',
  },
  pctCard: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  statusText: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
  },
  presentText: {
    color: '#2dd4bf',
  },
  absentText: {
    color: '#edf96b',
  },
  timeBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  timeBadgeText: {
    fontSize: 9,
    color: '#38bdf8',
    fontWeight: '700',
  },
  progressCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 8,
    borderColor: '#1a1f26',
    borderTopColor: '#38bdf8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  pctText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  pctSub: {
    fontSize: 11,
    color: '#64748b',
  },
  historyCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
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
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 20,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
  },
  historyDate: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  historyMeal: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  presentBadge: {
    backgroundColor: 'rgba(45, 212, 191, 0.15)',
  },
  absentBadge: {
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  searchCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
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
  searchTitle: {
    color: '#edf96b',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 12,
  },
  searchInput: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    color: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  searchBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 14,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBtnText: {
    color: '#1a1f26',
    fontSize: 13,
    fontWeight: '800',
  },
  studentInfoCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.35)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  studentInfoLabel: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  studentInfoName: {
    color: '#edf96b',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  studentInfoRoll: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '700',
  },
});

export default AttendanceScreen;
