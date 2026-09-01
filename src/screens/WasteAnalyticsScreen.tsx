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
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { StatusPill } from '../components/ui/StatusPill';
import { Icon } from '../components/ui/Icon';

export const WasteAnalyticsScreen: React.FC = () => {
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

  const wastePct = data?.food_waste_percentage ?? 0;
  const accuracy = data?.attendance_accuracy ?? 0;
  const missedMeals = data?.missed_meals ?? 0;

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
            <Text style={styles.badgePillText}>SUSTAINABILITY INTELLIGENCE</Text>
          </View>
          <Text style={styles.headerTitle}>Waste Analytics</Text>
          <Text style={styles.headerSubtitle}>
            Food reduction calculations, accuracy trends, and mess efficiency auditing
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Calculating food waste efficiency...</Text>
          </View>
        ) : (
          <View style={styles.mainContent}>
            {/* PRIMARY KPI CARD (Radius 28, Pure Surface) */}
            <View style={[styles.kpiCard, shadows.medium]}>
              <View style={styles.kpiHeaderRow}>
                <View>
                  <Text style={styles.kpiSupertitle}>ESTIMATED SAVINGS</Text>
                  <Text style={styles.kpiTitle}>Food Waste Percentage</Text>
                </View>
                <StatusPill
                  label={wastePct <= 10 ? 'OPTIMAL' : 'ACTION REQUIRED'}
                  type={wastePct <= 10 ? 'reserved' : 'failed'}
                  size="sm"
                />
              </View>

              <Text style={styles.kpiBigNumber}>{wastePct}%</Text>

              <View style={styles.formulaBox}>
                <Text style={styles.formulaText}>
                  Formula: ((Reserved [{data?.reserved_count ?? 0}] - Actual [{data?.actual_attendance ?? 0}]) / Reserved [{data?.reserved_count ?? 0}]) × 100
                </Text>
              </View>
            </View>

            {/* RADAR / EFFICIENCY MAP (Deep Dark Container) */}
            <View style={[styles.radarCard, shadows.medium]}>
              <View style={styles.radarHeaderRow}>
                <View>
                  <Text style={styles.radarTitle}>Mess Efficiency Map</Text>
                  <Text style={styles.radarSubtitle}>Multi-axis operational performance</Text>
                </View>
                <View style={styles.radarLegendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.accentYellow }]} />
                    <Text style={styles.legendText}>Current</Text>
                  </View>
                </View>
              </View>

              {/* Spider Guidance Web */}
              <View style={styles.radarContainer}>
                <View style={[styles.radarRing, { width: 170, height: 170, borderRadius: 85 }]} />
                <View style={[styles.radarRing, { width: 120, height: 120, borderRadius: 60 }]} />
                <View style={[styles.radarRing, { width: 70, height: 70, borderRadius: 35 }]} />

                {/* Spokes */}
                <View style={[styles.radarSpoke, { transform: [{ rotate: '0deg' }] }]} />
                <View style={[styles.radarSpoke, { transform: [{ rotate: '60deg' }] }]} />
                <View style={[styles.radarSpoke, { transform: [{ rotate: '120deg' }] }]} />

                {/* Nodes */}
                <View style={[styles.dataNode, { top: 25, left: 80 }]} />
                <View style={[styles.dataNode, { top: 50, left: 130 }]} />
                <View style={[styles.dataNode, { top: 110, left: 115 }]} />
                <View style={[styles.dataNode, { top: 130, left: 80 }]} />
                <View style={[styles.dataNode, { top: 105, left: 40 }]} />
                <View style={[styles.dataNode, { top: 50, left: 35 }]} />

                {/* Axis Labels */}
                <Text style={[styles.radarLabel, { top: -16, left: 65 }]}>Accuracy</Text>
                <Text style={[styles.radarLabel, { top: 30, right: -40 }]}>Reduction</Text>
                <Text style={[styles.radarLabel, { bottom: 25, right: -30 }]}>Cost</Text>
                <Text style={[styles.radarLabel, { bottom: -16, left: 65 }]}>Expected</Text>
                <Text style={[styles.radarLabel, { bottom: 25, left: -30 }]}>Actual</Text>
                <Text style={[styles.radarLabel, { top: 30, left: -40 }]}>Turnout</Text>
              </View>
            </View>

            {/* ACTIVITY LOG SECTION */}
            <View style={styles.logSection}>
              <Text style={styles.sectionTitle}>Audit Log & Waste Milestones</Text>

              <View style={[styles.logItemCard, shadows.subtle]}>
                <View style={styles.logLeft}>
                  <Text style={styles.logTime}>08:20 AM</Text>
                </View>
                <View style={styles.logContent}>
                  <Text style={styles.logTitle}>Breakfast Audit</Text>
                  <Text style={styles.logDesc}>Reserved but uncollected: {missedMeals} meals</Text>
                </View>
                <StatusPill
                  label={`${accuracy}% ACC` }
                  type="reserved"
                  size="sm"
                />
              </View>

              <View style={[styles.logItemCard, shadows.subtle]}>
                <View style={styles.logLeft}>
                  <Text style={styles.logTime}>11:15 AM</Text>
                </View>
                <View style={styles.logContent}>
                  <Text style={styles.logTitle}>Lunch Allocation</Text>
                  <Text style={styles.logDesc}>Demand schedule optimized for reduced wastage</Text>
                </View>
                <StatusPill
                  label="OPTIMAL"
                  type="reserved"
                  size="sm"
                />
              </View>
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
  kpiCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.card,
    padding: spacing.xl,
    marginBottom: spacing.md,
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  kpiSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.5,
  },
  kpiTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  kpiBigNumber: {
    fontSize: typography.hero,
    fontWeight: '800',
    color: colors.primaryDarkText,
    marginTop: spacing.xs,
  },
  formulaBox: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.smallCard,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  formulaText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  radarCard: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.card,
    padding: spacing.xl,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  radarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  radarTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
  },
  radarSubtitle: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    marginTop: 2,
  },
  radarLegendRow: {
    flexDirection: 'row',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  legendText: {
    fontSize: typography.micro,
    color: colors.textOnDark,
    fontWeight: '700',
  },
  radarContainer: {
    width: 170,
    height: 170,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  radarRing: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  radarSpoke: {
    position: 'absolute',
    width: 170,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  dataNode: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accentYellow,
  },
  radarLabel: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '700',
    color: colors.textOnDarkMuted,
  },
  logSection: {
    marginTop: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    marginBottom: spacing.md,
  },
  logItemCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  logLeft: {
    marginRight: spacing.sm,
  },
  logTime: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
  },
  logContent: {
    flex: 1,
  },
  logTitle: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  logDesc: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
});

export default WasteAnalyticsScreen;
