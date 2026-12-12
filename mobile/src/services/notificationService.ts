import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import Toast from 'react-native-toast-message';
import api from './api';
import { NotificationLogDto } from '@/types';
import { useChatStore } from '@/stores/chatStore';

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
      handleNotification: async (notification: any) => {
        const data = notification?.request?.content?.data;
        const activeConvId = useChatStore.getState().activeConversationId;
        const isViewingSameChat =
          AppState.currentState === 'active' &&
          data?.type === 'MESSAGE' &&
          data?.conversationId != null &&
          activeConvId != null &&
          Number(data.conversationId) === activeConvId;

        if (isViewingSameChat) {
          return {
            shouldShowAlert: false,
            shouldPlaySound: false,
            shouldSetBadge: false,
            shouldShowBanner: false,
            shouldShowList: false,
          };
        }

        return {
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
          shouldShowBanner: true,
          shouldShowList: true,
          priority: Notifications.AndroidNotificationPriority?.HIGH,
        };
      },
    });
  } catch (err) {
    console.warn('expo-notifications cannot be loaded in this environment:', err);
    Notifications = null;
  }
}

const REGISTERED_PUSH_TOKEN_KEY = 'iuh_registered_push_token';
let currentRegisteredToken: string | null = null;
let registerInFlight: Promise<string | null> | null = null;

