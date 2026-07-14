import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, FlatList, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import axios from 'axios';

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

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${apiUrl}/nfc/attendance/today`);
      setStats(res.data);
    } catch (err) {
      console.error('Error fetching today attendance stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();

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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>NFC Live Attendance Dashboard</Text>
        <Text style={styles.subtitle}>Real-time student mess entry status and verification monitoring feed.</Text>
      </View>

      {/* Stats Widgets */}
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { borderTopColor: '#6366f1' }]}>
          <Text style={styles.statLabel}>TOTAL HOSTEL STUDENTS</Text>
          <Text style={styles.statVal}>{stats?.total_students || 0}</Text>
        </View>

        <View style={[styles.statCard, { borderTopColor: '#f59e0b' }]}>
          <Text style={styles.statLabel}>MEAL RESERVATIONS</Text>
          <Text style={styles.statVal}>{stats?.total_reserved || 0}</Text>
        </View>

        <View style={[styles.statCard, { borderTopColor: '#10b981' }]}>
          <Text style={styles.statLabel}>ACTUAL ATTENDED</Text>
          <Text style={styles.statVal}>{stats?.actual_attendance || 0}</Text>
        </View>

        <View style={[styles.statCard, { borderTopColor: '#ef4444' }]}>
          <Text style={styles.statLabel}>NOT ATTENDED (ABSENT)</Text>
          <Text style={styles.statVal}>{stats?.not_attended || 0}</Text>
        </View>
      </View>

      {/* Attendance Percentage Card */}
      <View style={styles.pctCard}>
        <Text style={styles.pctLabel}>TODAY'S ATTENDANCE RATE</Text>
        <Text style={styles.pctValue}>{stats?.attendance_percentage || 0}%</Text>
        <Text style={styles.pctSub}>Of students who reserved a meal today</Text>
      </View>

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
            <Text style={styles.emptyFeedText}>Waiting for student NFC card taps at the gate...</Text>
          </View>
        ) : (
          recentScans.map((scan, idx) => (
            <View key={idx} style={styles.feedRow}>
              <View style={styles.feedRowLeft}>
                <Text style={styles.studentName}>{scan.student_name}</Text>
                <Text style={styles.studentMeta}>
                  {scan.roll_number} | {scan.department} | {scan.hostel_block}
                </Text>
              </View>
              <View style={styles.feedRowRight}>
                <Text style={styles.entryTime}>{scan.entry_time}</Text>
                <Text style={styles.mealTag}>{scan.meal_type?.toUpperCase()}</Text>
              </View>
            </View>
          ))
        )}
      </View>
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
    letterSpacing: 0.5,
  },
  statVal: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 8,
  },
  pctCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  pctLabel: {
    fontSize: 12,
    color: '#edf96b',
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  pctValue: {
    fontSize: 48,
    fontWeight: '800',
    color: '#ffffff',
    marginVertical: 8,
  },
  pctSub: {
    fontSize: 13,
    color: '#94a3b8',
  },
  feedCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingBottom: 12,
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
