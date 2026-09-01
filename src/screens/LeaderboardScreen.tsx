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
import AnimatedCard from '../components/AnimatedCard';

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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#edf96b" />}
    >
      <AnimatedCard style={styles.headerCard} delay={50}>
        <Text style={styles.badge}>SUSTAINABILITY RECOGNITION</Text>
        <Text style={styles.title}>🏆 Hostel XP Leaderboard</Text>
        <Text style={styles.subtitle}>
          Top student rankings awarded for consistent mess attendance & zero-wastage compliance.
        </Text>
      </AnimatedCard>

      {loading ? (
        <ActivityIndicator size="large" color="#edf96b" style={{ marginVertical: 40 }} />
      ) : leaderboard.length === 0 ? (
        <AnimatedCard style={styles.emptyCard} delay={100}>
          <Text style={styles.emptyText}>No leaderboard entries recorded yet.</Text>
        </AnimatedCard>
      ) : (
        leaderboard.map((item, idx) => {
          const badge = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
          const isTop3 = idx < 3;
          return (
            <AnimatedCard
              key={item.roll_number || idx}
              style={[styles.rankCard, isTop3 ? styles.topRankCard : {}]}
              delay={Math.min(idx * 40, 300)}
            >
              <Text style={styles.rankBadge}>{badge}</Text>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.metaText}>
                  {item.roll_number} • {item.department} {item.hostel_block ? `(${item.hostel_block})` : ''}
                </Text>
              </View>
              <View style={styles.pointsBadge}>
                <Text style={styles.pointsText}>{item.points || 0} XP</Text>
              </View>
            </AnimatedCard>
          );
        })
      )}
    </ScrollView>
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
