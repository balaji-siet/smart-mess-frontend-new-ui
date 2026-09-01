import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import axios from 'axios';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { MetricCard } from '../components/ui/MetricCard';
import { StatusPill } from '../components/ui/StatusPill';
import { EmptyStateCard } from '../components/ui/EmptyStateCard';

interface ScanUpdate {
  student_name: string;
  roll_number: string;
  department: string;
  hostel_block: string;
  meal_type: string;
  entry_time: string;
  date: string;
}

export const NfcAttendanceDashboardScreen: React.FC = () => {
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
        fetchStats();
      });
    }

    return () => {
      if (socket) {
        socket.off('nfc:attendance_update');
      }
    };
  }, [socket]);

  return (
    <View style={styles.screenWrapper}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>REAL-TIME VERIFICATION</Text>
          </View>
          <Text style={styles.headerTitle}>Live Attendance</Text>
          <Text style={styles.headerSubtitle}>
            Real-time student dining check-in verification and live entry stream
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Connecting to attendance stream...</Text>
          </View>
        ) : (
          <View style={styles.mainContent}>
            {/* STATS 2x2 GRID */}
            <View style={styles.statsGrid}>
              <MetricCard
                label="Hostel Students"
                value={stats?.total_students || 0}
                style={{ width: '48%', marginBottom: spacing.sm }}
              />
              <MetricCard
                label="Reservations"
                value={stats?.total_reserved || 0}
                style={{ width: '48%', marginBottom: spacing.sm }}
              />
              <MetricCard
                label="Attended"
                value={stats?.actual_attendance || 0}
                subValue="Verified Check-in"
                accentColor={colors.success}
                style={{ width: '48%' }}
              />
              <MetricCard
                label="Unattended"
                value={stats?.not_attended || 0}
                subValue="Absence Count"
                accentColor={colors.error}
                style={{ width: '48%' }}
              />
            </View>

            {/* OVERALL ATTENDANCE RATE CARD */}
            <View style={[styles.pctCard, shadows.medium]}>
              <View style={styles.pctLeft}>
                <Text style={styles.pctSupertitle}>TODAY'S ATTENDANCE RATE</Text>
                <Text style={styles.pctBigNumber}>
                  {stats?.attendance_percentage || 0}%
                </Text>
                <Text style={styles.pctSub}>Of students who reserved a meal today</Text>
              </View>
              <StatusPill
                label={Number(stats?.attendance_percentage || 0) >= 80 ? 'EXCELLENT' : 'MONITORING'}
                type={Number(stats?.attendance_percentage || 0) >= 80 ? 'reserved' : 'pending'}
                size="sm"
              />
            </View>

            {/* LIVE FEED PANEL */}
            <View style={[styles.feedCard, shadows.medium]}>
              <View style={styles.feedHeaderRow}>
                <Text style={styles.feedTitle}>Live Check-in Stream</Text>
                <View style={styles.liveIndicator}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>CONNECTED</Text>
                </View>
              </View>

              {recentScans.length === 0 ? (
                <EmptyStateCard
                  icon="utensils"
                  title="Awaiting Student Check-ins"
                  description="Real-time verified entry records will stream here as students dine."
                />
              ) : (
                recentScans.map((scan, idx) => (
                  <View key={idx} style={[styles.scanRow, shadows.subtle]}>
                    <View style={styles.scanLeft}>
                      <Text style={styles.scanName}>{scan.student_name}</Text>
                      <Text style={styles.scanMeta}>
                        {scan.roll_number} • {scan.department} ({scan.hostel_block})
                      </Text>
                    </View>
                    <View style={styles.scanRight}>
                      <Text style={styles.scanTime}>{scan.entry_time}</Text>
                      <StatusPill
                        label={scan.meal_type?.toUpperCase()}
                        type="reserved"
                        size="sm"
                        style={{ marginTop: 2 }}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.deepDark,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: spacing.xxl,
  },
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  badgePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    alignSelf: 'flex-start',
    marginBottom: spacing.xs,
  },
  badgePillText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.accentYellow,
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  loadingBox: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textOnDarkMuted,
    fontSize: typography.caption,
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  pctCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.card,
    padding: spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  pctLeft: {
    flex: 1,
  },
  pctSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.5,
  },
  pctBigNumber: {
    fontSize: typography.hero,
    fontWeight: '800',
    color: colors.primaryDarkText,
    marginTop: 2,
  },
  pctSub: {
    fontSize: typography.caption,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  feedCard: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.card,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  feedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  feedTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.textOnDark,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
    marginRight: 6,
  },
  liveText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: 0.4,
  },
  scanRow: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  scanLeft: {
    flex: 1,
  },
  scanName: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  scanMeta: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  scanRight: {
    alignItems: 'flex-end',
  },
  scanTime: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
  },
});

export default NfcAttendanceDashboardScreen;
