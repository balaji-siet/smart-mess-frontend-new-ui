import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { networkService, NetworkState } from '../services/networkService';
import { offlineSyncService, SyncState } from '../services/offlineSyncService';

interface Props {
  onManualSync?: () => void;
}

export const NetworkStatusBanner: React.FC<Props> = ({ onManualSync }) => {
  const [networkState, setNetworkState] = useState<NetworkState>(networkService.getState());
  const [syncState, setSyncState] = useState<SyncState>(offlineSyncService.getState());
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    // Listen to network changes
    const onNetChange = (state: NetworkState) => {
      setNetworkState(state);
    };
    networkService.on('change', onNetChange);

    // Listen to sync engine state changes
    const onSyncChange = (state: SyncState) => {
      setSyncState(state);
    };
    offlineSyncService.on('stateChange', onSyncChange);

    // Initial query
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

  // Determine banner mode & details
  const isOffline = networkState === NetworkState.OFFLINE;
  const isServerUnavailable = networkState === NetworkState.SERVER_UNAVAILABLE;
  const showServerUnavailableBanner = isServerUnavailable && Platform.OS !== 'web';
  const isLocalNetwork = networkState === NetworkState.LOCAL_NETWORK;
  const isSyncing = syncState.status === 'SYNCING' || isRetrying;
  const isPending = syncState.pendingCount > 0;
  const isError = syncState.status === 'ERROR';

  // Do not show banner when completely online with 0 pending items (or keep it super minimal)
  if (networkState === NetworkState.ONLINE && !isSyncing && !isPending && !isError) {
    return null;
  }

  // 1. Syncing State (Priority)
  if (isSyncing) {
    return (
      <View style={[styles.banner, styles.syncingBanner]}>
        <ActivityIndicator size="small" color="#f97316" style={styles.iconMargin} />
        <Text style={styles.syncingText}>
          Synchronizing changes ({syncState.pendingCount} pending)...
        </Text>
      </View>
    );
  }

  // 2. Offline Mode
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

  // 3. Server Unavailable
  if (showServerUnavailableBanner) {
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

  // 4. Sync Error / Failed
  if (isError && !isOffline && !showServerUnavailableBanner) {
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
          >
            <Text style={styles.retryBtnText}>Retry Sync</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 5. Pending Changes on Online / Local Network
  if (isPending) {
    return (
      <View style={[styles.banner, styles.pendingBanner]}>
        <View style={styles.rowBetween}>
          <View style={styles.row}>
            <View style={[styles.dot, styles.yellowDot]} />
            <Text style={styles.pendingText}>
              {syncState.pendingCount} change{syncState.pendingCount > 1 ? 's' : ''} pending sync
            </Text>
          </View>
          <TouchableOpacity 
            style={styles.syncBtn} 
            onPress={handleRetrySync}
            disabled={isSyncing}
          >
            <Text style={styles.syncBtnText}>Sync Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 6. Local Network (Fully operational)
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

const styles = StyleSheet.create({
  banner: {
    paddingVertical: 7,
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
    backgroundColor: '#ef4444',
  },
  yellowDot: {
    backgroundColor: '#eab308',
  },
  greenDot: {
    backgroundColor: '#22c55e',
  },
  iconMargin: {
    marginRight: 8,
  },
  offlineBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(239, 68, 68, 0.3)',
  },
  offlineText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  serverUnavailBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(239, 68, 68, 0.3)',
  },
  serverUnavailText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  syncingBanner: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(249, 115, 22, 0.3)',
  },
  syncingText: {
    color: '#fdba74',
    fontSize: 12,
    fontWeight: '600',
  },
  pendingBanner: {
    backgroundColor: 'rgba(234, 179, 8, 0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(234, 179, 8, 0.3)',
  },
  pendingText: {
    color: '#fef08a',
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(239, 68, 68, 0.3)',
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  localNetworkBanner: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(34, 197, 94, 0.25)',
  },
  localNetworkText: {
    color: '#86efac',
    fontSize: 12,
    fontWeight: '600',
  },
  syncBtn: {
    backgroundColor: '#ca8a04',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 4,
  },
  syncBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  retryBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 4,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
});

export default NetworkStatusBanner;
