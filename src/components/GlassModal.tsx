import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableWithoutFeedback,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { MotiView } from 'moti';
import { useReducedMotion } from 'react-native-reanimated';
import { GlassCard } from './GlassCard';
import { safeHaptics } from '../utils/haptics';
import { useTheme } from '../context/ThemeContext';

interface GlassModalProps {
  visible: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  dismissable?: boolean;
}

export const GlassModal: React.FC<GlassModalProps> = ({
  visible,
  onClose,
  children,
  contentStyle,
  dismissable = true,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        {/* 1. Fast Translucent Frosted Glass Backdrop (zero BlurView for 60fps Android) */}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isDark
                ? 'rgba(12, 10, 9, 0.62)'
                : 'rgba(28, 25, 23, 0.28)',
            },
          ]}
          pointerEvents="none"
        />
        {/* 2. Warm Stone Dim Overlay */}
        <View style={styles.dimLayer} />

        <TouchableWithoutFeedback
          onPress={() => {
            if (dismissable && onClose) {
              safeHaptics.impactLight();
              onClose();
            }
          }}
        >
          <View style={styles.dismissOverlay} />
        </TouchableWithoutFeedback>

        {/* 3. Modal Card Container */}
        <MotiView
          from={
            reducedMotion
              ? { opacity: 1, scale: 1, translateY: 0 }
              : { opacity: 0, scale: 0.94, translateY: 10 }
          }
          animate={{ opacity: 1, scale: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: reducedMotion ? 0 : 240 }}
          style={[styles.modalCard, contentStyle]}
        >
          <GlassCard strong={true} style={styles.innerCard}>
            {children}
          </GlassCard>
        </MotiView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    position: 'relative',
  },
  dimLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 5, 5, 0.62)',
  },
  dismissOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    zIndex: 10,
    elevation: 0,
  },
  innerCard: {
    width: '100%',
  },
});

export default GlassModal;
