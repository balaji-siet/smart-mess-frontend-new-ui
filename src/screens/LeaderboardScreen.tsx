import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { DemoBadge } from "../components/DemoBadge";
import { ShareBloomMenu } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState, useEffect, useLayoutEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  Share,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import AnimatedCard from '../components/AnimatedCard';
import { safeHaptics } from '../utils/haptics';
import CacheService from '../services/CacheService';
import { SkeletonCard } from '../components/SkeletonCard';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_LEADERBOARD } from '../data/demoData';

interface LeaderboardItem {
  _id?: string;
  name: string;
  roll_number: string;
  department: string;
  hostel_block?: string;
  points?: number;
}

export const LeaderboardScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { apiUrl, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [isDemo, setIsDemo] = useState(false);

  useLayoutEffect(() => {
    navigation?.setOptions?.({
      headerShown: false,
    });
  }, [navigation]);

  const fetchLeaderboard = async (silent = false) => {
    try {
      if (!silent && leaderboard.length === 0) setLoading(true);
      setFetchError(null);
      const res = await ApiService.get(`${apiUrl}/leaderboard`);
      const realData = Array.isArray(res.data) ? res.data : null;
      const display = getDisplayData(realData, DEMO_LEADERBOARD);
      setLeaderboard(display.data || []);
      setIsDemo(display.isDemo);
      if (realData && realData.length > 0) {
        CacheService.set("LEADERBOARD_CACHE", realData).catch(() => {});
      }
    } catch (err: any) {
      console.error("Fetch leaderboard error:", err);
      if (leaderboard.length === 0) {
        const fallback = getDisplayData(null, DEMO_LEADERBOARD);
        if (fallback.isDemo && fallback.data.length > 0) {
          setLeaderboard(fallback.data);
          setIsDemo(true);
        } else {
          setFetchError(err?.message || "Unable to load leaderboard rankings.");
        }
      }
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const cached = await CacheService.get<LeaderboardItem[]>("LEADERBOARD_CACHE");
        if (cached && Array.isArray(cached) && cached.length > 0) {
          setLeaderboard(cached);
          setLoading(false);
          fetchLeaderboard(true);
          return;
        }
      } catch (_) {}
      fetchLeaderboard(false);
    })();
  }, []);

  const onRefresh = () => {
    safeHaptics.impactLight();
    setRefreshing(true);
    fetchLeaderboard();
  };

  return (
    <GlassBackground style={styles.container}>
      <ScrollView
        style={[styles.container, { backgroundColor: "transparent" }]}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top + 16, 28),
            paddingBottom: Math.max(insets.bottom + 28, 40),
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={smartMessGlassTheme.colors.warmOrange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.navCircleBtn}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.navArrowText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.navTitleWrap}>
            <View style={styles.navTitleRow}>
              <View style={styles.navOrangeDot} />
              <Text style={styles.navTitleText} numberOfLines={1} accessibilityRole="header">
                Hostel XP
              </Text>
            </View>
            <Text style={styles.navSubtitleText} numberOfLines={1}>
              SMART MESS XP RANKINGS
            </Text>
          </View>

          <TouchableOpacity
            style={styles.navCircleBtn}
            onPress={onRefresh}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Refresh leaderboard"
          >
            <Text style={styles.navRefreshText}>↻</Text>
          </TouchableOpacity>
        </View>

        <View style={{ alignItems: 'center', marginBottom: 14, zIndex: 20 }}>
          <ShareBloomMenu
            label="Share Rank / XP"
            actions={[
              {
                id: 'rank',
                label: 'Rank',
                iconText: '🏆',
                onPress: () => {
                  safeHaptics.selection();
                  Share.share({
                    message: `SMART MESS Hostel XP Leaderboard: Check out our latest hostel sustainability rankings!`,
                  }).catch(() => {});
                },
              },
              {
                id: 'xp',
                label: 'XP',
                iconText: '⚡',
                onPress: () => {
                  safeHaptics.selection();
                  Share.share({
                    message: `I'm earning Hostel XP on SMART MESS by reducing food waste!`,
                  }).catch(() => {});
                },
              },
              {
                id: 'board',
                label: 'Board',
                iconText: '📋',
                onPress: () => {
                  safeHaptics.selection();
                  Share.share({
                    message: `SMART MESS XP Rankings — Join the zero-waste hostel challenge!`,
                  }).catch(() => {});
                },
              },
            ]}
          />
        </View>

        <AnimatedCard style={styles.headerCard} delay={50}>
          <View style={styles.heroTopRow}>
            <View style={styles.badgePill}>
              <Text style={styles.badge}>🌱 SUSTAINABILITY RECOGNITION</Text>
            </View>
            {isDemo ? (
              <DemoBadge />
            ) : (
              <View style={styles.syncedPill}>
                <View style={styles.syncedDot} />
                <Text style={styles.syncedText}>Synced</Text>
              </View>
            )}
          </View>

          <View style={styles.heroTitleRow}>
            <View style={styles.heroTrophyBox}>
              <Text style={styles.heroTrophyIcon}>🏆</Text>
            </View>
            <View style={styles.heroTitleTextWrap}>
              <Text style={styles.title} accessibilityRole="header">
                Hostel XP Leaderboard
              </Text>
              <Text style={styles.subtitle}>
                Top student rankings awarded for consistent mess attendance & zero-wastage compliance.
              </Text>
            </View>
          </View>

          <View style={styles.heroMetaGrid}>
            <View style={styles.heroMetaPill}>
              <View style={styles.heroMetaLabelRow}>
                <View style={styles.syncedDot} />
                <Text style={styles.heroMetaLabel}>COMPLIANCE PERIOD</Text>
              </View>
              <Text style={styles.heroMetaValue}>Current Semester</Text>
            </View>
            <View style={styles.heroMetaPill}>
              <View style={styles.heroMetaLabelRow}>
                <Text style={styles.heroMetaBolt}>⚡</Text>
                <Text style={styles.heroMetaLabel}>XP ALGORITHM</Text>
              </View>
              <Text style={styles.heroMetaValue}>Zero-Waste Engine</Text>
            </View>
          </View>
        </AnimatedCard>

        {loading && !refreshing ? (
          <View style={styles.skeletonList} accessibilityLabel="Loading leaderboard">
            <SkeletonCard height={72} style={{ marginBottom: 10 }} />
            <SkeletonCard height={72} style={{ marginBottom: 10 }} />
            <SkeletonCard height={72} style={{ marginBottom: 10 }} />
            <SkeletonCard height={72} style={{ marginBottom: 10 }} />
          </View>
        ) : fetchError && leaderboard.length === 0 ? (
          <GlassCard style={styles.emptyCard} strong>
            <Text style={styles.emptyEmoji}>⚠️</Text>
            <Text style={styles.emptyTitle}>Could Not Load Rankings</Text>
            <Text style={styles.emptyDesc}>{fetchError}</Text>
            <GoldButton
              title="Retry"
              onPress={() => fetchLeaderboard(false)}
              variant="primary"
              style={styles.retryBtn}
              accessibilityLabel="Retry loading leaderboard"
            />
          </GlassCard>
        ) : leaderboard.length === 0 ? (
          <AnimatedCard style={styles.emptyCard} delay={100}>
            <Text style={styles.emptyEmoji}>🏆</Text>
            <Text style={styles.emptyTitle}>No Leaderboard Records Yet</Text>
            <Text style={styles.emptyDesc}>
              Rankings update dynamically as students confirm attendance.
            </Text>
          </AnimatedCard>
        ) : (
          <View style={styles.rankedSection}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <Text style={styles.sectionHeaderTitle}>Ranked Students</Text>
                <View style={styles.totalCountPill}>
                  <Text style={styles.totalCountText}>{leaderboard.length} Total</Text>
                </View>
              </View>
              <Text style={styles.auditSyncText}>Real-time Audit ↻</Text>
            </View>

            {leaderboard.map((item, idx) => {
              const rankLabel = `#${idx + 1}`;
              const isTop3 = idx < 3;
              const isCurrentUser = Boolean(
                user?.roll_number &&
                item.roll_number &&
                item.roll_number.toLowerCase() === user.roll_number.toLowerCase()
              );
              const points = item.points || 0;
              return (
                <GlassCard
                  key={item.roll_number || idx}
                  style={[styles.rankCard, isCurrentUser && styles.rankCardHighlight]}
                  onPress={() => safeHaptics.impactLight()}
                  accessibilityLabel={`Rank ${idx + 1}, ${item.name}, ${item.roll_number}, ${points} XP`}
                >
                  <View style={[styles.rankPill, isTop3 && styles.rankPillTop, isCurrentUser && styles.rankPillYou]}>
                    <Text style={[styles.rankBadge, isTop3 && styles.rankBadgeTop, isCurrentUser && styles.rankBadgeYou]}>
                      {rankLabel}
                    </Text>
                  </View>
                  <View style={styles.rowCenter}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {isCurrentUser && (
                        <View style={styles.youBadge}>
                          <Text style={styles.youBadgeText}>YOU</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.metaText} numberOfLines={1}>
                      {item.roll_number} • {item.department}
                      {item.hostel_block ? ` (${item.hostel_block})` : ''}
                    </Text>
                  </View>
                  <View style={styles.pointsBadge}>
                    <Text style={styles.pointsText}>{points} XP</Text>
                  </View>
                </GlassCard>
              );
            })}

            <View style={styles.earnXpBanner}>
              <Text style={styles.earnXpText}>
                Earn XP daily: Zero-waste meal check-ins add +25 XP
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  navCircleBtn: {
    width: 48,
    height: 48,
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navArrowText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 26,
    lineHeight: 28,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontWeight: '500',
  },
  navRefreshText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 20,
    lineHeight: 24,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  navTitleWrap: {
    flex: 1,
    flexShrink: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  navTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navOrangeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E8531E',
    marginRight: 7,
  },
  navTitleText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 17,
    lineHeight: 22,
    includeFontPadding: false,
    fontWeight: '800',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  navSubtitleText: {
    fontFamily: 'sans-serif',
    color: '#6A6663',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
    flexShrink: 1,
  },
  headerCard: {
    padding: 20,
    borderRadius: 32,
    marginBottom: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  badgePill: {
    backgroundColor: 'rgba(255, 245, 238, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  badge: {
    color: '#5C2818',
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  syncedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  syncedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#15803D',
    marginRight: 5,
  },
  syncedText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '700',
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  heroTrophyBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTrophyIcon: {
    fontSize: 22,
  },
  heroTitleTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 21,
    lineHeight: 26,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    color: '#1A1918',
  },
  subtitle: {
    fontSize: 13,
    color: '#5C2818',
    marginTop: 4,
    lineHeight: 18,
  },
  heroMetaGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  heroMetaPill: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderRadius: 18,
    padding: 12,
  },
  heroMetaLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  heroMetaBolt: {
    fontSize: 11,
    marginRight: 4,
    color: '#E8531E',
  },
  heroMetaLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#524E4B',
    letterSpacing: 0.6,
  },
  heroMetaValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1918',
  },
  skeletonList: {
    marginVertical: 8,
    width: '100%',
  },
  rankedSection: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 4,
    marginBottom: 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1A1918',
  },
  totalCountPill: {
    backgroundColor: 'rgba(255, 245, 238, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  totalCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5C2818',
    fontVariant: ['tabular-nums'],
  },
  auditSyncText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#524E4B',
  },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 28,
    minHeight: 72,
  },
  rankCardHighlight: {
    backgroundColor: 'rgba(255, 242, 234, 0.86)',
  },
  rankPill: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  rankPillTop: {
    backgroundColor: 'rgba(255, 245, 238, 0.90)',
    borderColor: 'rgba(232, 83, 30, 0.24)',
  },
  rankPillYou: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(232, 83, 30, 0.36)',
  },
  rankBadge: {
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontWeight: '800',
    color: '#524E4B',
    fontVariant: ['tabular-nums'],
  },
  rankBadgeTop: {
    fontSize: 16,
    color: '#5C2818',
  },
  rankBadgeYou: {
    fontSize: 16,
    color: '#AD3200',
  },
  rowCenter: {
    flex: 1,
    flexShrink: 1,
    marginHorizontal: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontSize: 15,
    lineHeight: 19,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    color: '#1A1918',
    flexShrink: 1,
  },
  youBadge: {
    backgroundColor: 'rgba(255, 245, 238, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.28)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  youBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#5C2818',
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    color: '#6A6663',
    marginTop: 3,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  pointsBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 12,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9999,
  },
  pointsText: {
    color: '#5C2818',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  earnXpBanner: {
    backgroundColor: 'rgba(255, 245, 238, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.24)',
    borderRadius: 9999,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
    alignItems: 'center',
  },
  earnXpText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C2818',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
  },
  emptyEmoji: {
    fontSize: 32,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontWeight: '800',
    fontSize: 15,
    color: '#1A1918',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12,
    color: '#6A6663',
    textAlign: 'center',
    lineHeight: 18,
  },
  retryBtn: {
    marginTop: 16,
    minWidth: 140,
  },
});

export default LeaderboardScreen;
