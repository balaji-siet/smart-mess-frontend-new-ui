import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import axios from 'axios';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_SUPERVISOR_STATS, DEMO_LIVE_SCANS } from '../data/demoData';

interface ScanUpdate {
  student_name: string;
  roll_number: string;
  department: string;
  hostel_block: string;
  meal_type: string;
  entry_time: string;
  date: string;
}

const NfcAttendanceDashboardScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const { socket } = useSocket();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [recentScans, setRecentScans] = useState<ScanUpdate[]>([]);
  const [isDemoData, setIsDemoData] = useState<boolean>(false);

  const fallbackStats = {
    total_students: DEMO_SUPERVISOR_STATS.totalStudents,
    total_reserved: DEMO_SUPERVISOR_STATS.lunchReserved,
    actual_attendance: DEMO_SUPERVISOR_STATS.lunchAttendance,
    not_attended: DEMO_SUPERVISOR_STATS.lunchReserved - DEMO_SUPERVISOR_STATS.lunchAttendance,
    attendance_percentage: DEMO_SUPERVISOR_STATS.attendanceRate
  };

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${apiUrl}/nfc/attendance/today`);
      const display = getDisplayData(
        res.data,
        fallbackStats,
        (d) => !!(d && (d.total_students || d.total_reserved || d.actual_attendance))
      );
      setStats(display.data);
      setIsDemoData(display.isDemo);
    } catch (err) {
      console.warn('Error fetching today attendance stats, using demo data:', err);
      const display = getDisplayData(null, fallbackStats);
      setStats(display.data);
      setIsDemoData(display.isDemo);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();

    // Initialize scans with demo scans if live stream is idle
    const scanDisplay = getDisplayData(null, DEMO_LIVE_SCANS as ScanUpdate[]);
    setRecentScans(scanDisplay.data);

    if (socket) {
      socket.on('nfc:attendance_update', (data: ScanUpdate) => {
        setRecentScans((prev) => [data, ...prev].slice(0, 15));
        fetchStats(); // Update aggregated metrics instantly
      });
    }

    return () => {
      if (socket) {
        socket.off('nfc:attendance_update');
      }
    };
  }, [socket]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0ea5e9" />
      </View>
    );
  }

  const currentStats = stats || fallbackStats;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.title}>Live Attendance Dashboard</Text>
          {isDemoData && <DemoBadge text="DEMO" />}
        </View>
        <Text style={styles.subtitle}>Real-time student mess entry status and verification monitoring feed.</Text>
      </View>

      <SectionErrorBoundary sectionName="NFC Attendance Widgets">
        {/* Stats Widgets */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { borderTopColor: '#6366f1' }]}>
            <Text style={styles.statLabel}>TOTAL HOSTEL STUDENTS</Text>
            <Text style={styles.statVal}>{currentStats?.total_students || 0}</Text>
          </View>

          <View style={[styles.statCard, { borderTopColor: '#f59e0b' }]}>
            <Text style={styles.statLabel}>MEAL RESERVATIONS</Text>
            <Text style={styles.statVal}>{currentStats?.total_reserved || 0}</Text>
          </View>

          <View style={[styles.statCard, { borderTopColor: '#10b981' }]}>
            <Text style={styles.statLabel}>ACTUAL ATTENDED</Text>
            <Text style={styles.statVal}>{currentStats?.actual_attendance || 0}</Text>
          </View>

          <View style={[styles.statCard, { borderTopColor: '#ef4444' }]}>
            <Text style={styles.statLabel}>NOT ATTENDED (ABSENT)</Text>
            <Text style={styles.statVal}>{currentStats?.not_attended || 0}</Text>
          </View>
        </View>

        {/* Attendance Percentage Card */}
        <View style={styles.pctCard}>
          <Text style={styles.pctLabel}>TODAY'S ATTENDANCE RATE</Text>
          <Text style={styles.pctValue}>{currentStats?.attendance_percentage || 0}%</Text>
          <Text style={styles.pctSub}>Of students who reserved a meal today</Text>
        </View>
      </SectionErrorBoundary>

      <SectionErrorBoundary sectionName="Live Entrance Scanning Feed">
        {/* Live Feed Terminal */}
        <View style={styles.feedCard}>
          <View style={styles.feedHeader}>
            <Text style={styles.feedTitle}>⚡ Live Mess Entrance Scanning Feed</Text>
            <View style={styles.pulseContainer}>
              <View style={styles.pulseDot} />
              <Text style={styles.pulseText}>LIVE CONNECTION</Text>
            </View>
          </View>

          {recentScans.length === 0 ? (
            <View style={styles.emptyFeed}>
              <Text style={styles.emptyFeedText}>Waiting for student gate check-ins...</Text>
            </View>
          ) : (
            recentScans.map((scan, idx) => (
              <View key={scan.roll_number ? `${scan.roll_number}-${idx}` : idx} style={styles.feedRow}>
                <View style={styles.feedRowLeft}>
                  <Text style={styles.studentName}>{scan.student_name || 'Student'}</Text>
                  <Text style={styles.studentMeta}>
                    {scan.roll_number || 'N/A'} | {scan.department || 'General'} | {scan.hostel_block || 'Hostel'}
                  </Text>
                </View>
                <View style={styles.feedRowRight}>
                  <Text style={styles.entryTime}>{scan.entry_time || 'Just now'}</Text>
                  <Text style={styles.mealTag}>{(scan.meal_type || 'meal').toUpperCase()}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </SectionErrorBoundary>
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
    maxWidth: 1180,
    alignSelf: 'center',
    padding: 32,
    gap: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#edf96b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  statCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderTopWidth: 5,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  statLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: 'bold',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  statVal: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  pctCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  pctLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#94a3b8',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  pctValue: {
    fontSize: 48,
    fontWeight: '900',
    color: '#edf96b',
    marginBottom: 4,
  },
  pctSub: {
    fontSize: 12,
    color: '#64748b',
  },
  feedCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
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
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  feedTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  pulseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  pulseText: {
    fontSize: 10,
    color: '#10b981',
    fontWeight: 'bold',
  },
  emptyFeed: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyFeedText: {
    color: '#64748b',
    fontSize: 14,
  },
  feedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  feedRowLeft: {
    gap: 4,
  },
  studentName: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: 'bold',
  },
  studentMeta: {
    color: '#94a3b8',
    fontSize: 12,
  },
  feedRowRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  entryTime: {
    color: '#38bdf8',
    fontSize: 14,
    fontWeight: '600',
  },
  mealTag: {
    color: '#a7f3d0',
    fontSize: 9,
    fontWeight: 'bold',
    backgroundColor: '#065f46',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
});

export default NfcAttendanceDashboardScreen;
