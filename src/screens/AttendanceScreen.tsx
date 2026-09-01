import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  ActivityIndicator, 
  TextInput, 
  Alert, 
  Platform,
  TouchableOpacity
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill } from '../components/ui/StatusPill';
import { MetricCard } from '../components/ui/MetricCard';
import { EmptyStateCard } from '../components/ui/EmptyStateCard';
import { Icon } from '../components/ui/Icon';

export const AttendanceScreen: React.FC = () => {
  const { apiUrl, user, isSupervisor } = useAuth();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [searchRoll, setSearchRoll] = useState('');
  const [searchedRoll, setSearchedRoll] = useState('');

  const fetchAttendance = async (roll?: string) => {
    const targetRoll = roll || searchRoll;
    if (isSupervisor && !targetRoll.trim()) {
      Alert.alert('Validation Error', 'Please enter a student Roll Number.');
      return;
    }

    try {
      setLoading(true);
      let url = `${apiUrl}/nfc/attendance/me`;
      if (isSupervisor) {
        url = `${apiUrl}/nfc/attendance/student/${targetRoll.trim().toUpperCase()}`;
      }
      const res = await axios.get(url);
      setData(res.data);
      if (isSupervisor) {
        setSearchedRoll(targetRoll.trim().toUpperCase());
      }
    } catch (err: any) {
      console.error('Error fetching student attendance:', err);
      Alert.alert('Search Error', err.response?.data?.error || 'Failed to fetch student attendance.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSupervisor) {
      fetchAttendance();
    }
  }, [user, isSupervisor]);

  const history = data?.history || [];
  const pct = data?.attendance_percentage ?? 0;

  return (
    <View style={styles.screenWrapper}>
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <Text style={styles.headerTitle}>Mess Attendance</Text>
          <Text style={styles.headerSubtitle}>
            {isSupervisor
              ? 'Student dining check-in history and meal attendance verification'
              : 'Your verified dining hall attendance records'}
          </Text>

          {/* SUPERVISOR SEARCH BAR */}
          {isSupervisor && (
            <View style={styles.searchBoxContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Enter Student Roll No (e.g. RA1001)"
                placeholderTextColor="#9EA6AB"
                value={searchRoll}
                onChangeText={setSearchRoll}
                autoCapitalize="characters"
              />
              <PillButton
                label="Search"
                onPress={() => fetchAttendance()}
                variant="accent"
                size="sm"
                style={{ marginLeft: spacing.xs }}
              />
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Fetching attendance records...</Text>
          </View>
        ) : (
          <View style={styles.mainContent}>
            {/* SUPERVISOR STUDENT INFO HEADER */}
            {isSupervisor && data && (
              <View style={[styles.studentBanner, shadows.subtle]}>
                <View style={styles.avatarCircle}>
                  <Icon name="user" size={16} color={colors.primaryDarkText} />
                </View>
                <View style={{ marginLeft: spacing.sm, flex: 1 }}>
                  <Text style={styles.studentNameText}>{data.student_name}</Text>
                  <Text style={styles.studentRollText}>Roll Number: {searchedRoll}</Text>
                </View>
              </View>
            )}

            {/* EMPTY STATE FOR SUPERVISOR */}
            {isSupervisor && !data && (
              <EmptyStateCard
                icon="user"
                title="No Student Selected"
                description="Enter a registered student roll number in the search bar above to inspect their dining history."
              />
            )}

            {data && (
              <>
                {/* STATS ROW */}
                <View style={styles.statsRow}>
                  <View style={[styles.statusCard, shadows.subtle]}>
                    <Text style={styles.cardSupertitle}>TODAY'S STATUS</Text>
                    <Text style={[
                      styles.statusBigText,
                      data?.today_status === 'Present' ? styles.presentText : styles.absentText
                    ]}>
                      {data?.today_status || 'Absent'}
                    </Text>
                    {data?.entry_time && (
                      <Text style={styles.entryTimeText}>
                        Checked in at {data.entry_time} ({data.meal_type?.toUpperCase()})
                      </Text>
                    )}
                  </View>

                  <View style={[styles.pctCard, shadows.subtle]}>
                    <Text style={styles.cardSupertitle}>ATTENDANCE RATE</Text>
                    <Text style={styles.pctBigText}>{pct}%</Text>
                    <Text style={styles.pctSubText}>Reserved vs Attended</Text>
                  </View>
                </View>

                {/* ATTENDANCE HISTORY LIST */}
                <View style={styles.historySection}>
                  <Text style={styles.sectionHeader}>Dining Check-in Log</Text>

                  {history.length === 0 ? (
                    <EmptyStateCard
                      icon="calendar"
                      title="No Check-in Records"
                      description="No dining attendance history has been recorded yet."
                    />
                  ) : (
                    history.map((item: any, idx: number) => (
                      <View key={idx} style={[styles.historyRowCard, shadows.subtle]}>
                        <View style={styles.historyLeft}>
                          <Text style={styles.historyMealText}>
                            {item.meal_type?.toUpperCase()}
                          </Text>
                          <Text style={styles.historyDateText}>{item.date}</Text>
                        </View>
                        <View style={styles.historyRight}>
                          <StatusPill
                            label={item.status === 'Present' ? 'PRESENT' : 'ABSENT'}
                            type={item.status === 'Present' ? 'reserved' : 'failed'}
                            size="sm"
                          />
                          {item.entry_time ? (
                            <Text style={styles.historyTimeText}>{item.entry_time}</Text>
                          ) : null}
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </>
            )}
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
  searchBoxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.inputBackground,
    borderRadius: radius.pill,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.primaryDarkText,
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
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  studentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.deepDark,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentNameText: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  studentRollText: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 1,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  statusCard: {
    flex: 1,
    backgroundColor: colors.pureSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginRight: spacing.xs,
    justifyContent: 'center',
  },
  cardSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.5,
  },
  statusBigText: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    marginTop: 4,
  },
  presentText: {
    color: colors.success,
  },
  absentText: {
    color: colors.error,
  },
  entryTimeText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 4,
  },
  pctCard: {
    flex: 1,
    backgroundColor: colors.pureSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginLeft: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctBigText: {
    fontSize: typography.hero,
    fontWeight: '800',
    color: colors.primaryDarkText,
    marginTop: 2,
  },
  pctSubText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  historySection: {
    marginTop: spacing.sm,
  },
  sectionHeader: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    marginBottom: spacing.md,
  },
  historyRowCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  historyLeft: {
    flex: 1,
  },
  historyMealText: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  historyDateText: {
    fontSize: typography.caption,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  historyTimeText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 4,
  },
});

export default AttendanceScreen;
