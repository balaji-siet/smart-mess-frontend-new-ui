import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  Platform,
  RefreshControl,
  ListRenderItemInfo
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import AnimatedCard from '../components/AnimatedCard';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_LEADERBOARD } from '../data/demoData';
import CacheService from '../services/CacheService';
import { perfLogger } from '../services/performanceLogger';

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
  const [isDemoLeaderboard, setIsDemoLeaderboard] = useState<boolean>(false);

  const fetchLeaderboard = async () => {
    perfLogger.start('Leaderboard_fetch');
    try {
      setLoading(true);
      const res = await ApiService.get(`${apiUrl}/leaderboard`);
      const lbDisplay = getDisplayData(
        res.data,
        DEMO_LEADERBOARD,
        (l) => Array.isArray(l) && l.length > 0
      );
      setLeaderboard(lbDisplay.data);
      setIsDemoLeaderboard(lbDisplay.isDemo);
      CacheService.set('LEADERBOARD_SNAPSHOT_CACHE', lbDisplay.data).catch(() => {});
      perfLogger.end('Leaderboard_fetch', { count: lbDisplay.data.length, isDemo: lbDisplay.isDemo });
    } catch (err) {
      console.warn('Fetch leaderboard error, using demo data:', err);
      const lbDisplay = getDisplayData(null, DEMO_LEADERBOARD);
      setLeaderboard(lbDisplay.data);
      setIsDemoLeaderboard(lbDisplay.isDemo);
      perfLogger.end('Leaderboard_fetch', { mode: 'fallback' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    CacheService.get<LeaderboardItem[]>('LEADERBOARD_SNAPSHOT_CACHE').then(cached => {
      if (cached && Array.isArray(cached) && cached.length > 0) {
        setLeaderboard(cached);
        setLoading(false);
      }
      fetchLeaderboard();
    }).catch(() => {
      fetchLeaderboard();
    });
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLeaderboard();
  };

  const renderHeader = useCallback(() => (
    <AnimatedCard style={styles.headerCard} delay={50}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={styles.badge}>SUSTAINABILITY RECOGNITION</Text>
        {isDemoLeaderboard && <DemoBadge text="DEMO" />}
      </View>
      <Text style={styles.title}>🏆 Hostel XP Leaderboard</Text>
      <Text style={styles.subtitle}>
        Top student rankings awarded for consistent mess attendance & zero-wastage compliance.
      </Text>
    </AnimatedCard>
  ), [isDemoLeaderboard]);

  const renderItem = useCallback(({ item, index }: ListRenderItemInfo<LeaderboardItem>) => {
    const badge = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
    const isTop3 = index < 3;
    return (
      <AnimatedCard
        key={item.roll_number || item._id || `lb-${index}`}
        style={[styles.rankCard, isTop3 ? styles.topRankCard : {}]}
        delay={Math.min(index * 30, 250)}
      >
        <Text style={styles.rankBadge}>{badge}</Text>
        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={styles.name}>{item.name || 'Student'}</Text>
          <Text style={styles.metaText}>
            {item.roll_number || 'N/A'} • {item.department || 'General'} {item.hostel_block ? `(${item.hostel_block})` : ''}
          </Text>
        </View>
        <View style={styles.pointsBadge}>
          <Text style={styles.pointsText}>{item.points ?? 0} XP</Text>
        </View>
      </AnimatedCard>
    );
  }, []);

  const renderEmpty = useCallback(() => {
    if (loading) return null;
    return (
      <AnimatedCard style={styles.emptyCard} delay={100}>
        <Text style={styles.emptyText}>No leaderboard entries recorded yet.</Text>
      </AnimatedCard>
    );
  }, [loading]);

  return (
    <View style={styles.container}>
      <SectionErrorBoundary sectionName="Leaderboard Rankings">
        {loading && leaderboard.length === 0 ? (
          <ActivityIndicator size="large" color="#edf96b" style={{ marginVertical: 40 }} />
        ) : (
          <FlatList
            data={leaderboard}
            keyExtractor={(item, idx) => item.roll_number || item._id || `lb-${idx}`}
            renderItem={renderItem}
            ListHeaderComponent={renderHeader}
            ListEmptyComponent={renderEmpty}
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#edf96b" />}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}
      </SectionErrorBoundary>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#181d23',
  },
  content: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    padding: 20,
    gap: 10,
  },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 8,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  badge: {
    color: '#edf96b',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#edf96b',
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    lineHeight: 18,
  },
  rankCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  topRankCard: {
    borderColor: 'rgba(237, 249, 107, 0.35)',
    backgroundColor: 'rgba(35, 41, 49, 0.65)',
  },
  rankBadge: {
    fontSize: 22,
    fontWeight: '900',
    minWidth: 36,
    textAlign: 'center',
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  metaText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '600',
  },
  pointsBadge: {
    backgroundColor: 'rgba(45, 212, 191, 0.15)',
    borderWidth: 1,
    borderColor: '#2dd4bf',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  pointsText: {
    color: '#2dd4bf',
    fontSize: 13,
    fontWeight: '900',
  },
  emptyCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  }
});

export default LeaderboardScreen;
