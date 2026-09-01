import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { EventEmitter } from 'events';
import { checkBackendHealth } from './ApiService';

export enum NetworkState {
  ONLINE = 'ONLINE',
  OFFLINE = 'OFFLINE',
  SERVER_UNAVAILABLE = 'SERVER_UNAVAILABLE',
  LOCAL_NETWORK = 'LOCAL_NETWORK',
}

class NetworkService extends EventEmitter {
  private currentState: NetworkState = NetworkState.OFFLINE;
  private backendReachable: boolean = false;

  constructor() {
    super();
    this.init();
  }

  private async init() {
    // Subscribe to NetInfo changes
    NetInfo.addEventListener(this.handleNetInfoChange);
    // Initial check
    const netState = await NetInfo.fetch();
    this.handleNetInfoChange(netState);
  }

  private handleNetInfoChange = async (state: NetInfoState) => {
    const wasOnline = this.currentState !== NetworkState.OFFLINE && this.currentState !== NetworkState.SERVER_UNAVAILABLE;
    const isConnected = state.isConnected && state.isInternetReachable;
    if (isConnected) {
      // internet reachable, now check backend health
      const backendOk = await checkBackendHealth();
      this.backendReachable = backendOk;
      this.currentState = backendOk ? NetworkState.ONLINE : NetworkState.SERVER_UNAVAILABLE;
    } else if (state.isConnected) {
      // Connected to a network but no internet (e.g., local LAN)
      this.backendReachable = false;
      this.currentState = NetworkState.LOCAL_NETWORK;
    } else {
      this.backendReachable = false;
      this.currentState = NetworkState.OFFLINE;
    }
    if (this.currentState !== (wasOnline ? NetworkState.ONLINE : NetworkState.OFFLINE)) {
      this.emit('change', this.currentState);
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
