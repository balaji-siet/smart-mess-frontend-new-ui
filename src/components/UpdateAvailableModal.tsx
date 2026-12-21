import React from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import { GlassModal } from './GlassModal';
import { GoldButton } from './GoldButton';
import { useTheme } from '../context/ThemeContext';

export interface UpdateAvailableModalProps {
  visible: boolean;
  latestVersion: string;
  releaseNotes?: string;
  apkUrl: string;
  forceUpdate?: boolean;
  onLater?: () => void;
}

export const UpdateAvailableModal: React.FC<UpdateAvailableModalProps> = ({
  visible,
  latestVersion,
  releaseNotes,
  apkUrl,
  forceUpdate = false,
  onLater,
}) => {
  const { isDark } = useTheme();

  const handleDownload = async () => {
    if (!apkUrl) return;
    try {
      await Linking.openURL(apkUrl);
    } catch {
      // Fail silently if URL cannot be opened
    }
  };

  const accentColor = isDark ? '#FF9E57' : '#D94514';
  const titleColor = isDark ? '#FFFFFF' : '#1A1918';
  const bodyColor = isDark ? '#E7E5E4' : '#5C5855';

  return (
    <GlassModal
      visible={visible}
      onClose={forceUpdate ? undefined : onLater}
      dismissable={!forceUpdate}
    >
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text style={{ fontSize: 22 }} accessibilityElementsHidden>⬇️</Text>
          <Text
            style={[styles.eyebrow, { color: accentColor }]}
            numberOfLines={1}
          >
            {forceUpdate ? 'REQUIRED UPDATE' : 'UPDATE AVAILABLE'}
          </Text>
        </View>

        <Text style={[styles.title, { color: titleColor }]}>
          SMART MESS v{latestVersion}
        </Text>

        {!!releaseNotes && (
          <Text style={[styles.notes, { color: bodyColor }]}>
            {releaseNotes}
          </Text>
        )}

        <View style={styles.actions}>
          <GoldButton
            title="Download Update"
            variant="primary"
            onPress={handleDownload}
            accessibilityLabel={`Download SMART MESS version ${latestVersion}`}
            style={styles.button}
          />
          {!forceUpdate && (
            <GoldButton
              title="Later"
              variant="secondary"
              onPress={onLater}
              accessibilityLabel="Dismiss update prompt"
              style={styles.button}
            />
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
  notes: {
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    marginTop: 8,
    gap: 10,
    backgroundColor: 'transparent',
  },
  button: {
    minHeight: 48,
  },
});

export default UpdateAvailableModal;
