import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';

// ----------------------------------------------------------------------
// 1. App-Level Error Boundary
// Catches fatal render errors across the entire app tree and prevents app crashes
// ----------------------------------------------------------------------
interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[SMART_MESS_APP_ERROR_BOUNDARY] Caught error:', error, errorInfo);
  }

  handleRestart = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.appContainer}>
          <View style={styles.appCard}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>🛡️</Text>
            </View>
            <Text style={styles.appTitle}>SMART MESS Active Protection</Text>
            <Text style={styles.appSubtitle}>
              An unexpected display issue was safely contained. Your session and data remain secure.
            </Text>
            <TouchableOpacity style={styles.appButton} onPress={this.handleRestart}>
              <Text style={styles.appButtonText}>Return to Dashboard</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

// ----------------------------------------------------------------------
// 2. Section-Level Error Boundary
// Catches errors in individual charts, lists, or analytics cards
// ----------------------------------------------------------------------
interface SectionErrorBoundaryProps {
  children: ReactNode;
  sectionName?: string;
  fallbackMessage?: string;
  style?: object;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

export class SectionErrorBoundary extends Component<SectionErrorBoundaryProps, SectionErrorBoundaryState> {
  state: SectionErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn(`[SECTION_ERROR_BOUNDARY] Error in ${this.props.sectionName || 'section'}:`, error?.message || error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={[styles.sectionContainer, this.props.style]}>
          <Text style={styles.sectionIcon}>⚠️</Text>
          <Text style={styles.sectionTitle}>
            {this.props.fallbackMessage || `Unable to display ${this.props.sectionName || 'this section'}.`}
          </Text>
          <TouchableOpacity style={styles.sectionButton} onPress={this.handleRetry}>
            <Text style={styles.sectionButtonText}>Retry Section</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  // App-level styles
  appContainer: {
    flex: 1,
    backgroundColor: '#181d23',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  appCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: 'rgba(35, 41, 49, 0.85)',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(237, 249, 107, 0.3)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        webkitBackdropFilter: 'blur(20px)',
      }
    })
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(237, 249, 107, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconText: {
    fontSize: 28,
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#edf96b',
    textAlign: 'center',
    marginBottom: 8,
  },
  appSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  appButton: {
    backgroundColor: '#edf96b',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  appButtonText: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '800',
  },

  // Section-level styles
  sectionContainer: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: 8,
    gap: 8,
  },
  sectionIcon: {
    fontSize: 22,
  },
  sectionTitle: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  sectionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 4,
  },
  sectionButtonText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default AppErrorBoundary;
