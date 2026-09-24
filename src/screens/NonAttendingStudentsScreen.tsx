import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator, TouchableOpacity, Platform, ListRenderItemInfo } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

import { getTodayDateString } from '../utils/dateUtils';
import DatePickerField from '../components/DatePickerField';
import DemoBadge from '../components/DemoBadge';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { getDisplayData } from '../config/demoConfig';
import { DEMO_NON_ATTENDING_STUDENTS } from '../data/demoData';
import { perfLogger } from '../services/performanceLogger';

const NonAttendingStudentsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [isDemoData, setIsDemoData] = useState<boolean>(false);
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
  const [simulatedDate, setSimulatedDate] = useState(getTodayDateString());

  const fetchNonAttending = async () => {
    perfLogger.start('NonAttending_fetch');
    try {
      setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/non-attending`, {
        params: {
          meal_type: mealType,
          date: simulatedDate || undefined
        }
      });
      const display = getDisplayData(
        res.data,
        DEMO_NON_ATTENDING_STUDENTS.map(s => ({ ...s, meal_type: mealType })),
        (list) => Array.isArray(list) && list.length > 0
      );
      setStudents(display.data);
      setIsDemoData(display.isDemo);
      perfLogger.end('NonAttending_fetch', { count: display.data.length, isDemo: display.isDemo });
    } catch (err) {
      console.warn('Error fetching non-attending students, using demo data:', err);
      const display = getDisplayData(
        null,
        DEMO_NON_ATTENDING_STUDENTS.map(s => ({ ...s, meal_type: mealType }))
      );
      setStudents(display.data);
      setIsDemoData(display.isDemo);
      perfLogger.end('NonAttending_fetch', { mode: 'fallback' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (simulatedDate) {
      fetchNonAttending();
    }
  }, [mealType, simulatedDate]);

  const renderHeader = useCallback(() => (
    <View>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.title}>No-Show Tracking (Missed Meals)</Text>
          {isDemoData && <DemoBadge text="DEMO" />}
        </View>
        <Text style={styles.subtitle}>List of students who reserved a meal but did not scan entering the mess.</Text>
      </View>

      {/* Filter Row */}
      <View style={styles.filterCard}>
        <Text style={styles.filterLabel}>Select Meal Period</Text>
        <View style={styles.mealSelector}>
          {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
            <TouchableOpacity
              key={meal}
              style={[styles.mealBtn, mealType === meal && styles.mealBtnActive]}
              onPress={() => setMealType(meal)}
            >
              <Text style={[styles.mealBtnText, mealType === meal && styles.mealBtnTextActive]}>
                {meal.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <DatePickerField
          label="Filter Date"
          value={simulatedDate}
          onChange={(canonical) => setSimulatedDate(canonical)}
          style={{ marginTop: 12 }}
        />
      </View>

      <View style={[styles.cardHeader, { marginTop: 12, marginBottom: 8 }]}>
        <Text style={styles.cardTitle}>Absentees with Reservations</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{students.length} Students</Text>
        </View>
      </View>
    </View>
  ), [isDemoData, mealType, simulatedDate, students.length]);

  const renderItem = useCallback(({ item, index }: ListRenderItemInfo<any>) => {
    const name = item.student_name || item.name || 'Student';
    const initial = (name.trim() || 'S')[0]?.toUpperCase() || 'S';
    const roll = item.roll_number || item.roll || 'N/A';
    const dept = item.department || 'General';
    const hostel = item.hostel_block || item.block || 'Hostel';

    return (
      <View key={item.roll_number || `absent-${index}`} style={styles.studentRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={styles.studentInfo}>
          <Text style={styles.studentName}>{name}</Text>
          <Text style={styles.studentMeta}>
            Roll: {roll} | Dept: {dept}
          </Text>
        </View>
        <View style={styles.hostelBadge}>
          <Text style={styles.hostelText}>{hostel}</Text>
        </View>
      </View>
    );
  }, []);

  const renderEmpty = useCallback(() => {
    if (loading) return null;
    return (
      <Text style={[styles.emptyText, { marginVertical: 20 }]}>
        Awesome! No no-shows detected for this meal.
      </Text>
    );
  }, [loading]);

  return (
    <View style={styles.container}>
      <SectionErrorBoundary sectionName="Non-Attending Students List">
        {loading && students.length === 0 ? (
          <ActivityIndicator size="large" color="#edf96b" style={{ marginVertical: 40 }} />
        ) : (
          <FlatList
            data={students}
            keyExtractor={(item, idx) => item.roll_number || `absent-${idx}`}
            renderItem={renderItem}
            ListHeaderComponent={renderHeader}
            ListEmptyComponent={renderEmpty}
            contentContainerStyle={styles.contentContainer}
            initialNumToRender={10}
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
    backgroundColor: 'transparent',
  },
  contentContainer: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    padding: 24,
    gap: 20,
  },
  header: {
    backgroundColor: 'rgba(244, 63, 94, 0.2)',
    borderRadius: 24,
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#edf96b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 20,
  },
  filterCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#edf96b',
    marginBottom: 12,
  },
  mealSelector: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  mealBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  mealBtnActive: {
    backgroundColor: '#edf96b',
  },
  mealBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748b',
  },
  mealBtnTextActive: {
    color: '#1a1f26',
  },
  card: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  badge: {
    backgroundColor: '#ffe4e6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#e11d48',
  },
  emptyText: {
    color: '#64748b',
    textAlign: 'center',
    paddingVertical: 30,
    fontSize: 14,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#64748b',
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  studentMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  hostelBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  hostelText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#475569',
  },
});

export default NonAttendingStudentsScreen;
