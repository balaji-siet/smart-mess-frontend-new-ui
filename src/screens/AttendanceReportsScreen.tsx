import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity, Linking, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { MetricCard } from '../components/ui/MetricCard';
import { StatusPill } from '../components/ui/StatusPill';
import { Icon } from '../components/ui/Icon';

export const AttendanceReportsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reportMode, setReportMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [stats, setStats] = useState<any>(null);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/reports`, {
        params: { mode: reportMode }
      });
      setStats(res.data);
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [reportMode]);

  const handleExport = () => {
    const exportUrl = `${apiUrl}/nfc/reports/export`;
    if (Platform.OS === 'web') {
      window.open(exportUrl, '_blank');
    } else {
      Linking.openURL(exportUrl).catch(err => console.error('Failed to open export link', err));
    }
  };

  const renderTrendChart = () => {
    if (!stats || !Array.isArray(stats) || stats.length === 0) return null;
    
    const maxCount = Math.max(...stats.map((s: any) => s.present_count), 5);
    const scale = 110 / maxCount;

    return (
      <View style={[styles.chartCard, shadows.medium]}>
        <Text style={styles.chartTitle}>Historical Dining Attendance Trend</Text>
        <Text style={styles.chartSubtitle}>Verified student meals across {reportMode} intervals</Text>

        <View style={styles.barsContainer}>
          {stats.slice().reverse().map((item: any, idx: number) => {
            const height = Math.max(8, item.present_count * scale);
            const dateParts = item.date.split('-');
            const dateLabel = `${dateParts[1]}/${dateParts[2]}`;
            return (
              <View key={idx} style={styles.barGroup}>
                <Text style={styles.barValText}>{item.present_count}</Text>
                <View style={[styles.bar, { height }]} />
                <Text style={styles.barLabelText}>{dateLabel}</Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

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
            <Text style={styles.badgePillText}>EXECUTIVE REPORTING</Text>
          </View>
          <Text style={styles.headerTitle}>Mess Reports</Text>
          <Text style={styles.headerSubtitle}>
            Historical attendance summaries, metrics, and automated dining exports
          </Text>

          {/* REPORT INTERVAL SELECTOR PILLS */}
          <View style={styles.tabRow}>
            {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                style={[styles.tabPill, reportMode === mode ? styles.tabPillActive : styles.tabPillInactive]}
                onPress={() => setReportMode(mode)}
                accessibilityRole="tab"
                accessibilityState={{ selected: reportMode === mode }}
              >
                <Text style={[styles.tabPillText, reportMode === mode ? styles.tabPillTextActive : styles.tabPillTextInactive]}>
                  {mode.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Compiling report data...</Text>
          </View>
        ) : (
          <View style={styles.mainContent}>
            {reportMode === 'daily' ? (
              <View style={styles.grid}>
                <MetricCard
                  label="Hostel Students"
                  value={stats?.total_students || 0}
                  style={{ width: '48%', marginBottom: spacing.sm }}
                />
                <MetricCard
                  label="Present Today"
                  value={stats?.present_students || 0}
                  accentColor={colors.success}
                  subValue="Dined In"
                  style={{ width: '48%', marginBottom: spacing.sm }}
                />
                <MetricCard
                  label="Absent Today"
                  value={stats?.absent_students || 0}
                  accentColor={colors.error}
                  subValue="Unattended"
                  style={{ width: '48%' }}
                />
                <MetricCard
                  label="Attendance Rate"
                  value={`${stats?.attendance_percentage || 0}%`}
                  accentColor={colors.accentYellow}
                  subValue="Turnout"
                  style={{ width: '48%' }}
                />
              </View>
            ) : (
              renderTrendChart()
            )}

            {/* EXPORT ACTION CARD (Radius 28, Pure Surface) */}
            <View style={[styles.exportCard, shadows.medium]}>
              <View style={styles.exportHeader}>
                <View style={styles.exportIconCircle}>
                  <Icon name="chart" size={18} color={colors.primaryDarkText} />
                </View>
                <View style={{ marginLeft: spacing.sm, flex: 1 }}>
                  <Text style={styles.exportCardTitle}>Consolidated CSV Report</Text>
                  <Text style={styles.exportCardSubtitle}>
                    Download complete raw audit log with timestamps, departments, and meal periods.
                  </Text>
                </View>
              </View>

              <PillButton
                label="EXPORT ATTENDANCE CSV"
                onPress={handleExport}
                variant="accent"
                size="md"
                style={{ marginTop: spacing.md }}
              />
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
  tabRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    padding: 4,
    marginTop: spacing.md,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: colors.accentYellow,
  },
  tabPillInactive: {
    backgroundColor: 'transparent',
  },
  tabPillText: {
    fontSize: typography.caption,
    fontWeight: '700',
  },
  tabPillTextActive: {
    color: colors.primaryDarkText,
  },
  tabPillTextInactive: {
    color: colors.textOnDark,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  chartCard: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.card,
    padding: spacing.xl,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  chartTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
  },
  chartSubtitle: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    marginBottom: spacing.lg,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 160,
    paddingTop: spacing.md,
  },
  barGroup: {
    alignItems: 'center',
    flex: 1,
  },
  barValText: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.accentYellow,
    marginBottom: 4,
  },
  bar: {
    width: 20,
    borderRadius: 6,
    backgroundColor: colors.accentYellow,
  },
  barLabelText: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    marginTop: 6,
  },
  exportCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.card,
    padding: spacing.xl,
    marginTop: spacing.xs,
  },
  exportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exportIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportCardTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  exportCardSubtitle: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
    lineHeight: 16,
  },
});

export default AttendanceReportsScreen;
