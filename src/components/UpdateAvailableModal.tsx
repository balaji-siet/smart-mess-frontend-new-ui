import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { GlassModal } from './GlassModal';
import { GoldButton } from './GoldButton';
import { useTheme } from '../context/ThemeContext';
import {
  DownloadHandle,
  DownloadProgress,
  formatBytesMB,
  launchAndroidApkInstaller,
  openUpdateInBrowser,
  startApkDownload,
} from '../services/appUpdateService';

export interface UpdateAvailableModalProps {
  visible: boolean;
  latestVersion: string;
  currentVersion?: string;
  releaseNotes?: string;
  apkUrl: string;
  forceUpdate?: boolean;
  onLater?: () => void;
}

type UpdateState = 'idle' | 'downloading' | 'ready' | 'error';

export const UpdateAvailableModal: React.FC<UpdateAvailableModalProps> = ({
  visible,
  latestVersion,
  currentVersion,
  releaseNotes,
  apkUrl,
  forceUpdate = false,
  onLater,
}) => {
  const { isDark } = useTheme();
  const [state, setState] = useState<UpdateState>('idle');
  const [progress, setProgress] = useState<DownloadProgress>({
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
  });
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const downloadHandleRef = useRef<DownloadHandle | null>(null);

  useEffect(() => {
    if (!visible) {
      downloadHandleRef.current = null;
    }
  }, [visible]);

  const accentColor = isDark ? '#FF9E57' : '#D94514';
  const titleColor = isDark ? '#FFFFFF' : '#1A1918';
  const bodyColor = isDark ? '#E7E5E4' : '#5C5855';
  const trackBg = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(26, 25, 24, 0.10)';

  const handleBrowserFallback = async () => {
    try {
      await openUpdateInBrowser(apkUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to open browser download link.');
      setState('error');
    }
  };

  const handleInstall = async (uri: string) => {
    try {
      await launchAndroidApkInstaller(uri);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Could not launch Android installer. You can retry or download in browser.',
      );
      setState('error');
    }
  };

  const handleUpdateNow = async () => {
    if (state === 'downloading') return;
    if (Platform.OS !== 'android') {
      await handleBrowserFallback();
      return;
    }

    setErrorMsg(null);
    setProgress({ percent: 0, downloadedBytes: 0, totalBytes: 0 });
    setState('downloading');

    const { promise, handle } = startApkDownload(apkUrl, (p) => {
      setProgress(p);
    });
    downloadHandleRef.current = handle;

    try {
      const localUri = await promise;
      setDownloadedUri(localUri);
      setState('ready');
      await handleInstall(localUri);
    } catch (err: any) {
      const msg = err?.message || 'Download failed. Please check your connection and retry.';
      if (msg === 'Download cancelled.') {
        setState('idle');
        return;
      }
      setErrorMsg(msg);
      setState('error');
    } finally {
      downloadHandleRef.current = null;
    }
  };

  const handleCancelOrLater = async () => {
    if (forceUpdate) return;
    if (state === 'downloading' && downloadHandleRef.current) {
      await downloadHandleRef.current.cancel();
      downloadHandleRef.current = null;
    }
    setState('idle');
    setErrorMsg(null);
    onLater?.();
  };

  const progressText =
    progress.percent !== null
      ? `Downloading update… ${progress.percent}%`
      : 'Downloading update…';

  const progressSubtext =
    progress.totalBytes > 0
      ? `${formatBytesMB(progress.downloadedBytes)} of ${formatBytesMB(progress.totalBytes)}`
      : formatBytesMB(progress.downloadedBytes);

  return (
    <GlassModal
      visible={visible}
      onClose={forceUpdate || state === 'downloading' ? undefined : handleCancelOrLater}
      dismissable={!forceUpdate && state !== 'downloading'}
    >
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text style={{ fontSize: 22 }} accessibilityElementsHidden>⬇️</Text>
          <Text style={[styles.eyebrow, { color: accentColor }]} numberOfLines={1}>
            {forceUpdate ? 'REQUIRED UPDATE' : 'UPDATE AVAILABLE'}
          </Text>
        </View>

        <Text style={[styles.title, { color: titleColor }]}>
          SMART MESS v{latestVersion}
        </Text>

        {!!currentVersion && (
          <Text style={[styles.meta, { color: bodyColor }]}>
            Installed: v{currentVersion} → New: v{latestVersion}
          </Text>
        )}

        {!!releaseNotes && state === 'idle' && (
          <Text style={[styles.notes, { color: bodyColor }]}>
            {releaseNotes}
          </Text>
        )}

        {state === 'downloading' && (
          <View style={styles.progressWrap}>
            <Text style={[styles.progressLabel, { color: titleColor }]}>
              {progressText}
            </Text>
            <View style={[styles.progressTrack, { backgroundColor: trackBg }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: '#F26A21',
                    width: `${progress.percent !== null ? progress.percent : 35}%`,
                  },
                ]}
              />
            </View>
            <Text style={[styles.progressSub, { color: bodyColor }]}>
              {progressSubtext}
            </Text>
          </View>
        )}

        {state === 'ready' && (
          <View style={styles.infoWrap}>
            <Text style={[styles.readyTitle, { color: titleColor }]}>
              Launching installer…
            </Text>
            <Text style={[styles.helperText, { color: bodyColor }]}>
              If Android asks for permission, tap Settings → Allow from this source → Back, then tap Update. Your login and data stay safe.
            </Text>
          </View>
        )}

        {state === 'error' && !!errorMsg && (
          <Text style={[styles.errorText, { color: isDark ? '#FF9E57' : '#D94514' }]}>
            {errorMsg}
          </Text>
        )}

        <View style={styles.actions}>
          {state === 'idle' && (
            <>
              <GoldButton
                title="Update Now"
                variant="primary"
                onPress={handleUpdateNow}
                accessibilityLabel={`Update SMART MESS to version ${latestVersion}`}
                style={styles.button}
              />
              {!forceUpdate && (
                <GoldButton
                  title="Later"
                  variant="secondary"
                  onPress={handleCancelOrLater}
                  accessibilityLabel="Dismiss update prompt"
                  style={styles.button}
                />
              )}
              <TouchableOpacity
                onPress={handleBrowserFallback}
                style={styles.fallbackBtn}
                accessibilityRole="link"
                accessibilityLabel="Having trouble? Download in browser"
              >
                <Text style={[styles.fallbackText, { color: accentColor }]}>
                  Having trouble? Download in browser
                </Text>
              </TouchableOpacity>
            </>
          )}

          {state === 'downloading' && !forceUpdate && (
            <GoldButton
              title="Cancel Download"
              variant="secondary"
              onPress={handleCancelOrLater}
              accessibilityLabel="Cancel update download"
              style={styles.button}
            />
          )}

          {state === 'ready' && downloadedUri && (
            <>
              <GoldButton
                title="Tap to Install Again"
                variant="primary"
                onPress={() => handleInstall(downloadedUri)}
                accessibilityLabel="Launch Android installer again"
                style={styles.button}
              />
              <TouchableOpacity
                onPress={handleBrowserFallback}
                style={styles.fallbackBtn}
                accessibilityRole="link"
              >
                <Text style={[styles.fallbackText, { color: accentColor }]}>
                  Having trouble? Download in browser
                </Text>
              </TouchableOpacity>
            </>
          )}

          {state === 'error' && (
            <>
              <GoldButton
                title="Retry Download"
                variant="primary"
                onPress={handleUpdateNow}
                accessibilityLabel="Retry APK download"
                style={styles.button}
              />
              <TouchableOpacity
                onPress={handleBrowserFallback}
                style={styles.fallbackBtn}
                accessibilityRole="link"
              >
                <Text style={[styles.fallbackText, { color: accentColor }]}>
                  Download in browser
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </GlassModal>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'transparent',
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
  },
  progressWrap: {
    gap: 8,
    marginTop: 4,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 10,
    borderRadius: 6,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  progressSub: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  infoWrap: {
    gap: 6,
    marginTop: 4,
  },
  readyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  actions: {
    marginTop: 8,
    gap: 10,
    backgroundColor: 'transparent',
  },
  button: {
    minHeight: 48,
  },
  fallbackBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

export default UpdateAvailableModal;
