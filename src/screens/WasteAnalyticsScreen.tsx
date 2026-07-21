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

const WasteAnalyticsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  const fetchWasteStats = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/waste-analytics`);
      setData(res.data);
    } catch (err) {
      console.error('Error fetching waste analytics:', err);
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

  const wastePct = data?.food_waste_percentage ?? 0;
  const accuracy = data?.attendance_accuracy ?? 0;
  const missedMeals = data?.missed_meals ?? 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerSubtitle}>System Intelligence</Text>
        <Text style={styles.headerTitle}>Waste Analytics</Text>
      </View>

      {/* Spider Map/Radar Section styled exactly like the Right screen */}
      <AnimatedCard style={styles.mapCard} delay={100}>
        <Text style={styles.mapTitle}>Mess Efficiency Map</Text>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#2dd4bf' }]} />
            <Text style={styles.legendText}>This Week</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#38bdf8' }]} />
            <Text style={styles.legendText}>Last Week</Text>
          </View>
        </View>

        {/* CSS Radar Chart / Polygon guide layout */}
        <View style={styles.radarContainer}>
          {/* Concentric guidance rings representing the hex spiderweb */}
          <View style={[styles.radarRing, { width: 180, height: 180, borderRadius: 90, borderColor: '#2e3640' }]} />
          <View style={[styles.radarRing, { width: 130, height: 130, borderRadius: 65, borderColor: '#232931' }]} />
          <View style={[styles.radarRing, { width: 80, height: 80, borderRadius: 40, borderColor: '#1e2329' }]} />

          {/* Spokes/Guidelines */}
          <View style={[styles.radarSpoke, { transform: [{ rotate: '0deg' }] }]} />
          <View style={[styles.radarSpoke, { transform: [{ rotate: '60deg' }] }]} />
          <View style={[styles.radarSpoke, { transform: [{ rotate: '120deg' }] }]} />

          {/* Labeled Vertices */}
          <Text style={[styles.radarLabel, { top: -20, left: 70 }]}>Accuracy</Text>
          <Text style={[styles.radarLabel, { top: 30, right: -40 }]}>Waste Reduc.</Text>
          <Text style={[styles.radarLabel, { bottom: 25, right: -30 }]}>Cost Save</Text>
          <Text style={[styles.radarLabel, { bottom: -20, left: 70 }]}>Expected</Text>
          <Text style={[styles.radarLabel, { bottom: 25, left: -30 }]}>Actual</Text>
          <Text style={[styles.radarLabel, { top: 30, left: -40 }]}>Attendance</Text>

          {/* The visual data polygon inside the radar */}
          <View style={styles.dataPolygon}>
            {/* Custom geometric indicator node representing optimal mapping */}
            <View style={[styles.dataNode, { top: 25, left: 85 }]} />
            <View style={[styles.dataNode, { top: 55, left: 135 }]} />
            <View style={[styles.dataNode, { top: 115, left: 120 }]} />
            <View style={[styles.dataNode, { top: 135, left: 85 }]} />
            <View style={[styles.dataNode, { top: 110, left: 45 }]} />
            <View style={[styles.dataNode, { top: 55, left: 40 }]} />
          </View>
        </View>
      </AnimatedCard>

      {/* Primary KPI Card */}
      <AnimatedCard style={[styles.card, styles.kpiCard]} delay={150}>
        <Text style={styles.kpiLabel}>Food Waste Percentage</Text>
        <Text style={styles.kpiVal}>{wastePct}%</Text>
        <View style={styles.formulaBox}>
          <Text style={styles.formulaText}>
            Formula: ((Reserved [{data?.reserved_count ?? 0}] - Actual [{data?.actual_attendance ?? 0}]) / Reserved [{data?.reserved_count ?? 0}]) × 100
          </Text>
        </View>
      </AnimatedCard>

      {/* Activity Log vertical list styled exactly like the Activity Log in the Right screen */}
      <Text style={styles.sectionTitle}>Activity Log & Savings</Text>

      <AnimatedCard style={styles.activityItem} delay={200}>
        <View style={styles.activityLeft}>
          <Text style={styles.activityTime}>08:20 AM</Text>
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
          <Text style={styles.activityTime}>11:15 AM</Text>
          <View style={styles.activityIndicator} />
        </View>
        <View style={styles.activityContent}>
          <Text style={styles.activityTitle}>Lunch Allocation</Text>
          <Text style={styles.activityDesc}>AI demand forecast adjust applied</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: 'rgba(45, 212, 191, 0.15)' }]}>
          <Text style={[styles.badgeText, { color: '#2dd4bf' }]}>Optimized</Text>
        </View>
      </AnimatedCard>

      <AnimatedCard style={styles.activityItem} delay={300}>
        <View style={styles.activityLeft}>
          <Text style={styles.activityTime}>06:30 PM</Text>
          <View style={styles.activityIndicator} />
        </View>
        <View style={styles.activityContent}>
          <Text style={styles.activityTitle}>Dinner Cutoff Dispatch</Text>
          <Text style={styles.activityDesc}>Cutoff SMS notifications summary synced</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: 'rgba(237, 249, 107, 0.15)' }]}>
          <Text style={[styles.badgeText, { color: '#edf96b' }]}>Cutoff Run</Text>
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
