import '../global.css';
import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { toastConfig } from '@/utils/toastConfig';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useNotificationStore } from '@/stores/notificationStore';
import { websocketService } from '@/services/websocketService';
import { notificationService } from '@/services/notificationService';
import { getApiToken } from '@/services/api';

import { AppState, LogBox } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

// Ignore transient WebSocket disconnect/reconnect warnings in LogBox UI
LogBox.ignoreLogs([
  '[WebSocket]',
  'Text strings must be rendered within a <Text> component',
]);

// Sync TanStack Query online status with device network
onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected);
  });
});

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 30, // 30 seconds
    },
  },
});

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const hydrate = useAuthStore((state) => state.hydrate);
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    // Hydrate saved JWT and user credentials from secure storage
    hydrate().finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrate]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && segments.length > 0 && segments[0] !== 'login') {
      router.replace('/login' as any);
    }
  }, [isLoading, isAuthenticated, segments, router]);

  // Hook WebSocket & Push Notifications lifecycle when authenticated
  useEffect(() => {
    if (isAuthenticated && token && user?.id) {
      // 1. Đăng ký FCM Push Notification Token
      notificationService.registerForPushNotificationsAsync();

      // 2. Kết nối WebSocket STOMP
      websocketService.connect(token, user.id.toString());

      // 3. Lắng nghe tin nhắn & thông báo real-time qua WebSocket
      const unsubscribeWS = websocketService.addMessageListener((msg) => {
        useChatStore.getState().handleIncomingMessage(msg, Number(user.id));
      });
      const unsubscribeNotiWS = websocketService.addNotificationListener((noti) => {
        useNotificationStore.getState().addIncomingNotification(noti);
        if (noti.type !== 'MESSAGE') {
          Toast.show({
            type: 'info',
            text1: noti.title,
            text2: noti.body,
          });
        }
      });

      // 4. Tải trước danh sách hội thoại và số lượng thông báo chưa đọc
      useChatStore.getState().fetchConversations();
      useNotificationStore.getState().fetchUnreadCount();

      // 5. Đồng bộ badge khi nhận FCM push lúc app đang mở (foreground)
      const removeForegroundNotiListener = notificationService.addNotificationReceivedListener(
        (notification) => {
          const data = notification?.request?.content?.data;
          if (data?.type !== 'MESSAGE') {
            useNotificationStore.getState().fetchUnreadCount();
          }
        }
      );

      // 6. Lắng nghe khi người dùng bấm vào push notification (Deep linking)
      const removeNotiListener = notificationService.addNotificationResponseReceivedListener(
        (response) => {
          const data = response?.notification?.request?.content?.data;
          if (!data) return;

          const isStudent = user.role === 'STUDENT';
          const prefix = isStudent ? '/(student)' : '/(lecturer)';

          if (data.type === 'MESSAGE' && data.conversationId) {
            router.push(`${prefix}/chat/${data.conversationId}` as any);
          } else if (data.type === 'SESSION_OPENED') {
            if (isStudent) {
              router.push('/(student)/scan' as any);
            }
          } else if (data.type === 'ANNOUNCEMENT') {
            router.push(`${prefix}/notifications` as any);
          }
        }
      );

      // 7. Đồng bộ lại WebSocket, tin nhắn & thông báo chưa đọc khi app quay lại foreground
      const appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          if (!websocketService.isConnected()) {
            websocketService.connect(getApiToken() || token, user.id.toString());
          }
          const chatState = useChatStore.getState();
          chatState.fetchConversations();
          if (chatState.activeConversationId != null) {
            chatState.fetchMessages(chatState.activeConversationId, true);
          }
          useNotificationStore.getState().fetchUnreadCount();
        }
      });

      return () => {
        appStateSub.remove();
        unsubscribeWS();
        unsubscribeNotiWS();
        removeForegroundNotiListener();
        removeNotiListener();
        websocketService.disconnect();
      };
    } else {
      websocketService.disconnect();
    }
  }, [isAuthenticated, token, user?.id]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen name="(student)" />
          <Stack.Screen name="(lecturer)" />
          <Stack.Screen name="(admin)" />
          <Stack.Screen name="+not-found" options={{ title: 'Không tìm thấy trang' }} />
        </Stack>
        <Toast config={toastConfig} />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
