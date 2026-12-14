import React, { useState, useEffect, useRef } from 'react';
import { safeHaptics } from '../utils/haptics';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MotiView } from 'moti';
import { useReducedMotion } from 'react-native-reanimated';
import { networkService, NetworkState } from '../services/networkService';
import { offlineSyncService, SyncState } from '../services/offlineSyncService';

interface Props {
  onManualSync?: () => void;
}

export const NetworkStatusBanner: React.FC<Props> = ({ onManualSync }) => {
  const reducedMotion = useReducedMotion();
  const [networkState, setNetworkState] = useState<NetworkState>(networkService.getState());
  const [syncState, setSyncState] = useState<SyncState>(offlineSyncService.getState());
  const [isRetrying, setIsRetrying] = useState(false);
  const [showSyncSuccess, setShowSyncSuccess] = useState(false);
  const prevStatusRef = useRef<string>('IDLE');

  useEffect(() => {
    const onNetChange = (state: NetworkState) => {
      setNetworkState(state);
    };
    networkService.on('change', onNetChange);

    const onSyncChange = (state: SyncState) => {
      const wasSyncing = prevStatusRef.current === 'SYNCING';
      setSyncState(state);
      if (state.status === 'SUCCESS' || (wasSyncing && state.pendingCount === 0 && state.status !== 'ERROR')) {
        setShowSyncSuccess(true);
        safeHaptics.notificationSuccess();
        setTimeout(() => setShowSyncSuccess(false), 2600);
      } else if (state.status === 'ERROR') {
        safeHaptics.notificationError();
      }
      prevStatusRef.current = state.status;
    };
    offlineSyncService.on('stateChange', onSyncChange);

    setNetworkState(networkService.getState());
    setSyncState(offlineSyncService.getState());

    return () => {
      networkService.off('change', onNetChange);
      offlineSyncService.off('stateChange', onSyncChange);
    };
  }, []);

  const handleRetrySync = async () => {
    if (isRetrying || syncState.status === 'SYNCING') return;
    safeHaptics.impactLight();
    setIsRetrying(true);
    try {
      if (onManualSync) {
        onManualSync();
      } else {
        await offlineSyncService.startSync();
      }
    } catch {
      safeHaptics.notificationError();
    } finally {
      setIsRetrying(false);
    }
  };

  const isOffline = networkState === NetworkState.OFFLINE;
  const isServerUnavailable = networkState === NetworkState.SERVER_UNAVAILABLE;
  const isLocalNetwork = networkState === NetworkState.LOCAL_NETWORK;
  const isSyncing = syncState.status === 'SYNCING' || isRetrying;
  const isPending = syncState.pendingCount > 0;
  const isError = syncState.status === 'ERROR';

  if (networkState === NetworkState.ONLINE && !isSyncing && !isPending && !isError && !showSyncSuccess) {
    return null;
  }

  const renderBannerContent = () => {
    if (showSyncSuccess) {
      return (
        <View style={[styles.banner, styles.syncSuccessBanner]}>
          <Text style={styles.syncSuccessText}>✓ All changes synchronized</Text>
        </View>
      );
    }

    if (isSyncing) {
      return (
        <View style={[styles.banner, styles.syncingBanner]}>
          <ActivityIndicator size="small" color="#E8531E" style={styles.iconMargin} />
          <Text style={styles.syncingText}>
            Synchronizing changes ({syncState.pendingCount} pending)...
          </Text>
        </View>
      );
    }

    if (isOffline) {
      return (
        <View style={[styles.banner, styles.offlineBanner]}>
          <View style={styles.row}>
            <View style={[styles.dot, styles.redDot]} />
            <Text style={styles.offlineText}>
              Offline Mode {isPending ? `• ${syncState.pendingCount} pending sync` : '• Cached data'}
            </Text>
          </View>
        </View>
      );
    }

    if (isServerUnavailable) {
      return (
        <View style={[styles.banner, styles.serverUnavailBanner]}>
          <View style={styles.row}>
            <View style={[styles.dot, styles.redDot]} />
            <Text style={styles.serverUnavailText}>
              Server Unavailable {isPending ? `• ${syncState.pendingCount} queued` : '• Using cached data'}
            </Text>
          </View>
        </View>
      );
    }

    if (isError && !isOffline && !isServerUnavailable) {
      return (
        <View style={[styles.banner, styles.errorBanner]}>
          <View style={styles.rowBetween}>
            <View style={styles.row}>
              <View style={[styles.dot, styles.redDot]} />
              <Text style={styles.errorText}>
                Sync issue: {syncState.pendingCount} pending
              </Text>
            </View>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={handleRetrySync}
              disabled={isSyncing}
              accessibilityRole="button"
              accessibilityLabel="Retry Sync"
            >
              <Text style={styles.retryBtnText}>Retry Sync</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    if (isPending) {
      return (
        <View style={[styles.banner, styles.pendingBanner]}>
          <View style={styles.rowBetween}>
            <View style={styles.row}>
              <View style={[styles.dot, styles.amberDot]} />
              <Text style={styles.pendingText}>
                {syncState.pendingCount} change{syncState.pendingCount > 1 ? 's' : ''} pending sync
              </Text>
            </View>
            <TouchableOpacity
              style={styles.syncBtn}
              onPress={handleRetrySync}
              disabled={isSyncing}
              accessibilityRole="button"
              accessibilityLabel="Sync Now"
            >
              <Text style={styles.syncBtnText}>Sync Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    if (isLocalNetwork) {
      return (
        <View style={[styles.banner, styles.localNetworkBanner]}>
          <View style={styles.row}>
            <View style={[styles.dot, styles.greenDot]} />
            <Text style={styles.localNetworkText}>
              Local Network • Server Connected
            </Text>
          </View>
        </View>
      );
    }

    return null;
  };

  const content = renderBannerContent();
  if (!content) return null;

  return (
    <MotiView
      from={reducedMotion ? { opacity: 1, translateY: 0 } : { opacity: 0, translateY: -16 }}
      animate={{ opacity: 1, translateY: 0 }}
      exit={reducedMotion ? { opacity: 0, translateY: 0 } : { opacity: 0, translateY: -16 }}
      transition={{ type: 'timing', duration: reducedMotion ? 0 : 280 }}
      style={styles.animatedWrapper}
    >
      {content}
    </MotiView>
  );
};

const styles = StyleSheet.create({
  animatedWrapper: {
    width: '100%',
    zIndex: 9999,
  },
  banner: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  redDot: {
    backgroundColor: '#D13B1C',
  },
  amberDot: {
    backgroundColor: '#E8531E',
  },
  greenDot: {
    backgroundColor: '#15803D',
  },
  iconMargin: {
    marginRight: 8,
  },
  offlineBanner: {
    backgroundColor: 'rgba(255, 240, 238, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(209, 59, 28, 0.25)',
  },
  offlineText: {
    fontFamily: 'sans-serif',
    color: '#991B1B',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  serverUnavailBanner: {
    backgroundColor: 'rgba(255, 240, 238, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(209, 59, 28, 0.25)',
  },
  serverUnavailText: {
    fontFamily: 'sans-serif',
    color: '#991B1B',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  syncSuccessBanner: {
    backgroundColor: 'rgba(236, 253, 245, 0.94)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(21, 128, 61, 0.25)',
  },
  syncSuccessText: {
    fontFamily: 'sans-serif',
    color: '#15803D',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  syncingBanner: {
    backgroundColor: 'rgba(255, 245, 235, 0.94)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(232, 83, 30, 0.25)',
  },
  syncingText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pendingBanner: {
    backgroundColor: 'rgba(255, 245, 235, 0.94)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(232, 83, 30, 0.25)',
  },
  pendingText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 240, 238, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(209, 59, 28, 0.25)',
  },
  errorText: {
    fontFamily: 'sans-serif',
    color: '#991B1B',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  localNetworkBanner: {
    backgroundColor: 'rgba(236, 253, 245, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(21, 128, 61, 0.25)',
  },
  localNetworkText: {
    fontFamily: 'sans-serif',
    color: '#15803D',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  syncBtn: {
    backgroundColor: '#242426',
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtnText: {
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  retryBtn: {
    backgroundColor: '#D13B1C',
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '700',
  },
});

export default NetworkStatusBanner;
