import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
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

type UpdateState = 'idle' | 'downloading' | 'ready' | 'error' | 'browser_started';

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

  const cardBg = isDark ? '#1C1A19' : '#FFFFFF';
  const accentColor = isDark ? '#FF9E57' : '#D94514';
  const titleColor = isDark ? '#FFFFFF' : '#1A1918';
  const bodyColor = isDark ? '#D6D3D1' : '#5C5855';
  const mutedColor = isDark ? '#A8A29E' : '#6E6A66';
  const trackBg = isDark ? 'rgba(255, 255, 255, 0.14)' : '#F2EBE5';
  const iconBadgeBg = isDark ? 'rgba(242, 106, 33, 0.18)' : '#FFE9DD';
  const outlineBorder = isDark ? 'rgba(255, 158, 87, 0.35)' : '#E8CBB8';
  const closeBorder = isDark ? 'rgba(255, 255, 255, 0.22)' : '#E5DFD9';

  const handleBrowserFallback = async () => {
    try {
      await openUpdateInBrowser(apkUrl);
      setErrorMsg(null);
      setState('browser_started');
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

  const subtitleText =
    progress.totalBytes > 0
      ? `New version available • ${formatBytesMB(progress.totalBytes)}`
      : 'New version available';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={forceUpdate || state === 'downloading' ? undefined : handleCancelOrLater}
    >
      <Pressable
        style={styles.backdrop}
        onPress={forceUpdate || state === 'downloading' ? undefined : handleCancelOrLater}
      >
        <Pressable
          style={[styles.card, { backgroundColor: cardBg }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header Row */}
          <View style={styles.headerRow}>
            <Text style={[styles.headerTitle, { color: accentColor }]} numberOfLines={1}>
              {forceUpdate ? 'Required Update' : 'Update Available'}
            </Text>
            {!forceUpdate && state !== 'downloading' && (
              <TouchableOpacity
                style={[styles.closeBtn, { borderColor: closeBorder }]}
                onPress={handleCancelOrLater}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Close update modal"
              >
                <Text style={[styles.closeIcon, { color: accentColor }]}>×</Text>
              </TouchableOpacity>
            )}
          </View>

          {state === 'browser_started' ? (
            <View style={styles.thanksWrap}>
              <Text style={[styles.thanksTitle, { color: accentColor }]}>
                THANKS FOR DOWNLOADING
              </Text>
              <Text style={[styles.thanksBody, { color: bodyColor }]}>
                Your latest SMART MESS v{latestVersion} update is downloading in your browser. Tap the downloaded APK to install directly over your current app.
              </Text>
              {!forceUpdate && (
                <TouchableOpacity
                  style={styles.primaryBtnWrap}
                  onPress={handleCancelOrLater}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Done"
                >
                  <LinearGradient
                    colors={['#D94514', '#F26A21']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>Done</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleBrowserFallback}
                style={styles.linkBtn}
                accessibilityRole="link"
              >
                <Text style={[styles.linkText, { color: isDark ? '#FF9E57' : '#C45A2C' }]}>
                  Open download link again
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* App Version Info Row */}
              <View style={styles.versionRow}>
                <View style={[styles.iconBadge, { backgroundColor: iconBadgeBg }]}>
                  <Text style={[styles.iconArrow, { color: accentColor }]}>↓</Text>
                </View>
                <View style={styles.versionTextCol}>
                  <Text style={[styles.versionTitle, { color: titleColor }]} numberOfLines={1}>
                    SMART MESS v{latestVersion}
                  </Text>
                  <Text style={[styles.versionSub, { color: mutedColor }]} numberOfLines={1}>
                    {subtitleText}
                  </Text>
                </View>
              </View>

              {state === 'idle' && (
                <>
                  {!!releaseNotes && (
                    <Text style={[styles.notes, { color: bodyColor }]}>{releaseNotes}</Text>
                  )}
                  <TouchableOpacity
                    style={styles.primaryBtnWrap}
                    onPress={handleUpdateNow}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Update SMART MESS to version ${latestVersion}`}
                  >
                    <LinearGradient
                      colors={['#D94514', '#F26A21']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>Update Now</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  {!forceUpdate && (
                    <TouchableOpacity
                      style={[
                        styles.secondaryBtn,
                        {
                          backgroundColor: cardBg,
                          borderColor: outlineBorder,
                        },
                      ]}
                      onPress={handleCancelOrLater}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Later"
                    >
                      <Text style={[styles.secondaryBtnText, { color: accentColor }]}>Later</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    onPress={handleBrowserFallback}
                    style={styles.linkBtn}
                    accessibilityRole="link"
                    accessibilityLabel="Having trouble? Download in browser"
                  >
                    <Text style={[styles.linkText, { color: isDark ? '#FF9E57' : '#C45A2C' }]}>
                      Having trouble? Download in browser
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {state === 'downloading' && (
                <View style={styles.progressSection}>
                  <View style={styles.progressTopRow}>
                    <Text style={[styles.progressLabel, { color: titleColor }]}>
                      Downloading update…
                    </Text>
                    <Text style={[styles.progressPercent, { color: accentColor }]}>
                      {progress.percent !== null ? `${progress.percent}%` : '…'}
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: trackBg }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#E8531E',
                          width: `${progress.percent !== null ? progress.percent : 35}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressSub, { color: mutedColor }]}>
                    {progress.totalBytes > 0
                      ? `${formatBytesMB(progress.downloadedBytes)} of ${formatBytesMB(progress.totalBytes)}`
                      : formatBytesMB(progress.downloadedBytes)}
                  </Text>
                  {!forceUpdate && (
                    <TouchableOpacity
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: cardBg, borderColor: outlineBorder, marginTop: 14 },
                      ]}
                      onPress={handleCancelOrLater}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel Download"
                    >
                      <Text style={[styles.secondaryBtnText, { color: accentColor }]}>
                        Cancel Download
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {state === 'ready' && downloadedUri && (
                <View style={styles.readySection}>
                  <Text style={[styles.notes, { color: bodyColor }]}>
                    If Android asks for permission, tap Settings → Allow from this source → Back, then tap Update. Your login and data stay safe.
                  </Text>
                  <TouchableOpacity
                    style={styles.primaryBtnWrap}
                    onPress={() => handleInstall(downloadedUri)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <LinearGradient
                      colors={['#D94514', '#F26A21']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>Tap to Install Again</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: cardBg, borderColor: outlineBorder },
                    ]}
                    onPress={handleBrowserFallback}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.secondaryBtnText, { color: accentColor }]}>
                      Download in browser
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {state === 'error' && (
                <View style={styles.readySection}>
                  {!!errorMsg && (
                    <Text style={[styles.errorText, { color: accentColor }]}>{errorMsg}</Text>
                  )}
                  <TouchableOpacity
                    style={styles.primaryBtnWrap}
                    onPress={handleUpdateNow}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <LinearGradient
                      colors={['#D94514', '#F26A21']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>Retry Download</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: cardBg, borderColor: outlineBorder },
                    ]}
                    onPress={handleBrowserFallback}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.secondaryBtnText, { color: accentColor }]}>
                      Download in browser
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 28,
    padding: 24,
    shadowColor: '#1A1918',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '500',
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconArrow: {
    fontSize: 22,
    fontWeight: '700',
  },
  versionTextCol: {
    flex: 1,
  },
  versionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  versionSub: {
    fontSize: 13,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'left',
  },
  primaryBtnWrap: {
    width: '100%',
    borderRadius: 26,
    overflow: 'hidden',
    marginBottom: 10,
  },
  primaryBtn: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  linkBtn: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressSection: {
    marginTop: 4,
  },
  progressTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressPercent: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressSub: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  readySection: {
    marginTop: 4,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    marginBottom: 14,
  },
  thanksWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  thanksTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.4,
  },
  thanksBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
});

export default UpdateAvailableModal;
