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
            <TouchableOpacity
              style={styles.appButton}
              onPress={this.handleRestart}
              accessibilityRole="button"
              accessibilityLabel="Return to Dashboard"
            >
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
    console.warn(
      `[SECTION_ERROR_BOUNDARY] Error in ${this.props.sectionName || 'section'}:`,
      error?.message || error,
      errorInfo
    );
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
            {this.props.fallbackMessage ||
              `Unable to display ${this.props.sectionName || 'this section'}.`}
          </Text>
          <TouchableOpacity
            style={styles.sectionButton}
            onPress={this.handleRetry}
            accessibilityRole="button"
            accessibilityLabel="Retry Section"
          >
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
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  appCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    borderRadius: 32,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
    borderLeftColor: 'rgba(255, 255, 255, 0.18)',
    borderRightColor: 'rgba(232, 83, 30, 0.24)',
    borderBottomColor: 'rgba(232, 83, 30, 0.30)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 8,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        webkitBackdropFilter: 'blur(20px)',
      },
    }),
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(232, 83, 30, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconText: {
    fontFamily: 'sans-serif',
    fontSize: 28,
  },
  appTitle: {
    fontFamily: 'sans-serif',
    fontSize: 20,
    fontWeight: '800',
    color: '#1A1918',
    textAlign: 'center',
    marginBottom: 8,
  },
  appSubtitle: {
    fontFamily: 'sans-serif',
    fontSize: 13,
    color: '#6A6663',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  appButton: {
    backgroundColor: '#E8531E',
    paddingHorizontal: 24,
    paddingVertical: 14,
    minHeight: 48,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5,
  },
  appButtonText: {
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  // Section-level styles
  sectionContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.30,
    shadowRadius: 16,
    elevation: 4,
    marginVertical: 8,
    gap: 8,
  },
  sectionIcon: {
    fontFamily: 'sans-serif',
    fontSize: 22,
  },
  sectionTitle: {
    fontFamily: 'sans-serif',
    color: '#6A6663',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  sectionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 14,
    marginTop: 4,
  },
  sectionButtonText: {
    fontFamily: 'sans-serif',
    color: '#D94514',
    fontSize: 13,
    fontWeight: '800',
  },
});

export default AppErrorBoundary;
