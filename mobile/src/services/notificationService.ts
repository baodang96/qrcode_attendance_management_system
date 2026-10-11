import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import Toast from 'react-native-toast-message';

// In Expo Go on Android (SDK 53+), expo-notifications throws an error when imported
// because push notifications were removed from Expo Go. Development builds are recommended for full push support.
const isAndroidExpoGo =
  Platform.OS === 'android' &&
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: any = null;

if (!isAndroidExpoGo) {
  try {
    Notifications = require('expo-notifications');
    Notifications?.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
        priority: Notifications.AndroidNotificationPriority?.HIGH,
      }),
    });
  } catch (err) {
    console.warn('expo-notifications cannot be loaded in this environment:', err);
    Notifications = null;
  }
}

export const notificationService = {
  /**
   * Request push notification permissions and get device push token
   */
  async registerForPushNotificationsAsync(): Promise<string | null> {
    if (!Notifications) {
      return 'expo-go-mock-token';
    }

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
    if (!Notifications) {
      Toast.show({
        type: 'info',
        text1: title,
        text2: body,
      });
      return;
    }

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
    } catch {
      Toast.show({
        type: 'info',
        text1: title,
        text2: body,
      });
    }
  },

  /**
   * Schedule a reminder notification
   */
  async scheduleSessionReminder(title: string, body: string, secondsFromNow: number): Promise<string | null> {
    if (!Notifications) {
      return null;
    }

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
