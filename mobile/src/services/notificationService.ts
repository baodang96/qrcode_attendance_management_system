import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Set default notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
    priority: Notifications.AndroidNotificationPriority.HIGH,
  }),
});

export const notificationService = {
  /**
   * Request push notification permissions and get device push token
   */
  async registerForPushNotificationsAsync(): Promise<string | null> {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        return null;
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('iuh-attendance-channel', {
          name: 'IUH Thông Báo Điểm Danh',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#0055c9',
        });
      }

      // Try get push token (may fail on emulator without Google Play Services or projectId, handle gracefully)
      try {
        const tokenData = await Notifications.getExpoPushTokenAsync();
        return tokenData.data;
      } catch {
        return 'mock-device-push-token';
      }
    } catch (e) {
      console.warn('Notifications permission or token error:', e);
      return null;
    }
  },

  /**
   * Send a local instant notification
   */
  async sendLocalNotification(title: string, body: string, data: Record<string, any> = {}): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: true,
        },
        trigger: null, // immediate
      });
    } catch (e) {
      console.warn('Could not trigger local notification', e);
    }
  },

  /**
   * Schedule a reminder notification
   */
  async scheduleSessionReminder(title: string, body: string, secondsFromNow: number): Promise<string | null> {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: secondsFromNow,
        },
      });
      return id;
    } catch {
      return null;
    }
  },
};
