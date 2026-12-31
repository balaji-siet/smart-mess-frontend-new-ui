import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { GlassModal } from './GlassModal';
import { GoldButton } from './GoldButton';
import { useTheme } from '../context/ThemeContext';
import { safeHaptics } from '../utils/haptics';

interface AccountSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  /** Student meal reminder toggle state (optional) */
  notificationsEnabled?: boolean;
  onToggleNotifications?: (value: boolean) => void;
  /** Supervisor notifications modal trigger (optional) */
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  /** Common actions */
  onOpenChangePassword: () => void;
  onOpenServerConfig?: () => void;
  onSignOut: () => void;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  visible,
  onClose,
  notificationsEnabled,
  onToggleNotifications,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  onOpenChangePassword,
  onOpenServerConfig,
  onSignOut,
}) => {
  const { isDark } = useTheme();
  const accentInk = isDark ? '#FF9E57' : '#D94514';
  const bodyInk = isDark ? '#FFFFFF' : '#1C1A18';
  const mutedInk = isDark ? '#E7E5E4' : '#6E665E';

  return (
    <GlassModal visible={visible} onClose={onClose} dismissable={true}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: isDark ? 'rgba(16, 14, 13, 0.78)' : '#FFFFFF',
          },
        ]}
      >
        <View style={styles.headerRow}>
          <Text
            style={[styles.title, { color: accentInk }]}
            numberOfLines={1}
            accessibilityRole="header"
          >
            Account Settings
          </Text>
          <TouchableOpacity
            onPress={() => {
              safeHaptics.impactLight();
              onClose();
            }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
            style={[
              styles.closeBtn,
              {
                backgroundColor: 'transparent',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.22)'
                  : 'rgba(217, 69, 20, 0.22)',
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Close Account Settings"
          >
            <Text style={[styles.closeBtnText, { color: accentInk }]}>×</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.divider,
            {
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(28, 26, 24, 0.12)',
            },
          ]}
        />

        {/* 1. Meal Reminders */}
        <View style={styles.sectionBlock}>
          {typeof notificationsEnabled === 'boolean' && onToggleNotifications ? (
            <View style={styles.toggleRow}>
              <View style={styles.toggleTextCol}>
                <Text style={[styles.itemTitle, { color: bodyInk }]}>
                  Meal Reminders
                </Text>
                <Text style={[styles.itemSub, { color: mutedInk }]}>
                  Receive daily reminders before meal cutoffs
                </Text>
              </View>
              <View style={styles.switchContainer}>
                <Switch
                  value={notificationsEnabled}
                  onValueChange={(val) => {
                    safeHaptics.impactLight();
                    onToggleNotifications(val);
                  }}
                  trackColor={{
                    false: isDark ? '#3A3532' : '#D5CFC7',
                    true: '#F26A21',
                  }}
                  thumbColor="#FFFFFF"
                  accessibilityRole="switch"
                  accessibilityLabel="Toggle Meal Reminders"
                />
              </View>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                safeHaptics.impactLight();
                onClose();
                onOpenNotifications?.();
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
              style={styles.actionRow}
              accessibilityRole="button"
              accessibilityLabel="Open Notification Preferences"
            >
              <View style={styles.toggleTextCol}>
                <Text style={[styles.itemTitle, { color: bodyInk }]}>
                  Meal &amp; Mess Notifications
                </Text>
                <Text style={[styles.itemSub, { color: mutedInk }]}>
                  {unreadNotificationsCount > 0
                    ? `${unreadNotificationsCount} unread notification${unreadNotificationsCount > 1 ? 's' : ''}`
                    : 'View alerts and reminder preferences'}
                </Text>
              </View>
              <Text style={[styles.chevron, { color: accentInk }]}>›</Text>
            </TouchableOpacity>
          )}
        </View>

        <View
          style={[
            styles.divider,
            {
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(28, 26, 24, 0.12)',
            },
          ]}
        />

        {/* 2. Server Configuration (Supervisor-only), Change Password & 3. Sign Out */}
        {onOpenServerConfig && (
          <>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                safeHaptics.impactLight();
                onClose();
                onOpenServerConfig();
              }}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Server Configuration"
            >
              <Text style={[{ fontSize: 15, fontWeight: '600' }, { color: isDark ? '#F5F5F4' : '#1A1918' }]}>
                Server Configuration
              </Text>
              <Text style={[styles.chevron, { color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)' }]}>›</Text>
            </TouchableOpacity>
            <View style={styles.divider} />
          </>
        )}
        <View style={styles.actionsColumn}>
          <GoldButton
            title="Change Password"
            onPress={() => {
              safeHaptics.impactLight();
              onClose();
              onOpenChangePassword();
            }}
            style={[styles.actionButton, { borderWidth: 1.5, borderColor: isDark ? '#F26A21' : '#E8531E', borderRadius: 24, overflow: 'visible' }]}
            accessibilityLabel="Change Password"
          />

          <TouchableOpacity
            onPress={() => {
              safeHaptics.impactMedium();
              onClose();
              onSignOut();
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
            style={[
              styles.signOutBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(16, 14, 13, 0.64)'
                  : 'rgba(255, 255, 255, 0.44)',
                borderColor: isDark
                  ? 'rgba(255, 158, 87, 0.34)'
                  : '#E8531E',
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Sign Out"
          >
            <Text style={[styles.signOutText, { color: accentInk }]}>
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </GlassModal>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 22,
    paddingVertical: 20,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
    flexShrink: 1,
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 22,
  },
  divider: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
  },
  sectionBlock: {
    width: '100%',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  toggleTextCol: {
    flex: 1,
    flexShrink: 1,
    paddingRight: 16,
  },
  switchContainer: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  itemSub: {
    fontSize: 12,
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    fontWeight: '600',
  },
  actionsColumn: {
    width: '100%',
    gap: 12,
  },
  actionButton: {
    height: 48,
    borderRadius: 24,
  },
  signOutBtn: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
