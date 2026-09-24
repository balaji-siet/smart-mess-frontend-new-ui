import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { EventEmitter } from 'events';
import { Platform } from 'react-native';
import { checkBackendHealth } from './ApiService';

const WEB_HEALTH_GRACE_MS = 5 * 60 * 1000;
const WEB_HEALTH_POLL_MS = 20000;
const WEB_FAILURES_BEFORE_UNAVAILABLE = 3;

export enum NetworkState {
  ONLINE = 'ONLINE',
  OFFLINE = 'OFFLINE',
  SERVER_UNAVAILABLE = 'SERVER_UNAVAILABLE',
  LOCAL_NETWORK = 'LOCAL_NETWORK',
}

class NetworkService extends EventEmitter {
  private currentState: NetworkState = Platform.OS === 'web' ? NetworkState.ONLINE : NetworkState.OFFLINE;
  private backendReachable: boolean = Platform.OS === 'web';
  private lastSuccessfulHealthAt = Platform.OS === 'web' ? Date.now() : 0;
  private consecutiveHealthFailures = 0;
  private webHealthTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.init();
  }

  private async init() {
    // Subscribe to NetInfo changes
    NetInfo.addEventListener(this.handleNetInfoChange);
    this.startWebHealthPolling();
    // Initial check
    const netState = await NetInfo.fetch();
    this.handleNetInfoChange(netState);
  }

  private startWebHealthPolling() {
    if (Platform.OS !== 'web' || this.webHealthTimer) {
      return;
    }

    const runHealthCheck = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.setNetworkState(NetworkState.OFFLINE, false);
        return;
      }

      this.handleNetInfoChange({
        type: 'unknown',
        isConnected: true,
        isInternetReachable: true,
        details: null,
      } as unknown as NetInfoState);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', runHealthCheck);
      window.addEventListener('offline', runHealthCheck);
    }

    this.webHealthTimer = setInterval(runHealthCheck, WEB_HEALTH_POLL_MS);
  }

  private setNetworkState(nextState: NetworkState, nextBackendReachable: boolean) {
    const previousState = this.currentState;
    const previousBackendReachable = this.backendReachable;

    this.currentState = nextState;
    this.backendReachable = nextBackendReachable;

    if (this.currentState !== previousState || this.backendReachable !== previousBackendReachable) {
      this.emit('change', this.currentState);
    }
  }

  private handleNetInfoChange = async (state: NetInfoState) => {
    const browserIsExplicitlyOffline = (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false
    );
    const hasConnection = Platform.OS === 'web'
      ? !browserIsExplicitlyOffline
      : Boolean(state.isConnected);
    const shouldCheckBackend = Boolean(
      hasConnection && (state.isInternetReachable || Platform.OS === 'web')
    );

    if (shouldCheckBackend) {
      // internet reachable, now check backend health
      const backendOk = await checkBackendHealth();
      if (backendOk) {
        this.consecutiveHealthFailures = 0;
        this.lastSuccessfulHealthAt = Date.now();
        this.setNetworkState(NetworkState.ONLINE, true);
      } else {
        this.consecutiveHealthFailures += 1;
        const hasRecentWebHealth = (
          Platform.OS === 'web' &&
          this.lastSuccessfulHealthAt > 0 &&
          Date.now() - this.lastSuccessfulHealthAt < WEB_HEALTH_GRACE_MS
        );
        const shouldHoldWebOnline = (
          Platform.OS === 'web' &&
          (hasRecentWebHealth || this.consecutiveHealthFailures < WEB_FAILURES_BEFORE_UNAVAILABLE)
        );
        this.setNetworkState(shouldHoldWebOnline ? NetworkState.ONLINE : NetworkState.SERVER_UNAVAILABLE, false);
      }
    } else if (state.isConnected && Platform.OS !== 'web') {
      // Connected to a network but no internet (e.g., Android local LAN backend)
      this.setNetworkState(NetworkState.LOCAL_NETWORK, false);
    } else if (state.isConnected) {
      this.setNetworkState(NetworkState.SERVER_UNAVAILABLE, false);
    } else {
      this.setNetworkState(NetworkState.OFFLINE, false);
    }
  };

  public getState(): NetworkState {
    return this.currentState;
  }

  public isBackendReachable(): boolean {
    return this.backendReachable;
  }
}

export const networkService = new NetworkService();
