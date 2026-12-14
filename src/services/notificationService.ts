import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { formatDisplayTime } from '../utils/dateUtils';

export interface MealScheduleWindow {
  open_time: string;
  close_time: string;
  enabled?: boolean;
}

export interface DaySchedule {
  date: string; // YYYY-MM-DD
  breakfast?: MealScheduleWindow;
  lunch?: MealScheduleWindow;
  snacks?: MealScheduleWindow;
  dinner?: MealScheduleWindow;
}

export interface MealReservationsState {
  breakfast: boolean;
  lunch: boolean;
  snacks?: boolean;
  dinner: boolean;
}

export interface NotificationPreferences {
  mealRemindersEnabled: boolean;
  demandNotificationsEnabled: boolean;
}

const PREFS_STORAGE_KEY = 'SMART_MESS_NOTIF_PREFS';
const CHANNEL_MEAL_REMINDERS = 'meal-reminders';
const CHANNEL_SUPERVISOR_DEMAND = 'supervisor-demand';
const CHANNEL_COMPLAINT_UPDATES = 'complaint-updates';

// Default notification preferences
const DEFAULT_PREFERENCES: NotificationPreferences = {
  mealRemindersEnabled: true,
  demandNotificationsEnabled: true
};

class NotificationService {
  private initialized = false;
  private currentPushToken: string | null = null;

