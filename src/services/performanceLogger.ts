import { Platform } from 'react-native';

export type PerfEventType =
  | 'PERF_LOGIN'
  | 'PERF_DASHBOARD'
  | 'PERF_RESERVATION_LOAD'
  | 'PERF_RESERVE_ACTION'
  | 'PERF_CANCEL_ACTION'
  | 'PERF_FEEDBACK_LOAD'
  | 'PERF_PHOTO_PICK'
  | 'PERF_PHOTO_PROCESS'
  | 'PERF_PHOTO_UPLOAD'
  | 'PERF_FEEDBACK_SUBMIT'
  | 'PERF_SUPERVISOR_DASHBOARD'
  | 'PERF_LEADERBOARD_LOAD'
  | 'PERF_ATTENDANCE_LOAD'
  | 'PERF_MENU_LOAD'
  | 'PERF_STUDENT_MGMT'
  | 'PERF_NON_ATTENDING';

interface PerfSample {
  type: PerfEventType;
  durationMs: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

class PerformanceLogger {
  private samples: PerfSample[] = [];
  private activeMarks: Map<string, number> = new Map();
  private isEnabled: boolean = __DEV__ || process.env.NODE_ENV !== 'production';

  start(markKey: string): void {
    this.activeMarks.set(markKey, Date.now());
  }

  end(markKey: string, typeOrMeta?: PerfEventType | Record<string, any>, maybeMeta?: Record<string, any>): number {
    const startTime = this.activeMarks.get(markKey);
    if (!startTime) return 0;
    this.activeMarks.delete(markKey);

    const durationMs = Date.now() - startTime;
    let type: PerfEventType = 'PERF_DASHBOARD';
    let metadata = maybeMeta;

    if (typeof typeOrMeta === 'string') {
      type = typeOrMeta as PerfEventType;
    } else if (typeOrMeta && typeof typeOrMeta === 'object') {
      metadata = typeOrMeta;
    }

    const sample: PerfSample = {
      type,
      durationMs,
      timestamp: Date.now(),
      metadata,
    };
    this.samples.push(sample);

    if (this.isEnabled) {
      const metaStr = metadata ? ` | ${JSON.stringify(metadata)}` : '';
      console.log(`[PERF] ${markKey} (${type}) took ${durationMs}ms${metaStr}`);
    }

    return durationMs;
  }

  record(type: PerfEventType, durationMs: number, metadata?: Record<string, any>): void {
    const sample: PerfSample = {
      type,
      durationMs,
      timestamp: Date.now(),
      metadata,
    };
    this.samples.push(sample);

    if (this.isEnabled) {
      const metaStr = metadata ? ` | ${JSON.stringify(metadata)}` : '';
      console.log(`[PERF] ${type} recorded: ${durationMs}ms${metaStr}`);
    }
  }

  getSamples(type?: PerfEventType): PerfSample[] {
    return type ? this.samples.filter((s) => s.type === type) : [...this.samples];
  }

  getSummary(type: PerfEventType): { min: number; max: number; avg: number; count: number } {
    const subset = this.getSamples(type).map((s) => s.durationMs);
    if (subset.length === 0) {
      return { min: 0, max: 0, avg: 0, count: 0 };
    }
    const min = Math.min(...subset);
    const max = Math.max(...subset);
    const avg = Math.round(subset.reduce((a, b) => a + b, 0) / subset.length);
    return { min, max, avg, count: subset.length };
  }

  clear(): void {
    this.samples = [];
    this.activeMarks.clear();
  }
}

export const perfLogger = new PerformanceLogger();
export default perfLogger;
