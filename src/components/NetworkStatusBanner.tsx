import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { networkService, NetworkState } from '../services/networkService';
import { offlineSyncService, SyncState } from '../services/offlineSyncService';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';

interface Props {
  onManualSync?: () => void;
}

export const NetworkStatusBanner: React.FC<Props> = ({ onManualSync }) => {
  const [networkState, setNetworkState] = useState<NetworkState>(networkService.getState());
  const [syncState, setSyncState] = useState<SyncState>(offlineSyncService.getState());
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    const onNetChange = (state: NetworkState) => setNetworkState(state);
    networkService.on('change', onNetChange);

    const onSyncChange = (state: SyncState) => setSyncState(state);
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
    setIsRetrying(true);
    try {
      if (onManualSync) {
        onManualSync();
      } else {
        await offlineSyncService.startSync();
      }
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

  // Completely online with 0 pending items -> no banner needed
  if (networkState === NetworkState.ONLINE && !isSyncing && !isPending && !isError) {
    return null;
  }

  // 1. Syncing State
  if (isSyncing) {
    return (
      <View style={[styles.container, styles.syncingBg, shadows.subtle]}>
        <ActivityIndicator size="small" color={colors.primaryDarkText} style={styles.iconMargin} />
        <Text style={styles.syncingText}>
          SYNCHRONIZING {syncState.pendingCount > 0 ? `(${syncState.pendingCount} PENDING)` : ''}...
        </Text>
      </View>
    );
  }

  // 2. Offline Mode
  if (isOffline) {
    return (
      <View style={[styles.container, styles.offlineBg, shadows.subtle]}>
        <View style={styles.pillRow}>
          <View style={[styles.dot, styles.redDot]} />
          <Text style={styles.offlineText}>
            OFFLINE MODE {isPending ? `• ${syncState.pendingCount} PENDING SYNC` : '• CACHED DATA'}
          </Text>
        </View>
      </View>
    );
  }

  // 3. Server Unavailable
  if (isServerUnavailable) {
    return (
      <View style={[styles.container, styles.unavailableBg, shadows.subtle]}>
        <View style={styles.pillRow}>
          <View style={[styles.dot, styles.redDot]} />
          <Text style={styles.unavailableText}>
            SERVER UNAVAILABLE {isPending ? `• ${syncState.pendingCount} QUEUED` : '• CACHED SNAPSHOT'}
          </Text>
        </View>
      </View>
    );
  }

  // 4. Pending Sync with available network
  if (isPending) {
    return (
      <View style={[styles.container, styles.pendingBg, shadows.subtle]}>
        <View style={styles.pillRow}>
          <View style={[styles.dot, styles.yellowDot]} />
          <Text style={styles.pendingText}>
            {syncState.pendingCount} ACTION(S) PENDING SYNC
          </Text>
        </View>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={handleRetrySync}
          disabled={isRetrying}
          accessibilityRole="button"
          accessibilityLabel="Sync Now"
        >
          <Text style={styles.actionBtnText}>
            {isRetrying ? 'SYNCING...' : 'SYNC NOW'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 5. Local Network
  if (isLocalNetwork) {
    return (
      <View style={[styles.container, styles.localBg, shadows.subtle]}>
        <View style={styles.pillRow}>
          <View style={[styles.dot, styles.yellowDot]} />
          <Text style={styles.localText}>LOCAL NETWORK MODE</Text>
        </View>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
    borderWidth: 1,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: spacing.xs,
  },
  redDot: {
    backgroundColor: colors.error,
  },
  yellowDot: {
    backgroundColor: colors.accentYellow,
  },
  iconMargin: {
    marginRight: spacing.xs,
  },
  // Backgrounds & Borders
  syncingBg: {
    backgroundColor: colors.accentYellow,
    borderColor: colors.accentYellow,
  },
  syncingText: {
    color: colors.primaryDarkText,
    fontSize: typography.caption,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  offlineBg: {
    backgroundColor: colors.deepDark,
    borderColor: colors.error,
  },
  offlineText: {
    color: colors.error,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  unavailableBg: {
    backgroundColor: colors.deepDark,
    borderColor: colors.error,
  },
  unavailableText: {
    color: colors.error,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  pendingBg: {
    backgroundColor: colors.deepDark,
    borderColor: colors.accentYellow,
  },
  pendingText: {
    color: colors.accentYellow,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  localBg: {
    backgroundColor: colors.deepDark,
    borderColor: colors.subtleBorderDark,
  },
  localText: {
    color: colors.textOnDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  actionBtn: {
    backgroundColor: colors.accentYellow,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginLeft: spacing.xs,
  },
  actionBtnText: {
    color: colors.primaryDarkText,
    fontSize: typography.micro,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

export default NetworkStatusBanner;
