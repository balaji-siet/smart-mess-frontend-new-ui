import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  Platform,
  RefreshControl
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { EmptyStateCard } from '../components/ui/EmptyStateCard';

interface LeaderboardItem {
  _id?: string;
  name: string;
  roll_number: string;
  department: string;
  hostel_block?: string;
  points?: number;
}

export const LeaderboardScreen: React.FC = () => {
  const { apiUrl } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);

  const fetchLeaderboard = async () => {
    try {
      setLoading(true);
      const res = await ApiService.get(`${apiUrl}/leaderboard`);
      if (Array.isArray(res.data)) {
        setLeaderboard(res.data);
      }
    } catch (err) {
      console.error('Fetch leaderboard error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLeaderboard();
  };

  return (
    <View style={styles.screenWrapper}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentYellow}
          />
        }
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>SUSTAINABILITY RECOGNITION</Text>
          </View>
          <Text style={styles.headerTitle}>Hostel XP Leaderboard</Text>
          <Text style={styles.headerSubtitle}>
            Top student rankings awarded for consistent mess attendance & zero-wastage compliance
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Fetching leaderboard rankings...</Text>
          </View>
        ) : leaderboard.length === 0 ? (
          <View style={{ paddingHorizontal: spacing.md, marginTop: spacing.md }}>
            <EmptyStateCard
              icon="chart"
              title="No Leaderboard Entries"
              description="No student XP records have been accumulated yet."
            />
          </View>
        ) : (
          <View style={styles.listContainer}>
            {leaderboard.map((item, idx) => {
              const isFirst = idx === 0;
              const isTop3 = idx < 3;
              const rankSymbol = isFirst ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;

              return (
                <View
                  key={item.roll_number || idx}
                  style={[
                    styles.rankCard,
                    isTop3 ? styles.topRankCard : styles.standardRankCard,
                    shadows.subtle,
                  ]}
                >
                  <View style={[styles.rankCircle, isTop3 && styles.topRankCircle]}>
                    <Text style={styles.rankSymbolText}>{rankSymbol}</Text>
                  </View>

                  <View style={styles.nameMetaBox}>
                    <Text style={styles.studentNameText} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.studentMetaText} numberOfLines={1}>
                      {item.roll_number} • {item.department} {item.hostel_block ? `(${item.hostel_block})` : ''}
                    </Text>
                  </View>

                  <View style={[styles.pointsBadge, isTop3 && styles.topPointsBadge]}>
                    <Text style={[styles.pointsText, isTop3 && styles.topPointsText]}>
                      {item.points || 0} XP
                    </Text>
                  </View>
                </View>
              );
            })}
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
  loadingContainer: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textOnDarkMuted,
    fontSize: typography.caption,
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  listContainer: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  rankCard: {
    borderRadius: radius.smallCard,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    borderWidth: 1,
  },
  topRankCard: {
    backgroundColor: colors.pureSurface,
    borderColor: colors.accentYellow,
  },
  standardRankCard: {
    backgroundColor: colors.pureSurface,
    borderColor: colors.subtleBorderLight,
  },
  rankCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRankCircle: {
    backgroundColor: 'rgba(241, 255, 0, 0.20)',
  },
  rankSymbolText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  nameMetaBox: {
    flex: 1,
    marginHorizontal: spacing.sm,
  },
  studentNameText: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  studentMetaText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  pointsBadge: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  topPointsBadge: {
    backgroundColor: colors.deepDark,
  },
  pointsText: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  topPointsText: {
    color: colors.accentYellow,
  },
});

export default LeaderboardScreen;
