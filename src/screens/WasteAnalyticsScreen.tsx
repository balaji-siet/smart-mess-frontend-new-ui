import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  ActivityIndicator, 
  Platform 
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_WASTE_ANALYTICS } from '../data/demoData';

const WasteAnalyticsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [isDemoData, setIsDemoData] = useState<boolean>(false);

  const fetchWasteStats = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/waste-analytics`);
      const display = getDisplayData(
        res.data,
        DEMO_WASTE_ANALYTICS,
        (d) => !!(d && (d.reserved_count || d.prepared_meals || d.actual_attendance))
      );
      setData(display.data);
      setIsDemoData(display.isDemo);
    } catch (err) {
      console.warn('Error fetching waste analytics, using demo data:', err);
      const display = getDisplayData(null, DEMO_WASTE_ANALYTICS);
      setData(display.data);
      setIsDemoData(display.isDemo);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWasteStats();
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2dd4bf" />
      </View>
    );
  }

  const activeData = data || DEMO_WASTE_ANALYTICS;
  const safeNumber = (value: any, fallback = 0) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  };
  const safePct = (value: any) => Math.max(0, Math.min(100, safeNumber(value)));
  const wastePct = safePct(activeData.food_waste_percentage);
  const accuracy = safePct(activeData.attendance_accuracy);
  const missedMeals = safeNumber(activeData.missed_meals);
  const reservedCount = safeNumber(activeData.reserved_count);
  const actualAttendance = safeNumber(activeData.actual_attendance);

  const renderBar = (label: string, pct: number, color: string, subtitle: string) => (
    <View style={styles.barRow} key={label}>
      <View style={styles.barMeta}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={[styles.barPct, { color }]}>{pct}%</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${safePct(pct)}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.barSub}>{subtitle}</Text>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.headerSubtitle}>System Intelligence</Text>
          {isDemoData && <DemoBadge text="DEMO" />}
        </View>
        <Text style={styles.headerTitle}>Waste Analytics</Text>
      </View>

      <SectionErrorBoundary sectionName="Waste Analytics Metrics">
        {/* Live Metrics Overview Card */}
        <AnimatedCard style={styles.mapCard} delay={100}>
          <Text style={styles.mapTitle}>Mess Efficiency — Live Metrics</Text>
          <Text style={styles.mapSubtitle}>Calculated from today's reservations and attendance records</Text>

          {renderBar('Attendance Accuracy', accuracy, '#2dd4bf', `${actualAttendance} of ${reservedCount} reserved students attended`)}
          {renderBar('Food Waste Estimate', wastePct, wastePct > 20 ? '#ef4444' : wastePct > 10 ? '#f59e0b' : '#2dd4bf', `${missedMeals} missed meals out of ${reservedCount} reserved`)}
        </AnimatedCard>

        {/* Primary KPI Card */}
        <AnimatedCard style={[styles.card, styles.kpiCard]} delay={150}>
          <Text style={styles.kpiLabel}>Food Waste Percentage</Text>
          <Text style={styles.kpiVal}>{wastePct}%</Text>
          <View style={styles.formulaBox}>
            <Text style={styles.formulaText}>
              Formula: ((Reserved [{reservedCount}] - Actual [{actualAttendance}]) / Reserved [{reservedCount}]) × 100
            </Text>
          </View>
        </AnimatedCard>

        {/* Activity Log vertical list */}
        <Text style={styles.sectionTitle}>Today's Summary</Text>

        <AnimatedCard style={styles.activityItem} delay={200}>
          <View style={styles.activityLeft}>
            <Text style={styles.activityTime}>Breakfast</Text>
            <View style={styles.activityIndicator} />
          </View>
          <View style={styles.activityContent}>
            <Text style={styles.activityTitle}>Breakfast Audit</Text>
            <Text style={styles.activityDesc}>Reserved but absent count: {missedMeals}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
            <Text style={[styles.badgeText, { color: '#38bdf8' }]}>Accuracy: {accuracy}%</Text>
          </View>
        </AnimatedCard>

        <AnimatedCard style={styles.activityItem} delay={250}>
          <View style={styles.activityLeft}>
            <Text style={styles.activityTime}>Reserved</Text>
            <View style={styles.activityIndicator} />
          </View>
          <View style={styles.activityContent}>
            <Text style={styles.activityTitle}>Total Reserved</Text>
            <Text style={styles.activityDesc}>{reservedCount} meals reserved today</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: 'rgba(45, 212, 191, 0.15)' }]}>
            <Text style={[styles.badgeText, { color: '#2dd4bf' }]}>{reservedCount} meals</Text>
          </View>
        </AnimatedCard>

        <AnimatedCard style={styles.activityItem} delay={300}>
          <View style={styles.activityLeft}>
            <Text style={styles.activityTime}>Attended</Text>
            <View style={styles.activityIndicator} />
          </View>
          <View style={styles.activityContent}>
            <Text style={styles.activityTitle}>Actual Attendance</Text>
            <Text style={styles.activityDesc}>{actualAttendance} students scanned into mess today</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: 'rgba(237, 249, 107, 0.15)' }]}>
            <Text style={[styles.badgeText, { color: '#edf96b' }]}>{actualAttendance} scans</Text>
          </View>
        </AnimatedCard>

        {/* Advisor section */}
        <AnimatedCard style={styles.advisoryCard} delay={350}>
          <Text style={styles.advisoryTitle}>💡 Waste Optimization Tips</Text>
          <Text style={styles.advisoryText}>
            - Use the AI demand forecasting tool to seed predictions based on historical weekday trends.{"\n"}
            - Consider reducing breakfast production margin if waste exceeds 15% consistently.{"\n"}
            - Students with high no-show ratios can be alerted automatically via notifications.
          </Text>
        </AnimatedCard>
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
  header: {
    marginBottom: 10,
  },
  headerSubtitle: {
    color: '#64748b',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  headerTitle: {
    color: '#edf96b',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  mapCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 36,
    padding: 24,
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
  mapTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 4,
  },
  mapSubtitle: {
    color: '#64748b',
    fontSize: 11,
    marginBottom: 16,
  },
  barRow: {
    marginBottom: 16,
  },
  barMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  barLabel: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  barPct: {
    fontSize: 12,
    fontWeight: '700',
  },
  barTrack: {
    height: 8,
    backgroundColor: '#1e2329',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: 8,
    borderRadius: 4,
  },
  barSub: {
    color: '#475569',
    fontSize: 10,
    marginTop: 3,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 28,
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
    fontSize: 11,
    fontWeight: '600',
  },
  radarContainer: {
    width: 220,
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  radarRing: {
    position: 'absolute',
    borderWidth: 1.5,
    borderStyle: 'solid',
  },
  radarSpoke: {
    position: 'absolute',
    width: 1,
    height: 180,
    backgroundColor: '#2e3640',
  },
  radarLabel: {
    position: 'absolute',
    color: '#64748b',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  dataPolygon: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderColor: 'rgba(45, 212, 191, 0.4)',
    borderWidth: 1.5,
    borderRadius: 90,
  },
  dataNode: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2dd4bf',
    shadowColor: '#2dd4bf',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  card: {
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
  kpiCard: {
    alignItems: 'center',
    borderLeftWidth: 6,
    borderLeftColor: '#edf96b',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  kpiVal: {
    fontSize: 48,
    fontWeight: '900',
    color: '#edf96b',
    marginVertical: 8,
  },
  formulaBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    width: '100%',
  },
  formulaText: {
    fontSize: 10,
    color: '#94a3b8',
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    lineHeight: 14,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 10,
    marginBottom: 10,
    paddingLeft: 4,
  },
  activityItem: {
    flexDirection: 'row',
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 20,
    padding: 16,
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
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    gap: 8,
  },
  activityTime: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '700',
  },
  activityIndicator: {
    width: 6,
    height: 18,
    borderRadius: 3,
    backgroundColor: '#2e3640',
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 2,
  },
  activityDesc: {
    fontSize: 11,
    color: '#94a3b8',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  advisoryCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 40,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  advisoryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 10,
  },
  advisoryText: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 18,
  },
});

export default WasteAnalyticsScreen;
