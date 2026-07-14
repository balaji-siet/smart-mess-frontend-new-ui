import React from 'react';
import { StyleSheet, Text, View, ScrollView, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Header Banner Card (Alerts style) */}
      <AnimatedCard style={styles.headerCard} delay={0}>
        <Text style={styles.welcomeText}>Welcome Back,</Text>
        <Text style={styles.nameText}>{user?.name || 'Student'}</Text>
        <Text style={styles.taglineText}>Choose meals, reduce waste, and keep the mess team perfectly prepared.</Text>
      </AnimatedCard>

      <View style={styles.dashboardGrid}>
        
        {/* Profile Card (Left column) */}
        <AnimatedCard style={styles.infoCard} delay={100}>
          <Text style={styles.sectionTitle}>Profile Details</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Roll Number</Text>
            <Text style={styles.infoValue}>{user?.roll_number}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Department</Text>
            <Text style={styles.infoValue}>{user?.department}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>College Email</Text>
            <Text style={styles.infoValue}>{user?.email}</Text>
          </View>
          
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={[styles.infoValue, styles.roleValue]}>{user?.role?.toUpperCase()}</Text>
          </View>
        </AnimatedCard>

        {/* Navigation Action Buttons (Right column) */}
        <View style={styles.actionsContainer}>
          <AnimatedButton 
            style={styles.actionButton}
            onPress={() => navigation.navigate('Reservation')}
          >
            <View style={[styles.actionIconContainer, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
              <Text style={styles.actionIconText}>🍽️</Text>
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Meal Reservations</Text>
              <Text style={styles.actionDesc}>Book Breakfast, Lunch, & Dinner for today/tomorrow.</Text>
            </View>
          </AnimatedButton>



          {user?.role === 'admin' && (
            <AnimatedButton 
              style={styles.actionButton}
              onPress={() => navigation.navigate('SupervisorDashboard')}
            >
              <View style={[styles.actionIconContainer, { backgroundColor: 'rgba(244, 63, 94, 0.15)' }]}>
                <Text style={styles.actionIconText}>📊</Text>
              </View>
              <View style={styles.actionInfo}>
                <Text style={styles.actionTitle}>Supervisor Dashboard</Text>
                <Text style={styles.actionDesc}>Review overall attendance, stats, and AI demand predictions.</Text>
              </View>
            </AnimatedButton>
          )}
        </View>
      </View>

      {/* Sign Out Button */}
      <AnimatedButton style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutButtonText}>Sign Out</Text>
      </AnimatedButton>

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
    maxWidth: 800,
    alignSelf: 'center',
    padding: 24,
    alignItems: 'stretch',
  },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 4,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  welcomeText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  nameText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#edf96b',
    marginTop: 4,
    marginBottom: 8,
  },
  taglineText: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 18,
  },
  dashboardGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    alignItems: 'stretch',
    marginBottom: 20,
  },
  infoCard: {
    flex: 1.2,
    minWidth: 280,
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
    paddingBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
  },
  infoLabel: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  infoValue: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  roleValue: {
    color: '#38bdf8',
  },
  actionsContainer: {
    flex: 1.5,
    minWidth: 280,
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 16,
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
  actionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionIconText: {
    fontSize: 20,
  },
  actionInfo: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 2,
  },
  actionDesc: {
    fontSize: 11,
    color: '#94a3b8',
    lineHeight: 15,
  },
  logoutButton: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#f43f5e',
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 40,
    backgroundColor: 'transparent',
  },
  logoutButtonText: {
    color: '#f43f5e',
    fontSize: 14,
    fontWeight: '800',
  },
});

export default HomeScreen;
