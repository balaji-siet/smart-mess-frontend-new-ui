import { Platform, Linking } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

export const UPDATE_APK_FILENAME = 'smartmess-update.apk';
export const FLAG_GRANT_READ_URI_PERMISSION = 1;
export const FLAG_ACTIVITY_NEW_TASK = 268435456;
export const ANDROID_INSTALL_FLAGS = FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK;

export interface DownloadProgress {
  percent: number | null; // 0..100 when totalBytes > 0, otherwise null
  downloadedBytes: number;
  totalBytes: number; // 0 when unknown / missing Content-Length
}

export interface DownloadHandle {
  cancel: () => Promise<void>;
}

/**
 * Strictly allows HTTPS URLs only for APK downloads (blocks http://, file://, malformed URLs).
 */
export function isValidHttpsApkUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Safe progress calculator — never returns NaN, Infinity, or negative numbers.
 */
export function calculateDownloadProgress(
  bytesWritten: number,
  bytesExpected: number,
): DownloadProgress {
  const downloaded = Number.isFinite(bytesWritten) && bytesWritten > 0 ? bytesWritten : 0;
  const total = Number.isFinite(bytesExpected) && bytesExpected > 0 ? bytesExpected : 0;
  if (total === 0) {
    return { percent: null, downloadedBytes: downloaded, totalBytes: 0 };
  }
  const rawPct = Math.round((downloaded / total) * 100);
  const clamped = Math.max(0, Math.min(100, rawPct));
  return { percent: clamped, downloadedBytes: downloaded, totalBytes: total };
}

/**
 * Formats bytes into human-readable megabytes with one decimal place.
 */
export function formatBytesMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Returns true if candidate version is strictly newer than current version (semver x.y.z).
 */
export function isVersionNewer(candidate: string, current: string): boolean {
  const parse = (v: string) =>
    String(v || '')
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(candidate);
  const b = parse(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av !== bv) return av > bv;
  }
  return false;
}

export function getUpdateApkLocalUri(): string {
  const dir = FileSystem.cacheDirectory || '';
  return `${dir}${UPDATE_APK_FILENAME}`;
}

/**
 * Removes any stale cached APK non-blockingly.
 */
export async function cleanupCachedUpdateApk(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const localUri = getUpdateApkLocalUri();
    if (!localUri) return;
    await FileSystem.deleteAsync(localUri, { idempotent: true });
  } catch {
    // Non-blocking cleanup failure is safe to ignore
  }
}

/**
 * Downloads the APK into cacheDirectory with live progress updates.
 */
export function startApkDownload(
  apkUrl: string,
  onProgress: (progress: DownloadProgress) => void,
): { promise: Promise<string>; handle: DownloadHandle } {
  let resumable: FileSystem.DownloadResumable | null = null;
  let cancelled = false;

  const handle: DownloadHandle = {
    cancel: async () => {
      cancelled = true;
      try {
        if (resumable) {
          await resumable.pauseAsync();
        }
      } catch {
        // Ignore pause errors on cancellation
      }
      await cleanupCachedUpdateApk();
    },
  };

  const promise = (async () => {
    if (!isValidHttpsApkUrl(apkUrl)) {
      throw new Error('Invalid update URL. Only secure HTTPS links are allowed.');
    }
    if (Platform.OS !== 'android') {
      throw new Error('In-app APK installation is only supported on Android.');
    }
    if (!FileSystem.cacheDirectory) {
      throw new Error('Device cache storage is unavailable.');
    }

    await cleanupCachedUpdateApk();
    const targetUri = getUpdateApkLocalUri();

    resumable = FileSystem.createDownloadResumable(
      apkUrl.trim(),
      targetUri,
      {},
      (data) => {
        if (cancelled) return;
        onProgress(
          calculateDownloadProgress(
            data.totalBytesWritten,
            data.totalBytesExpectedToWrite,
          ),
        );
      },
    );

    const result = await resumable.downloadAsync();
    if (cancelled) {
      await cleanupCachedUpdateApk();
      throw new Error('Download cancelled.');
    }
    if (!result || result.status !== 200 || !result.uri) {
      const code = result?.status ? `HTTP ${result.status}` : 'network error';
      throw new Error(`Update download failed (${code}). Please retry.`);
    }
    return result.uri;
  })();

  return { promise, handle };
}

/**
 * Launches the Android package installer for a downloaded APK using a content:// URI.
 */
export async function launchAndroidApkInstaller(localUri: string): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new Error('Installer is only available on Android.');
  }
  const contentUri = await FileSystem.getContentUriAsync(localUri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: ANDROID_INSTALL_FLAGS,
    type: 'application/vnd.android.package-archive',
  });
}

/**
 * Browser fallback when the user prefers manual download or installer fails.
 */
export async function openUpdateInBrowser(apkUrl: string): Promise<void> {
  if (!isValidHttpsApkUrl(apkUrl)) {
    throw new Error('Invalid update URL. Only secure HTTPS links are allowed.');
  }
  await Linking.openURL(apkUrl.trim());
}
