import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { MealPill } from '../components/ui/MealPill';
import { StatusPill } from '../components/ui/StatusPill';
import { EmptyStateCard } from '../components/ui/EmptyStateCard';
import { Icon } from '../components/ui/Icon';

export const NonAttendingStudentsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
  const [simulatedDate, setSimulatedDate] = useState('');

  const fetchNonAttending = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/non-attending`, {
        params: {
          meal_type: mealType,
          date: simulatedDate || undefined
        }
      });
      setStudents(res.data);
    } catch (err) {
      console.error('Error fetching non-attending students:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    setSimulatedDate(today);
  }, []);

  useEffect(() => {
    if (simulatedDate) {
      fetchNonAttending();
    }
  }, [mealType, simulatedDate]);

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
            <Text style={styles.badgePillText}>WASTAGE MONITORING</Text>
          </View>
          <Text style={styles.headerTitle}>No-Show Tracking</Text>
          <Text style={styles.headerSubtitle}>
            Students who reserved meals but have not recorded check-in attendance
          </Text>

          {/* MEAL SELECTOR ROW */}
          <View style={styles.mealSelectorRow}>
            <MealPill
              label="Breakfast"
              isSelected={mealType === 'breakfast'}
              onPress={() => setMealType('breakfast')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Lunch"
              isSelected={mealType === 'lunch'}
              onPress={() => setMealType('lunch')}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <MealPill
              label="Dinner"
              isSelected={mealType === 'dinner'}
              onPress={() => setMealType('dinner')}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accentYellow} />
            <Text style={styles.loadingText}>Fetching no-show records...</Text>
          </View>
        ) : (
          <View style={styles.mainContent}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTitle}>Unattended Reservations</Text>
              <StatusPill
                label={`${students.length} STUDENTS`}
                type={students.length > 0 ? 'failed' : 'reserved'}
                size="sm"
              />
            </View>

            {students.length === 0 ? (
              <EmptyStateCard
                icon="shield"
                title="Zero No-Shows Recorded"
                description={`All students who reserved ${mealType} checked in successfully! Zero uncollected food.`}
              />
            ) : (
              students.map((student, idx) => (
                <View key={idx} style={[styles.studentCard, shadows.subtle]}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarInitials}>
                      {student.student_name ? student.student_name.slice(0, 2).toUpperCase() : 'ST'}
                    </Text>
                  </View>
                  <View style={styles.studentInfoBox}>
                    <Text style={styles.studentNameText}>{student.student_name}</Text>
                    <Text style={styles.studentMetaText}>
                      Roll: {student.roll_number} • Dept: {student.department}
                    </Text>
                  </View>
                  <View style={styles.hostelBadge}>
                    <Text style={styles.hostelText}>{student.hostel_block || 'Hostel'}</Text>
                  </View>
                </View>
              ))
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
  mealSelectorRow: {
    flexDirection: 'row',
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
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  summaryTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.textOnDark,
  },
  studentCard: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  studentInfoBox: {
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
  hostelBadge: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  hostelText: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
  },
});

export default NonAttendingStudentsScreen;
