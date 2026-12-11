import 'text-encoding';
import { Client, IMessage } from '@stomp/stompjs';
import { WS_BASE_URL } from '@/utils/constants';
import { MessageDto, NotificationLogDto, SendMessageRequest } from '@/types';

type MessageCallback = (message: MessageDto) => void;
type NotificationCallback = (notification: NotificationLogDto) => void;

class WebSocketService {
  private client: Client | null = null;
  private messageListeners: Set<MessageCallback> = new Set();
  private notificationListeners: Set<NotificationCallback> = new Set();
  private currentUserId: string | null = null;
  private isConnecting: boolean = false;

  /**
   * Khởi tạo và kết nối WebSocket STOMP
   */
  connect(token: string, userId: string) {
    if (this.client?.active) {
      if (this.currentUserId === userId) return;
      this.disconnect();
    }

    if (this.isConnecting) return;
    this.isConnecting = true;
    this.currentUserId = userId;

    console.log('[WebSocket] Connecting to:', WS_BASE_URL, 'for user:', userId);

    this.client = new Client({
      brokerURL: WS_BASE_URL,
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      connectHeaders: {
        Authorization: `Bearer ${token}`,
        token: token,
      },
      debug: (str) => {
        // console.log('[STOMP Debug]:', str);
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        console.log('[WebSocket] STOMP connected successfully');
        this.isConnecting = false;

        // Lắng nghe queue riêng của user
        this.client?.subscribe(`/queue/messages/${userId}`, (message: IMessage) => {
          try {
            const parsedMessage: MessageDto = JSON.parse(message.body);
            console.log('[WebSocket] Received message:', parsedMessage.id);
            this.notifyListeners(parsedMessage);
          } catch (e) {
            console.log('[WebSocket] Failed to parse message body:', e);
          }
        });

        this.client?.subscribe(`/queue/notifications/${userId}`, (message: IMessage) => {
          try {
            const parsedNotification: NotificationLogDto = JSON.parse(message.body);
            console.log('[WebSocket] Received notification:', parsedNotification.id);
            this.notifyNotificationListeners(parsedNotification);
          } catch (e) {
            console.log('[WebSocket] Failed to parse notification body:', e);
          }
        });
      },
      onStompError: (frame) => {
        console.log('[WebSocket] STOMP notice:', frame.headers['message'] || frame.body);
        this.isConnecting = false;
      },
      onWebSocketClose: () => {
        // console.log('[WebSocket] Closed');
        this.isConnecting = false;
      },
      onWebSocketError: (event) => {
        // Use console.log instead of console.warn to avoid triggering React Native's yellow LogBox warning banner
        console.log('[WebSocket] Connection closed or reconnecting');
        this.isConnecting = false;
      },
    });

    this.client.activate();
  }

  /**
   * Ngắt kết nối
   */
  disconnect() {
    if (this.client) {
      console.log('[WebSocket] Deactivating STOMP client');
      this.client.deactivate();
      this.client = null;
    }
    this.currentUserId = null;
    this.isConnecting = false;
  }

  /**
   * Gửi tin nhắn qua STOMP /app/chat.send
   */
  sendMessage(request: SendMessageRequest): boolean {
    if (!this.client || !this.client.connected) {
      console.log('[WebSocket] Cannot send message: client not connected');
      return false;
    }

    try {
      this.client.publish({
        destination: '/app/chat.send',
        body: JSON.stringify(request),
      });
      return true;
    } catch (e) {
      console.log('[WebSocket] Failed to publish message:', e);
      return false;
    }
  }

  /**
   * Đăng ký callback nhận tin nhắn mới
   */
  addMessageListener(callback: MessageCallback) {
    this.messageListeners.add(callback);
    return () => {
      this.messageListeners.delete(callback);
    };
  }

  private notifyListeners(message: MessageDto) {
    this.messageListeners.forEach((listener) => {
      try {
        listener(message);
      } catch (e) {
        console.error('[WebSocket] Error in listener callback:', e);
      }
    });
  }

  /**
   * Đăng ký callback nhận thông báo hệ thống / lớp học mới
   */
  addNotificationListener(callback: NotificationCallback) {
    this.notificationListeners.add(callback);
    return () => {
      this.notificationListeners.delete(callback);
    };
  }

  private notifyNotificationListeners(notification: NotificationLogDto) {
    this.notificationListeners.forEach((listener) => {
      try {
        listener(notification);
      } catch (e) {
        console.error('[WebSocket] Error in notification listener callback:', e);
      }
    });
  }

  isConnected(): boolean {
    return this.client?.connected || false;
  }
}

export const websocketService = new WebSocketService();
