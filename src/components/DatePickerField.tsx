import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Platform,
  StyleProp,
  ViewStyle,
  Modal
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import {
  formatDisplayDate,
  parseDateToCanonical,
  dateStringToDate,
  getTodayDateString
} from '../utils/dateUtils';

interface DatePickerFieldProps {
  label?: string;
  value: string | Date;
  onChange: (canonicalDate: string, date: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  disabled?: boolean;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
  error?: string;
  testID?: string;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  disabled = false,
  placeholder = 'Select Date',
  style,
  error,
  testID
}) => {
  const [showPicker, setShowPicker] = useState<boolean>(false);

  const currentDateObj = dateStringToDate(value);
  const displayString = value ? formatDisplayDate(value) : '';

  const handleNativeChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    // For Android, dialog closes automatically after selection or dismissal
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }

    if (event.type === 'set' && selectedDate) {
      const canonical = parseDateToCanonical(selectedDate);
      onChange(canonical, selectedDate);
    }
    // If dismissed, previous value remains unchanged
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
        activeOpacity={0.7}
        onPress={handlePress}
        disabled={disabled}
        style={[
          styles.fieldContainer,
          disabled && styles.disabledContainer,
          error ? styles.errorBorder : null
        ]}
      >
        <Text style={styles.icon}>📅</Text>
        <Text style={[styles.valueText, !displayString && styles.placeholderText]}>
          {displayString || placeholder}
        </Text>
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {showPicker && Platform.OS !== 'web' && (
        <DateTimePicker
          value={currentDateObj}
          mode="date"
          display={Platform.OS === 'android' ? 'calendar' : 'spinner'}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleNativeChange}
          themeVariant="dark"
        />
      )}

      {/* Web fallback modal / date picker */}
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
              <Text style={styles.webModalTitle}>Select Date (YYYY-MM-DD)</Text>
              <input
                type="date"
                defaultValue={parseDateToCanonical(value) || getTodayDateString()}
                style={{
                  padding: 10,
                  fontSize: 16,
                  borderRadius: 8,
                  border: '1px solid #334155',
                  backgroundColor: '#0f172a',
                  color: '#f8fafc',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
                onChange={(e) => {
                  if (e.target.value) {
                    const canonical = e.target.value;
                    const d = dateStringToDate(canonical);
                    onChange(canonical, d);
                    setShowPicker(false);
                  }
                }}
              />
              <TouchableOpacity
                style={styles.webCloseBtn}
                onPress={() => setShowPicker(false)}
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
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  disabledContainer: {
    opacity: 0.5,
    backgroundColor: '#1e293b',
  },
  errorBorder: {
    borderColor: '#ef4444',
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  valueText: {
    fontSize: 14,
    color: '#f8fafc',
    fontWeight: '600',
  },
  placeholderText: {
    color: '#64748b',
    fontWeight: '400',
  },
  errorText: {
    fontSize: 11,
    color: '#ef4444',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  webModalContent: {
    backgroundColor: '#1e2329',
    borderRadius: 12,
    padding: 20,
    width: 280,
    borderWidth: 1,
    borderColor: '#334155',
  },
  webModalTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#edf96b',
    marginBottom: 12,
    textAlign: 'center',
  },
  webCloseBtn: {
    marginTop: 14,
    backgroundColor: '#38bdf8',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  webCloseBtnText: {
    color: '#0f172a',
    fontWeight: '700',
    fontSize: 13,
  },
});

export default DatePickerField;
