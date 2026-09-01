import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Platform,
  RefreshControl
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { StatusPill } from '../components/ui/StatusPill';
import { EmptyStateCard } from '../components/ui/EmptyStateCard';

interface StudentItem {
  _id?: string;
  id?: string;
  name: string;
  roll_number: string;
  department: string;
  hostel_block?: string;
  points?: number;
  status?: string;
  email?: string;
}

export const StudentManagementScreen: React.FC = () => {
  const { apiUrl } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [search, setSearch] = useState('');

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const res = await ApiService.get(`${apiUrl}/students`);
      if (Array.isArray(res.data)) {
        setStudents(res.data);
      }
    } catch (err) {
      console.error('Fetch students error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStudents();
  };

  const filtered = students.filter(s =>
    (s.name && s.name.toLowerCase().includes(search.toLowerCase())) ||
    (s.roll_number && s.roll_number.toLowerCase().includes(search.toLowerCase())) ||
    (s.department && s.department.toLowerCase().includes(search.toLowerCase()))
  );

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
            <Text style={styles.badgePillText}>DIRECTORY ROSTER</Text>
          </View>
          <Text style={styles.headerTitle}>Student Directory</Text>
          <Text style={styles.headerSubtitle}>
            {students.length} Total Registered Active Students
          </Text>

          {/* SEARCH INPUT */}
          <TextInput
            style={styles.searchInput}
            placeholder="Search by Roll Number, Name, or Department..."
            placeholderTextColor="#9EA6AB"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Loading student directory...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={{ paddingHorizontal: spacing.md, marginTop: spacing.md }}>
            <EmptyStateCard
              icon="user"
              title="No Students Found"
              description="No registered students matched your current search criteria."
            />
          </View>
        ) : (
          <View style={styles.listContainer}>
            {filtered.map((std, idx) => (
              <View key={std.roll_number || idx} style={[styles.studentCard, shadows.subtle]}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>{(std.name || 'S')[0].toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.studentNameText}>{std.name}</Text>
                    <Text style={styles.studentRollText}>{std.roll_number}</Text>
                  </View>
                  <StatusPill
                    label={std.status?.toUpperCase() || 'ACTIVE'}
                    type="reserved"
                    size="sm"
                  />
                </View>

                <View style={styles.detailsRow}>
                  <View style={styles.detailChip}>
                    <Text style={styles.chipLabel}>DEPT</Text>
                    <Text style={styles.chipVal}>{std.department || 'General'}</Text>
                  </View>
                  <View style={styles.detailChip}>
                    <Text style={styles.chipLabel}>HOSTEL</Text>
                    <Text style={styles.chipVal}>{std.hostel_block || 'Hostel'}</Text>
                  </View>
                  <View style={styles.detailChip}>
                    <Text style={styles.chipLabel}>POINTS</Text>
                    <Text style={[styles.chipVal, { color: '#808C00', fontWeight: '800' }]}>
                      🏆 {std.points || 0} XP
                    </Text>
                  </View>
                </View>
              </View>
            ))}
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
  searchInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.pill,
    minHeight: 46,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.primaryDarkText,
    marginTop: spacing.md,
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
  listContainer: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  studentCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  studentNameText: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  studentRollText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 1,
  },
  detailsRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.inputBorder,
  },
  detailChip: {
    flex: 1,
  },
  chipLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    textTransform: 'uppercase',
  },
  chipVal: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.primaryDarkText,
    marginTop: 1,
  },
});

export default StudentManagementScreen;
