import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator } from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

const DiagnosticsScreen: React.FC = () => {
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
      console.log(`[DIAGNOSTICS] Pinging health endpoint: ${diagUrl}`);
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
      console.error('[DIAGNOSTICS AUDIT ERROR]', err);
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
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContainer}>
      <AnimatedCard style={styles.card} delay={100}>
        <Text style={styles.title}>🔍 Network & Database Audit</Text>
        <Text style={styles.subtitle}>Smart Mess Connection Diagnostics</Text>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <Text style={styles.label}>Configured API URL:</Text>
          <Text style={styles.value} numberOfLines={1} ellipsizeMode="middle">
            {diagnostics.serverUrl}
          </Text>
        </View>

        <View style={styles.statusBox}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Backend Server:</Text>
            <Text style={[
              styles.statusValue,
              { color: diagnostics.backendStatus === 'Active' ? '#4ade80' : '#f87171' }
            ]}>
              {diagnostics.backendStatus}
            </Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Database Connection:</Text>
            <Text style={[
              styles.statusValue,
              { color: diagnostics.databaseStatus === 'Connected' || diagnostics.databaseStatus === 'online' ? '#4ade80' : '#f87171' }
            ]}>
              {diagnostics.databaseStatus}
            </Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Database Name:</Text>
            <Text style={styles.statusValue}>{diagnostics.databaseName}</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Total Students:</Text>
            <Text style={styles.statusValue}>{diagnostics.totalStudents}</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Total Supervisors:</Text>
            <Text style={styles.statusValue}>{diagnostics.totalSupervisors}</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Total Reservations:</Text>
            <Text style={styles.statusValue}>{diagnostics.totalReservations}</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Total Attendance Records:</Text>
            <Text style={styles.statusValue}>{diagnostics.totalAttendance}</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Response Time:</Text>
            <Text style={styles.statusValue}>{diagnostics.responseTime}</Text>
          </View>
        </View>

        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Last Error / Details:</Text>
          <Text style={[
            styles.errorContent,
            { color: diagnostics.lastError === 'None' ? '#94a3b8' : '#fca5a5' }
          ]}>
            {diagnostics.lastError}
          </Text>
        </View>

        <AnimatedButton 
          style={styles.refreshBtn} 
          onPress={loading ? () => {} : runAudit}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#111827" />
          ) : (
            <Text style={styles.refreshBtnText}>Re-Run Connection Test</Text>
          )}
        </AnimatedButton>
      </AnimatedCard>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1b1f24',
  },
  scrollContainer: {
    padding: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 450,
    backgroundColor: '#232931',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#393e46',
    marginVertical: 16,
  },
  infoRow: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  value: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2dd4bf',
    backgroundColor: '#1e242b',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#393e46',
  },
  statusBox: {
    backgroundColor: '#1e242b',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#393e46',
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  statusLabel: {
    fontSize: 14,
    color: '#e2e8f0',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  errorBox: {
    backgroundColor: '#3f2225',
    borderColor: '#5c2d31',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  errorTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fca5a5',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  errorContent: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  refreshBtn: {
    backgroundColor: '#2dd4bf',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#2dd4bf',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  refreshBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
});

export default DiagnosticsScreen;