export const notificationService = {
  /**
   * Request push notification permissions and get device push token
   */
  async registerForPushNotificationsAsync(): Promise<string | null> {
    if (registerInFlight) {
      return registerInFlight;
    }

    registerInFlight = (async () => {
      let token: string | null = null;

      if (!Notifications) {
        token = 'expo-go-mock-token';
      } else {
        try {
          // Android 13+: phải tạo notification channel trước khi requestPermissionsAsync để OS hiển thị prompt và áp dụng kênh đúng mức ưu tiên
          if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('iuh-attendance-channel', {
              name: 'IUH Thông Báo Điểm Danh',
              importance: Notifications.AndroidImportance.MAX,
              vibrationPattern: [0, 250, 250, 250],
              lightColor: '#0055c9',
              lockscreenVisibility: Notifications.AndroidNotificationVisibility?.PUBLIC ?? 1,
              bypassDnd: false,
              enableLights: true,
              enableVibrate: true,
              showBadge: true,
              sound: 'default',
            });

            await Notifications.setNotificationChannelAsync('iuh-messages-channel', {
              name: 'IUH Tin Nhắn Trực Tuyến',
              importance: Notifications.AndroidImportance.MAX,
              vibrationPattern: [0, 200, 150, 200],
              lightColor: '#0055c9',
              lockscreenVisibility: Notifications.AndroidNotificationVisibility?.PUBLIC ?? 1,
              bypassDnd: false,
              enableLights: true,
              enableVibrate: true,
              showBadge: true,
              sound: 'default',
            });
          }

          const { status: existingStatus } = await Notifications.getPermissionsAsync();
          let finalStatus = existingStatus;

          if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
          }

          if (finalStatus !== 'granted') {
            return null;
          }

          // 1. Trên Android, luôn ưu tiên lấy Native FCM Device Token để gửi trực tiếp qua Firebase Cloud Messaging
          try {
            const deviceToken = await Notifications.getDevicePushTokenAsync();
            if (
              deviceToken?.data &&
              typeof deviceToken.data === 'string' &&
              !deviceToken.data.startsWith('ExponentPushToken')
            ) {
              token = deviceToken.data;
              console.log('[NotificationService] Obtained native FCM token successfully');
            }
          } catch (e) {
            console.log('[NotificationService] Native FCM token not available, fallback to Expo token:', e);
          }

          // 2. Nếu không lấy được Native FCM token (ví dụ trên môi trường Expo Go), mới fallback sang Expo Push Token
          if (!token) {
            try {
              const projectId =
                Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
              const tokenData = projectId
                ? await Notifications.getExpoPushTokenAsync({ projectId })
                : await Notifications.getExpoPushTokenAsync();
              token = tokenData.data;
              console.log('[NotificationService] Obtained Expo push token:', token);
            } catch (e) {
              token = 'mock-device-push-token';
            }
          }
        } catch (e) {
          console.warn('Notifications permission or token error:', e);
          return null;
        }
      }

      // Đăng ký token lên backend Spring Boot
      if (token) {
        currentRegisteredToken = token;
        await AsyncStorage.setItem(REGISTERED_PUSH_TOKEN_KEY, token).catch(() => {});
        try {
          await api.post('/device-tokens/register', {
            fcmToken: token,
            deviceInfo: `${Platform.OS} ${Platform.Version || ''}`,
          });
          console.log('[NotificationService] Registered FCM token with backend successfully');
        } catch (err) {
          console.warn('[NotificationService] Could not register token with backend:', err);
        }
      }

      return token;
    })().finally(() => {
      registerInFlight = null;
    });

    return registerInFlight;
  },

  /**
   * Hủy đăng ký token hiện tại của thiết bị khi người dùng đăng xuất
   */
  async unregisterCurrentDeviceToken(): Promise<void> {
    try {
      const token =
        currentRegisteredToken ?? (await AsyncStorage.getItem(REGISTERED_PUSH_TOKEN_KEY));
      if (token && token !== 'expo-go-mock-token' && token !== 'mock-device-push-token') {
        await this.unregisterDeviceToken(token);
      }
    } catch (err) {
      console.warn('Failed to unregister current device token:', err);
    } finally {
      currentRegisteredToken = null;
      await AsyncStorage.removeItem(REGISTERED_PUSH_TOKEN_KEY).catch(() => {});
    }
  },

  /**
   * Hủy đăng ký device token khi logout
   */
  async unregisterDeviceToken(fcmToken: string): Promise<void> {
    try {
      await api.post('/device-tokens/unregister', { fcmToken });
    } catch (err) {
      console.warn('Failed to unregister device token:', err);
    }
  },

  /**
   * Gọi backend gửi thử thông báo đẩy FCM/Expo thật về thiết bị hiện tại để kiểm tra cấu hình
   */
  async sendServerTestPush(): Promise<{
    firebaseEnabled: boolean;
    activeTokenCount: number;
    nativeFcmCount: number;
    expoCount: number;
    mockCount: number;
    sentCount: number;
    message: string;
  }> {
    await this.registerForPushNotificationsAsync();
    const response = await api.post('/notifications/test-push');
    return response.data;
  },

  /**
   * Lấy danh sách lịch sử thông báo từ server
   */
  async getNotifications(page = 0, size = 20): Promise<NotificationLogDto[]> {
    const response = await api.get('/notifications', {
      params: { page, size },
    });
    return response.data;
  },

  /**
   * Đếm số thông báo chưa đọc
   */
  async getUnreadCount(): Promise<number> {
    const response = await api.get('/notifications/unread-count');
    return response.data?.unreadCount || 0;
  },

  /**
   * Đánh dấu 1 thông báo là đã đọc
   */
  async markAsRead(notificationId: number): Promise<void> {
    await api.put(`/notifications/${notificationId}/read`);
  },

  /**
   * Đánh dấu tất cả thông báo là đã đọc
   */
  async markAllAsRead(): Promise<void> {
    await api.put('/notifications/read-all');
  },

  /**
   * Xóa thông báo theo ID
   */
  async deleteNotification(notificationId: number): Promise<void> {
    await api.delete(`/notifications/${notificationId}`);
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
   * Schedule a notification after a given delay (useful for testing lock screen)
   */
  async scheduleDelayedNotification(seconds: number, title: string, body: string, data: Record<string, any> = {}): Promise<void> {
    if (!Notifications) {
      setTimeout(() => {
        Toast.show({
          type: 'info',
          text1: title,
          text2: body,
        });
      }, seconds * 1000);
      return;
    }

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority?.MAX,
          channelId: 'iuh-attendance-channel',
        },
        trigger: {
          seconds,
          type: Notifications.SchedulableTriggerInputTypes?.TIME_INTERVAL || 'timeInterval',
        },
      });
    } catch (e) {
      console.log('Error scheduling delayed notification:', e);
      Toast.show({
        type: 'info',
        text1: title,
        text2: body,
      });
    }
  },

  /**
   * Lắng nghe sự kiện nhận push notification khi app đang mở (foreground)
   */
  addNotificationReceivedListener(listener: (notification: any) => void) {
    if (!Notifications) return () => {};
    const subscription = Notifications.addNotificationReceivedListener(listener);
    return () => {
      subscription.remove();
    };
  },

  /**
   * Lắng nghe sự kiện người dùng bấm vào push notification (Deep link)
   */
  addNotificationResponseReceivedListener(listener: (response: any) => void) {
    if (!Notifications) return () => {};
    const subscription = Notifications.addNotificationResponseReceivedListener(listener);
    return () => {
      subscription.remove();
    };
  },
};

export default notificationService;
