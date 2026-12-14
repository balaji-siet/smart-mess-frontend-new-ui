import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Platform,
  StyleProp,
  ViewStyle,
  Modal,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import {
  formatDisplayTime,
  parseTimeToCanonical,
  timeStringToDate,
} from '../utils/dateUtils';

interface TimePickerFieldProps {
  label?: string;
  value: string | Date;
  onChange: (canonicalTime: string, displayTime: string, date: Date) => void;
  disabled?: boolean;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
  error?: string;
  testID?: string;
}

export const TimePickerField: React.FC<TimePickerFieldProps> = ({
  label,
  value,
  onChange,
  disabled = false,
  placeholder = 'Select Time',
  style,
  error,
  testID,
}) => {
  const [showPicker, setShowPicker] = useState<boolean>(false);

  const currentTimeObj = timeStringToDate(value);
  const displayString = value ? formatDisplayTime(value) : '';

  const handleNativeChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }

    if (event.type === 'set' && selectedDate) {
      const canonical = parseTimeToCanonical(selectedDate);
      const display = formatDisplayTime(selectedDate);
      onChange(canonical, display, selectedDate);
    }
  };

  const handlePress = () => {
    if (!disabled) {
      setShowPicker(true);
    }
  };

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <TouchableOpacity
        testID={testID}
        activeOpacity={0.75}
        onPress={handlePress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${displayString || placeholder}` : displayString || placeholder}
        style={[
          styles.fieldContainer,
          disabled && styles.disabledContainer,
          error ? styles.errorBorder : null,
        ]}
      >
        <Text style={styles.icon}>🕐</Text>
        <Text style={[styles.valueText, !displayString && styles.placeholderText]}>
          {displayString || placeholder}
        </Text>
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {showPicker && Platform.OS !== 'web' && (
        <DateTimePicker
          value={currentTimeObj}
          mode="time"
          display={Platform.OS === 'android' ? 'clock' : 'spinner'}
          is24Hour={false}
          onChange={handleNativeChange}
          themeVariant="light"
        />
      )}

      {/* Web fallback modal / time picker */}
      {showPicker && Platform.OS === 'web' && (
        <Modal
          transparent={true}
          animationType="fade"
          visible={showPicker}
          onRequestClose={() => setShowPicker(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowPicker(false)}
          >
            <View style={styles.webModalContent}>
              <Text style={styles.webModalTitle}>Select Time (12-Hour AM/PM)</Text>
              <input
                type="time"
                defaultValue={parseTimeToCanonical(value) || '07:00'}
                style={{
                  padding: 12,
                  fontSize: 16,
                  borderRadius: 12,
                  border: '1px solid rgba(26, 25, 24, 0.14)',
                  backgroundColor: '#F7F4F0',
                  color: '#1A1918',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box',
                }}
                onChange={(e) => {
                  if (e.target.value) {
                    const canonical = e.target.value;
                    const display = formatDisplayTime(canonical);
                    const d = timeStringToDate(canonical);
                    onChange(canonical, display, d);
                    setShowPicker(false);
                  }
                }}
              />
              <TouchableOpacity
                style={styles.webCloseBtn}
                onPress={() => setShowPicker(false)}
                accessibilityRole="button"
                accessibilityLabel="Done"
              >
                <Text style={styles.webCloseBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  label: {
    fontFamily: 'sans-serif',
    fontSize: 12,
    fontWeight: '700',
    color: '#6A6663',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  fieldContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(26, 25, 24, 0.08)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
  },
  disabledContainer: {
    opacity: 0.5,
    backgroundColor: 'rgba(239, 236, 232, 0.75)',
  },
  errorBorder: {
    borderColor: '#D13B1C',
  },
  icon: {
    fontFamily: 'sans-serif',
    fontSize: 16,
    marginRight: 8,
  },
  valueText: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    color: '#1A1918',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  placeholderText: {
    fontFamily: 'sans-serif',
    color: '#6A6663',
    fontWeight: '400',
  },
  errorText: {
    fontFamily: 'sans-serif',
    fontSize: 11,
    color: '#D13B1C',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 25, 24, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  webModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    width: 280,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
  },
  webModalTitle: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1918',
    marginBottom: 12,
    textAlign: 'center',
  },
  webCloseBtn: {
    marginTop: 14,
    backgroundColor: '#242426',
    paddingVertical: 12,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webCloseBtnText: {
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});

export default TimePickerField;
