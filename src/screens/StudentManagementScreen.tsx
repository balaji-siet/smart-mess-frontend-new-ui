import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  TextInput,
  Platform,
  RefreshControl,
  Alert,
  ListRenderItemInfo
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_STUDENTS } from '../data/demoData';
import CacheService from '../services/CacheService';
import { perfLogger } from '../services/performanceLogger';

interface StudentItem {
  _id?: string;
  id?: string;
  name: string;
  roll_number: string;
  department: string;
  hostel_block?: string;
  points?: number;
  status?: string;
  email?: string;
}

export const StudentManagementScreen: React.FC = () => {
  const { apiUrl } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [isDemoStudents, setIsDemoStudents] = useState<boolean>(false);
  const [search, setSearch] = useState('');
  const isFirstRender = useRef(true);

  const fetchStudents = async (searchQuery?: string) => {
    perfLogger.start('StudentDirectory_fetch');
    try {
      setLoading(true);
      const queryParam = searchQuery ? `?search=${encodeURIComponent(searchQuery)}` : '';
      const res = await ApiService.get(`${apiUrl}/students${queryParam}`);
      const display = getDisplayData(
        res.data,
        DEMO_STUDENTS,
        (data) => Array.isArray(data) && data.length > 0
      );
      setStudents(display.data);
      setIsDemoStudents(display.isDemo);
      if (!searchQuery) {
        CacheService.set('STUDENT_ROSTER_CACHE', display.data).catch(() => {});
      }
      perfLogger.end('StudentDirectory_fetch', { count: display.data.length, isDemo: display.isDemo });
    } catch (err) {
      console.warn('Fetch students error, using demo roster:', err);
      const display = getDisplayData(null, DEMO_STUDENTS);
      setStudents(display.data);
      setIsDemoStudents(display.isDemo);
      perfLogger.end('StudentDirectory_fetch', { mode: 'fallback' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    CacheService.get<StudentItem[]>('STUDENT_ROSTER_CACHE').then(cached => {
      if (cached && Array.isArray(cached) && cached.length > 0) {
        setStudents(cached);
        setLoading(false);
      }
      fetchStudents();
    }).catch(() => {
      fetchStudents();
    });
  }, []);

  // Debounced server search when search input changes (skips duplicate mount fetch)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchStudents(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStudents(search);
  };

  const resetReservationDevice = async (student: StudentItem) => {
    const studentId = student._id || student.id;
    if (!studentId) {
      Alert.alert('Reset Unavailable', 'Student identifier is missing.');
      return;
    }
    if (isDemoStudents || String(studentId).startsWith('demo_')) {
      Alert.alert('Demo Data', 'Reservation device reset is disabled for sample student records.');
      return;
    }
    Alert.alert(
      'Reset Reservation Device',
      `Allow ${student.name} to register a new reservation device? The old device token will stop working immediately.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await ApiService.post(`${apiUrl}/students/${studentId}/reservation-device/reset`, {});
              Alert.alert('Device Reset', 'The student can register a new reservation device on the next secure reservation attempt.');
            } catch (err: any) {
              Alert.alert('Reset Failed', err.response?.data?.error || 'Reservation device could not be reset.');
            }
          }
        }
      ]
    );
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return students;
    const lower = search.toLowerCase();
    return students.filter(s =>
      (s.name && s.name.toLowerCase().includes(lower)) ||
      (s.roll_number && s.roll_number.toLowerCase().includes(lower)) ||
      (s.department && s.department.toLowerCase().includes(lower))
    );
  }, [students, search]);

  const renderHeader = () => (
    <AnimatedCard style={styles.headerCard} delay={50}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={styles.badge}>SUPERVISOR DIRECTORY</Text>
        {isDemoStudents && <DemoBadge text="DEMO" />}
      </View>
      <Text style={styles.title}>Student Directory & Roster</Text>
      <Text style={styles.subtitle}>
        Total Registered Active Students: <Text style={styles.highlightText}>{students.length}</Text>
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search by Roll Number, Name, or Department..."
        placeholderTextColor="#64748b"
        value={search}
        onChangeText={setSearch}
      />
    </AnimatedCard>
  );

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <AnimatedCard style={styles.emptyCard} delay={100}>
        <Text style={styles.emptyText}>No matching student records found.</Text>
      </AnimatedCard>
    );
  };

  const renderItem = useCallback(({ item: std, index: idx }: ListRenderItemInfo<StudentItem>) => {
    const name = std.name || 'Student';
    const initial = ((name.trim() || 'S')[0] || 'S').toUpperCase();
    const roll = std.roll_number || 'N/A';
    const dept = std.department || 'General';
    const block = std.hostel_block || 'Hostel';
    const points = std.points ?? 0;

    return (
      <SectionErrorBoundary sectionName="Student Card">
        <AnimatedCard style={styles.studentCard} delay={Math.min(idx * 20, 200)}>
          <View style={styles.studentHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.studentName}>{name}</Text>
              <Text style={styles.studentRoll}>{roll}</Text>
            </View>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>{std.status?.toUpperCase() || 'ACTIVE'}</Text>
            </View>
          </View>

          <View style={styles.detailsRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaLabel}>DEPT</Text>
              <Text style={styles.metaValue}>{dept}</Text>
            </View>
            <View style={styles.metaChip}>
              <Text style={styles.metaLabel}>HOSTEL</Text>
              <Text style={styles.metaValue}>{block}</Text>
            </View>
            <View style={[styles.metaChip, { borderColor: 'rgba(237, 249, 107, 0.3)' }]}>
              <Text style={styles.metaLabel}>POINTS</Text>
              <Text style={[styles.metaValue, { color: '#edf96b' }]}>🏆 {points} XP</Text>
            </View>
          </View>
          <AnimatedButton style={styles.resetDeviceButton} onPress={() => resetReservationDevice(std)}>
            <Text style={styles.resetDeviceButtonText}>Reset Reservation Device</Text>
          </AnimatedButton>
        </AnimatedCard>
      </SectionErrorBoundary>
    );
  }, [apiUrl, isDemoStudents]);

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={(item, index) => item.roll_number || item._id || item.id || String(index)}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.content}
        initialNumToRender={20}
        maxToRenderPerBatch={20}
        windowSize={5}
        removeClippedSubviews={Platform.OS !== 'web'}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#edf96b" />}
        ListFooterComponent={
          loading ? <ActivityIndicator size="large" color="#edf96b" style={{ marginVertical: 30 }} /> : null
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#181d23',
  },
  content: {
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    padding: 20,
    gap: 12,
  },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 8,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  badge: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#edf96b',
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 16,
  },
  highlightText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  searchInput: {
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13,
    color: '#ffffff',
  },
  studentCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 8,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  studentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    paddingBottom: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(237, 249, 107, 0.15)',
    borderWidth: 1,
    borderColor: '#edf96b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#edf96b',
    fontSize: 18,
    fontWeight: '900',
  },
  studentName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  studentRoll: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38bdf8',
    marginTop: 2,
  },
  statusBadge: {
    backgroundColor: 'rgba(45, 212, 191, 0.15)',
    borderWidth: 1,
    borderColor: '#2dd4bf',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#2dd4bf',
    fontSize: 10,
    fontWeight: '800',
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metaChip: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    marginBottom: 2,
  },
  metaValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  emptyCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
  resetDeviceButton: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  resetDeviceButtonText: {
    color: '#fca5a5',
    fontSize: 11,
    fontWeight: '800',
  }
});

export default StudentManagementScreen;
