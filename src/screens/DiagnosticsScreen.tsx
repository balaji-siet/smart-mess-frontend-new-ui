import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill } from '../components/ui/StatusPill';

export const DiagnosticsScreen: React.FC = () => {
  const { apiUrl } = useAuth();
  const [loading, setLoading] = useState(false);
  const [diagnostics, setDiagnostics] = useState({
    serverUrl: apiUrl || 'Not Configured',
    backendStatus: 'Unknown',
    databaseStatus: 'Unknown',
    databaseName: 'BAVA',
    totalStudents: '---',
    totalSupervisors: '---',
    totalReservations: '---',
    totalAttendance: '---',
    responseTime: '---',
    lastError: 'None'
  });

  const runAudit = async () => {
    setLoading(true);
    const startTime = Date.now();
    const diagUrl = `${apiUrl}/diagnostics`;

    try {
      const response = await axios.get(diagUrl, { timeout: 6000 });
      const duration = Date.now() - startTime;
      
      setDiagnostics({
        serverUrl: apiUrl,
        backendStatus: 'Active',
        databaseStatus: response.data.connectionStatus || 'Connected',
        databaseName: response.data.databaseName || 'BAVA',
        totalStudents: response.data.totalStudents !== undefined ? String(response.data.totalStudents) : '---',
        totalSupervisors: response.data.totalSupervisors !== undefined ? String(response.data.totalSupervisors) : '---',
        totalReservations: response.data.totalReservations !== undefined ? String(response.data.totalReservations) : '---',
        totalAttendance: response.data.totalAttendance !== undefined ? String(response.data.totalAttendance) : '---',
        responseTime: `${duration}ms`,
        lastError: 'None'
      });
    } catch (err: any) {
      const duration = Date.now() - startTime;
      
      setDiagnostics({
        serverUrl: apiUrl || 'Not Configured',
        backendStatus: 'Unreachable',
        databaseStatus: 'Unreachable',
        databaseName: 'BAVA',
        totalStudents: '---',
        totalSupervisors: '---',
        totalReservations: '---',
        totalAttendance: '---',
        responseTime: `${duration}ms`,
        lastError: err.message || 'Network Connection Refused'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAudit();
  }, [apiUrl]);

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
            <Text style={styles.badgePillText}>SYSTEM TELEMETRY</Text>
          </View>
          <Text style={styles.headerTitle}>System Diagnostics</Text>
          <Text style={styles.headerSubtitle}>
            Live gateway reachability, database connectivity, and backend latency audit
          </Text>
        </View>

        <View style={styles.mainContent}>
          {/* SERVER GATEWAY CARD */}
          <View style={[styles.card, shadows.medium]}>
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={styles.cardSupertitle}>GATEWAY ENDPOINT</Text>
                <Text style={styles.cardTitle}>Host Connection</Text>
              </View>
              <StatusPill
                label={diagnostics.backendStatus === 'Active' ? 'ACTIVE' : 'UNREACHABLE'}
                type={diagnostics.backendStatus === 'Active' ? 'reserved' : 'failed'}
                size="sm"
              />
            </View>
            <Text style={styles.endpointUrlText} numberOfLines={1}>
              {diagnostics.serverUrl}
            </Text>
          </View>

          {/* HEALTH AUDIT METRICS TABLE */}
          <View style={[styles.card, shadows.medium]}>
            <Text style={styles.cardSectionHeader}>Component Status</Text>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Backend API Status</Text>
              <Text style={[styles.diagVal, diagnostics.backendStatus === 'Active' ? styles.diagSuccess : styles.diagFail]}>
                {diagnostics.backendStatus}
              </Text>
            </View>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Database Status</Text>
              <Text style={[styles.diagVal, diagnostics.databaseStatus === 'Connected' ? styles.diagSuccess : styles.diagFail]}>
                {diagnostics.databaseStatus}
              </Text>
            </View>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Database Name</Text>
              <Text style={styles.diagVal}>{diagnostics.databaseName}</Text>
            </View>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Latency / Ping</Text>
              <Text style={styles.diagVal}>{diagnostics.responseTime}</Text>
            </View>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Registered Students</Text>
              <Text style={styles.diagVal}>{diagnostics.totalStudents}</Text>
            </View>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Supervisors / Admins</Text>
              <Text style={styles.diagVal}>{diagnostics.totalSupervisors}</Text>
            </View>

            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Reservations in DB</Text>
              <Text style={styles.diagVal}>{diagnostics.totalReservations}</Text>
            </View>

            <View style={[styles.diagRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.diagLabel}>Attendance Records</Text>
              <Text style={styles.diagVal}>{diagnostics.totalAttendance}</Text>
            </View>
          </View>

          {/* RE-RUN AUDIT CTA */}
          <View style={{ marginTop: spacing.md }}>
            <PillButton
              label="RUN DIAGNOSTICS AUDIT"
              onPress={runAudit}
              variant="accent"
              size="lg"
              loading={loading}
            />
          </View>
        </View>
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
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  card: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.card,
    padding: spacing.xl,
    marginBottom: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardSupertitle: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.secondaryDarkText,
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  endpointUrlText: {
    fontSize: typography.caption,
    color: colors.secondaryDarkText,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 4,
  },
  cardSectionHeader: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
    marginBottom: spacing.md,
  },
  diagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.inputBorder,
  },
  diagLabel: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.secondaryDarkText,
  },
  diagVal: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  diagSuccess: {
    color: colors.success,
  },
  diagFail: {
    color: colors.error,
  },
});

export default DiagnosticsScreen;
