import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity, Linking, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_REPORTS_DAILY, DEMO_REPORTS_TREND } from '../data/demoData';

const AttendanceReportsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reportMode, setReportMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [stats, setStats] = useState<any>(null);
  const [isDemoData, setIsDemoData] = useState<boolean>(false);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/reports`, {
        params: { mode: reportMode }
      });
      if (reportMode === 'daily') {
        const display = getDisplayData(
          res.data,
          DEMO_REPORTS_DAILY,
          (d) => !!(d && (d.total_students || d.present_students))
        );
        setStats(display.data);
        setIsDemoData(display.isDemo);
      } else {
        const display = getDisplayData(
          res.data,
          DEMO_REPORTS_TREND,
          (list) => Array.isArray(list) && list.length > 0
        );
        setStats(display.data);
        setIsDemoData(display.isDemo);
      }
    } catch (err) {
      console.warn('Error fetching reports, using demo data:', err);
      if (reportMode === 'daily') {
        const display = getDisplayData(null, DEMO_REPORTS_DAILY);
        setStats(display.data);
        setIsDemoData(display.isDemo);
      } else {
        const display = getDisplayData(null, DEMO_REPORTS_TREND);
        setStats(display.data);
        setIsDemoData(display.isDemo);
      }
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

  const safeNumber = (value: any, fallback = 0) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  };

  // Custom visual representation for trends
  const renderTrendChart = () => {
    if (!stats || !Array.isArray(stats) || stats.length === 0) return null;
    
    const maxCount = Math.max(...stats.map((s: any) => safeNumber(s.present_count)), 5);
    const scale = 120 / maxCount;

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Historical Trend (Total Scanned Student Attendance)</Text>
        <View style={styles.barsContainer}>
          {stats.slice().reverse().map((item: any, idx: number) => {
            const count = safeNumber(item.present_count);
            const height = Math.max(5, Math.min(120, count * scale));
            const dateStr = typeof item.date === 'string' ? item.date : (item.date ? String(item.date) : '2026-09-14');
            const dateParts = dateStr.split('-');
            const dateLabel = dateParts.length >= 3 ? `${dateParts[1]}/${dateParts[2]}` : dateStr;
            return (
              <View key={item.date || idx} style={styles.barGroup}>
                <View style={[styles.bar, { height }]} />
                <Text style={styles.barLabel}>{dateLabel}</Text>
                <Text style={styles.barVal}>{count}</Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.title}>Mess Attendance & Entry Reports</Text>
          {isDemoData && <DemoBadge text="DEMO" />}
        </View>
        <Text style={styles.subtitle}>View historical trends and export daily/weekly attendance sheets.</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.tabBtn, reportMode === mode && styles.tabBtnActive]}
            onPress={() => setReportMode(mode)}
          >
            <Text style={[styles.tabBtnText, reportMode === mode && styles.tabBtnTextActive]}>
              {mode.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <SectionErrorBoundary sectionName="Attendance Reports">
        {loading ? (
          <ActivityIndicator size="large" color="#0ea5e9" style={{ marginVertical: 40 }} />
        ) : (
          <>
            {reportMode === 'daily' ? (
              <View style={styles.grid}>
                <View style={styles.metricCard}>
                  <Text style={styles.metricLabel}>TOTAL STUDENTS</Text>
                  <Text style={styles.metricVal}>{safeNumber(stats?.total_students)}</Text>
                </View>
                <View style={[styles.metricCard, { borderLeftColor: '#10b981' }]}>
                  <Text style={styles.metricLabel}>PRESENT TODAY</Text>
                  <Text style={[styles.metricVal, { color: '#10b981' }]}>{safeNumber(stats?.present_students)}</Text>
                </View>
                <View style={[styles.metricCard, { borderLeftColor: '#ef4444' }]}>
                  <Text style={styles.metricLabel}>ABSENT TODAY</Text>
                  <Text style={[styles.metricVal, { color: '#ef4444' }]}>{safeNumber(stats?.absent_students)}</Text>
                </View>
                <View style={[styles.metricCard, { borderLeftColor: '#f59e0b' }]}>
                  <Text style={styles.metricLabel}>ATTENDANCE PERCENTAGE</Text>
                  <Text style={[styles.metricVal, { color: '#f59e0b' }]}>{Math.max(0, Math.min(100, safeNumber(stats?.attendance_percentage)))}%</Text>
                </View>
              </View>
            ) : (
              renderTrendChart()
            )}

            {/* Export Action Card */}
            <View style={styles.exportCard}>
              <View style={styles.exportInfo}>
                <Text style={styles.exportTitle}>Download Consolidated Report</Text>
                <Text style={styles.exportSubtitle}>Generates CSV file including dates, names, roll numbers, and entry times.</Text>
              </View>
              <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
                <Text style={styles.exportBtnText}>Export CSV</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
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
    maxWidth: 800,
    alignSelf: 'center',
    padding: 24,
    gap: 20,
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
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: '#edf96b',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748b',
  },
  tabBtnTextActive: {
    color: '#1a1f26',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  metricCard: {
    flex: 1,
    minWidth: 170,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderLeftWidth: 6,
    borderLeftColor: '#edf96b',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  metricLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: 'bold',
  },
  metricVal: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 8,
  },
  chartContainer: {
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
  chartTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#edf96b',
    marginBottom: 20,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 160,
    borderBottomWidth: 1,
    borderBottomColor: '#2e3640',
    paddingBottom: 10,
  },
  barGroup: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    width: 24,
    backgroundColor: '#edf96b',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 6,
  },
  barVal: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#0ea5e9',
    marginTop: 2,
  },
  exportCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 16,
  },
  exportInfo: {
    flex: 1,
    minWidth: 260,
  },
  exportTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  exportSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 18,
  },
  exportBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
  },
  exportBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});

export default AttendanceReportsScreen;