  // 1. Initialize Android Channels and foreground handler
  async initNotificationChannelsAsync(): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      // Set foreground notification presentation
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });

      if (Platform.OS === 'android') {
        // Channel 1: Student Meal Reservation Reminders
        await Notifications.setNotificationChannelAsync(CHANNEL_MEAL_REMINDERS, {
          name: 'Meal Reservation Reminders',
          description: 'Timely reminders to reserve Breakfast, Lunch, and Dinner before cutoff.',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#38bdf8',
          sound: 'default',
          enableVibrate: true,
          showBadge: true
        });

        // Channel 2: Supervisor Demand Updates
        await Notifications.setNotificationChannelAsync(CHANNEL_SUPERVISOR_DEMAND, {
          name: 'Meal Demand Updates',
          description: 'Live and cutoff reservation counts dispatched to supervisors.',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 300, 200, 300],
          lightColor: '#f59e0b',
          sound: 'default',
          enableVibrate: true,
          showBadge: true
        });

        // Channel 3: Complaint & Grievance Updates
        await Notifications.setNotificationChannelAsync(CHANNEL_COMPLAINT_UPDATES, {
          name: 'Complaint & Grievance Updates',
          description: 'Status updates and resolution remarks for submitted complaints.',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 200, 100, 200],
          lightColor: '#10b981',
          sound: 'default',
          enableVibrate: true,
          showBadge: true
        });
      }

      this.initialized = true;
    } catch (err) {
      console.warn('[NotificationService] Channel initialization error:', err);
    }
  }

  // 2. Permission Handling (Non-blocking, never nag, never block login)
  async requestPermissionsAsync(): Promise<boolean> {
    if (Platform.OS === 'web') return false;

    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      return finalStatus === 'granted';
    } catch (err) {
      console.warn('[NotificationService] Permission check error:', err);
      return false;
    }
  }

  async getPermissionStatusAsync(): Promise<'granted' | 'denied' | 'undetermined'> {
    if (Platform.OS === 'web') return 'denied';
    try {
      const { status } = await Notifications.getPermissionsAsync();
      return status as 'granted' | 'denied' | 'undetermined';
    } catch {
      return 'denied';
    }
  }

  // 3. User Notification Preferences
  async getPreferences(): Promise<NotificationPreferences> {
    try {
      const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFERENCES };
      return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  }

  async setPreferences(prefs: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    const current = await this.getPreferences();
    const updated = { ...current, ...prefs };
    await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  }

  // 4. Deterministic ID builder
  getNotificationId(date: string, meal: string): string {
    return `student-meal-${date}-${meal.toLowerCase()}`;
  }

  // 5. Parse cutoff date/time safely in local timezone
  getCutoffDate(dateStr: string, closeTimeStr: string): Date | null {
    if (!dateStr || !closeTimeStr) return null;
    const [y, mon, d] = dateStr.split('-').map(Number);
    const [h, m] = closeTimeStr.split(':').map(Number);
    if (isNaN(y) || isNaN(mon) || isNaN(d) || isNaN(h) || isNaN(m)) return null;
    return new Date(y, mon - 1, d, h, m, 0, 0);
  }

  // 6. Schedule Student Meal Reminders for a Given Date & Schedule
  async scheduleStudentMealReminders(
    schedule: DaySchedule,
    reservations: MealReservationsState,
    leadTimeMinutes = 30
  ): Promise<{ scheduled: string[]; cancelled: string[]; skipped: string[] }> {
    if (Platform.OS === 'web') return { scheduled: [], cancelled: [], skipped: [] };

    const prefs = await this.getPreferences();
    const results = {
      scheduled: [] as string[],
      cancelled: [] as string[],
      skipped: [] as string[]
    };

    const date = schedule.date;
    const meals: Array<'breakfast' | 'lunch' | 'snacks' | 'dinner'> = ['breakfast', 'lunch', 'snacks', 'dinner'];
    const now = new Date();

    for (const meal of meals) {
      const notificationId = this.getNotificationId(date, meal);
      const isReserved = reservations[meal] === true;

      // CRITICAL RULE: If meal is already reserved, CANCEL any reminder for this meal!
      if (isReserved || !prefs.mealRemindersEnabled) {
        await this.cancelScheduledNotification(notificationId);
        results.cancelled.push(notificationId);
        continue;
      }

      const mealCfg = schedule[meal];
      if (!mealCfg || mealCfg.enabled === false || !mealCfg.close_time) {
        await this.cancelScheduledNotification(notificationId);
        results.skipped.push(notificationId);
        continue;
      }

      const cutoffDate = this.getCutoffDate(date, mealCfg.close_time);
      if (!cutoffDate) {
        results.skipped.push(notificationId);
        continue;
      }

      // Calculate reminder trigger: cutoff MINUS lead time
      const reminderTime = new Date(cutoffDate.getTime() - leadTimeMinutes * 60 * 1000);

      // NEVER SCHEDULE PAST MEALS OR PAST CUTOFFS!
      if (reminderTime.getTime() <= now.getTime() || cutoffDate.getTime() <= now.getTime()) {
        await this.cancelScheduledNotification(notificationId);
        results.skipped.push(notificationId);
        continue;
      }

      // Cancel any pre-existing reminder for this ID before scheduling fresh one
      await this.cancelScheduledNotification(notificationId);

      const mealDisplay = meal.charAt(0).toUpperCase() + meal.slice(1);
      const formattedCutoff = formatDisplayTime(mealCfg.close_time);
      const mealEmoji = meal === 'breakfast' ? '🍳' : meal === 'lunch' ? '🍛' : meal === 'snacks' ? '🥪' : '🍽';

      try {
        await Notifications.scheduleNotificationAsync({
          identifier: notificationId,
          content: {
            title: `${mealEmoji} ${mealDisplay} Reservation Reminder`,
            body: `${mealDisplay} reservation closes at ${formattedCutoff}. Reserve now to prevent food waste.`,
            sound: 'default',
            data: {
              type: 'MEAL_REMINDER',
              meal,
              date,
              cutoff: mealCfg.close_time
            }
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminderTime,
            channelId: CHANNEL_MEAL_REMINDERS
          }
        });
        results.scheduled.push(notificationId);
      } catch (err) {
        console.warn(`[NotificationService] Failed to schedule reminder ${notificationId}:`, err);
        results.skipped.push(notificationId);
      }
    }

    return results;
  }

  // 7. Cancel a single scheduled notification
  async cancelScheduledNotification(identifier: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    } catch {
      // Ignore if doesn't exist
    }
  }

  // 8. Handle Student Meal Reservation Action (Instant Cancellation)
  async onMealReserved(date: string, meal: string): Promise<void> {
    const id = this.getNotificationId(date, meal);
    await this.cancelScheduledNotification(id);
    console.log(`[NotificationService] Cancelled reminder for confirmed reservation: ${id}`);
  }

  // 9. Handle Student Cancellation Action (Re-schedule if cutoff in future)
  async onMealReservationCancelled(
    date: string,
    meal: 'breakfast' | 'lunch' | 'snacks' | 'dinner',
    schedule: DaySchedule,
    leadTimeMinutes = 30
  ): Promise<boolean> {
    const mealCfg = schedule[meal];
    if (!mealCfg || !mealCfg.close_time || mealCfg.enabled === false) return false;

    const cutoffDate = this.getCutoffDate(date, mealCfg.close_time);
    if (!cutoffDate) return false;

    const now = new Date();
    // If cutoff has already passed, DO NOT re-schedule!
    if (cutoffDate.getTime() <= now.getTime()) {
      return false;
    }

    const reminderTime = new Date(cutoffDate.getTime() - leadTimeMinutes * 60 * 1000);
    if (reminderTime.getTime() <= now.getTime()) {
      return false;
    }

    const id = this.getNotificationId(date, meal);
    const mealDisplay = meal.charAt(0).toUpperCase() + meal.slice(1);
    const formattedCutoff = formatDisplayTime(mealCfg.close_time);
    const mealEmoji = meal === 'breakfast' ? '🍳' : meal === 'lunch' ? '🍛' : meal === 'snacks' ? '🥪' : '🍽';

    try {
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: `${mealEmoji} ${mealDisplay} Reservation Reminder`,
          body: `${mealDisplay} reservation closes at ${formattedCutoff}. Reserve now to prevent food waste.`,
          sound: 'default',
          data: {
            type: 'MEAL_REMINDER',
            meal,
            date,
            cutoff: mealCfg.close_time
          }
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderTime,
          channelId: CHANNEL_MEAL_REMINDERS
        }
      });
      console.log(`[NotificationService] Re-scheduled reminder after reservation cancellation: ${id}`);
      return true;
    } catch (err) {
      console.warn(`[NotificationService] Failed to re-schedule reminder:`, err);
      return false;
    }
  }

  // 10. Student Logout Cleanup (Prevent cross-account leakage)
  async cancelAllStudentReminders(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('[NotificationService] Cancelled all scheduled student reminders on logout.');
    } catch (err) {
      console.warn('[NotificationService] Error cancelling reminders on logout:', err);
    }
  }

  // 11. Push Token Registration (Universal for Students and Supervisors)
  async registerPushTokenAsync(
    apiUrl: string,
    authToken: string,
    deviceId = ''
  ): Promise<boolean> {
    if (Platform.OS === 'web') return false;

    try {
      const granted = await this.requestPermissionsAsync();
      if (!granted) return false;

      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: 'e49150ca-379d-463e-bfc3-7b44cf21cf09'
      }).catch(err => {
        console.warn('[NotificationService] Error getting Expo push token:', err.message || err);
        return null;
      });

      if (!tokenData || !tokenData.data) return false;
      this.currentPushToken = tokenData.data;

      // Register with backend
      await axios.post(
        `${apiUrl}/notifications/register-push-token`,
        {
          pushToken: tokenData.data,
          platform: Platform.OS,
          deviceId
        },
        {
          headers: {
            Authorization: `Bearer ${authToken}`
          },
          timeout: 8000
        }
      );

      console.log('[NotificationService] Successfully registered push token with backend.');
      return true;
    } catch (err: any) {
      console.warn('[NotificationService] Failed to register push token with backend:', err?.message || err);
      return false;
    }
  }

  // 11b. Supervisor Push Token Registration (Backwards-compatible alias)
  async registerSupervisorPushTokenAsync(
    apiUrl: string,
    authToken: string,
    role: string,
    deviceId = ''
  ): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    if (role !== 'supervisor' && role !== 'admin') return false;

    try {
      const granted = await this.requestPermissionsAsync();
      if (!granted) return false;

      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: 'e49150ca-379d-463e-bfc3-7b44cf21cf09'
      }).catch(err => {
        console.warn('[NotificationService] Error getting Expo push token:', err.message || err);
        return null;
      });

      if (!tokenData || !tokenData.data) return false;
      this.currentPushToken = tokenData.data;

      // Register with backend
      await axios.post(
        `${apiUrl}/notifications/register-push-token`,
        {
          pushToken: tokenData.data,
          platform: Platform.OS,
          deviceId
        },
        {
          headers: {
            Authorization: `Bearer ${authToken}`
          },
          timeout: 8000
        }
      );

      console.log('[NotificationService] Successfully registered supervisor push token.');
      return true;
    } catch (err: any) {
      console.warn('[NotificationService] Failed to register push token with backend:', err?.message || err);
      return false;
    }
  }

  // 12. Supervisor Logout Unregister
  async unregisterSupervisorPushTokenAsync(apiUrl: string, authToken: string): Promise<void> {
    if (!this.currentPushToken) return;

    try {
      await axios.post(
        `${apiUrl}/notifications/unregister-push-token`,
        { pushToken: this.currentPushToken },
        {
          headers: { Authorization: `Bearer ${authToken}` },
          timeout: 5000
        }
      );
      this.currentPushToken = null;
    } catch {
      // Ignore network failures on logout
    }
  }

  // 13. Fast Development Test Trigger (QA verification in seconds)
  async scheduleDevTestReminder(secondsFromNow = 5): Promise<string | null> {
    if (Platform.OS === 'web') return null;

    try {
      const granted = await this.requestPermissionsAsync();
      if (!granted) return null;

      const triggerDate = new Date(Date.now() + secondsFromNow * 1000);
      const testId = `dev-test-${Date.now()}`;

      await Notifications.scheduleNotificationAsync({
        identifier: testId,
        content: {
          title: '🍽 SMART MESS Test Reminder',
          body: `This is a test meal reminder arriving in ${secondsFromNow}s. Tap to verify navigation.`,
          sound: 'default',
          data: {
            type: 'MEAL_REMINDER',
            meal: 'lunch',
            date: new Date().toISOString().split('T')[0],
            isTest: true
          }
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: CHANNEL_MEAL_REMINDERS
        }
      });

      return testId;
    } catch (err) {
      console.warn('[NotificationService] Failed to schedule test reminder:', err);
      return null;
    }
  }
}

export const notificationService = new NotificationService();
