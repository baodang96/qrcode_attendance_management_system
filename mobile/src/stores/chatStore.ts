import { create } from 'zustand';
import {
  ConversationDto,
  LocalAttachmentFile,
  MessageDto,
  SendMessageRequest,
} from '@/types';
import messageService from '@/services/messageService';

export function formatMessagePreview(msg: MessageDto): string {
  const trimmed = msg.content?.trim();
  if (trimmed) return trimmed;

  const attachments = msg.attachments || [];
  const images = attachments.filter((a) => a.type === 'IMAGE');
  const pdfs = attachments.filter((a) => a.type === 'PDF');

  if (images.length > 0 && pdfs.length > 0) {
    return `[${images.length} ảnh, ${pdfs.length} PDF]`;
  }
  if (images.length === 1) {
    return '[Hình ảnh]';
  }
  if (images.length > 1) {
    return `[${images.length} hình ảnh]`;
  }
  if (pdfs.length === 1) {
    return `[PDF] ${pdfs[0].fileName}`;
  }
  if (pdfs.length > 1) {
    return `[${pdfs.length} tệp PDF]`;
  }
  return msg.content || '';
}

interface ChatState {
  conversations: ConversationDto[];
  messages: Record<number, MessageDto[]>;
  activeConversationId: number | null;
  unreadTotal: number;
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;

  fetchConversations: () => Promise<void>;
  fetchMessages: (conversationId: number, silent?: boolean) => Promise<void>;
  sendMessage: (request: SendMessageRequest) => Promise<void>;
  sendMessageWithAttachments: (
    params: {
      conversationId?: number;
      courseId?: number;
      recipientId?: number;
      content?: string;
    },
    files: LocalAttachmentFile[]
  ) => Promise<void>;
  setActiveConversation: (id: number | null) => void;
  handleIncomingMessage: (msg: MessageDto, currentUserId: number) => void;
  markAsRead: (conversationId: number) => Promise<void>;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  messages: {},
  activeConversationId: null,
  unreadTotal: 0,
  isLoadingConversations: false,
  isLoadingMessages: false,

  fetchConversations: async () => {
    set({ isLoadingConversations: true });
    try {
      const convs = await messageService.getConversations();
      const unread = convs.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
      set({ conversations: convs, unreadTotal: unread, isLoadingConversations: false });
    } catch (e) {
      console.warn('Failed to load conversations:', e);
      set({ isLoadingConversations: false });
    }
  },

  fetchMessages: async (conversationId: number, silent = false) => {
    if (!silent) {
      set({ isLoadingMessages: true, activeConversationId: conversationId });
    }
    try {
      const msgs = await messageService.getMessages(conversationId);
      set((state) => ({
        messages: { ...state.messages, [conversationId]: msgs },
        isLoadingMessages: silent ? state.isLoadingMessages : false,
      }));
    } catch (e) {
      console.warn('Failed to load messages for conversation:', conversationId, e);
      if (!silent) {
        set({ isLoadingMessages: false });
      }
    }
  },

  sendMessage: async (request: SendMessageRequest) => {
    try {
      const sentMsg = await messageService.sendMessage(request);
      const convId = Number(sentMsg.conversationId ?? request.conversationId);
      if (!isNaN(convId) && convId > 0) {
        const preview = formatMessagePreview(sentMsg);
        set((state) => {
          const currentMsgs = state.messages[convId] || [];
          const nextMsgs = currentMsgs.some((m) => m.id === sentMsg.id)
            ? currentMsgs
            : [...currentMsgs, sentMsg];
          const updatedConvs = state.conversations.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  lastMessage: preview,
                  lastMessageTime: sentMsg.createdAt,
                }
              : c
          );
          return {
            messages: {
              ...state.messages,
              [convId]: nextMsgs,
            },
            conversations: updatedConvs,
          };
        });
      }
    } catch (e) {
      console.error('Failed to send message:', e);
      throw e;
    }
  },

  sendMessageWithAttachments: async (params, files) => {
    try {
      const sentMsg = await messageService.sendMessageWithAttachments(params, files);
      const convId = Number(sentMsg.conversationId ?? params.conversationId);
      if (!isNaN(convId) && convId > 0) {
        const preview = formatMessagePreview(sentMsg);
        set((state) => {
          const currentMsgs = state.messages[convId] || [];
          const nextMsgs = currentMsgs.some((m) => m.id === sentMsg.id)
            ? currentMsgs
            : [...currentMsgs, sentMsg];
          const updatedConvs = state.conversations.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  lastMessage: preview,
                  lastMessageTime: sentMsg.createdAt,
                }
              : c
          );
          return {
            messages: {
              ...state.messages,
              [convId]: nextMsgs,
            },
            conversations: updatedConvs,
          };
        });
      }
    } catch (e) {
      console.error('Failed to send message with attachments:', e);
      throw e;
    }
  },

  setActiveConversation: (id: number | null) => {
    set({ activeConversationId: id });
  },

  handleIncomingMessage: (msg: MessageDto, currentUserId: number) => {
    const { activeConversationId, conversations } = get();
    const convId = Number(msg.conversationId);
    const senderId = Number(msg.senderId);

    // 1. Cập nhật mảng messages của conversation đó
    set((state) => {
      const convMsgs = state.messages[convId] || [];
      if (convMsgs.some((m) => m.id === msg.id)) {
        return state;
      }
      return {
        messages: {
          ...state.messages,
          [convId]: [...convMsgs, msg],
        },
      };
    });

    // 2. Cập nhật lastMessage và unreadCount của conversation list
    const isCurrentActive = activeConversationId === convId;
    const isFromMe = senderId === Number(currentUserId);
    const preview = formatMessagePreview(msg);

    const updatedConvs = conversations.map((c) => {
      if (c.id === convId) {
        return {
          ...c,
          lastMessage: preview,
          lastMessageTime: msg.createdAt,
          unreadCount: isCurrentActive || isFromMe ? 0 : (c.unreadCount || 0) + 1,
        };
      }
      return c;
    });

    // Nếu conversation chưa có trong danh sách thì refresh lại
    const exists = conversations.some((c) => c.id === convId);
    if (!exists) {
      get().fetchConversations();
      return;
    }

    const unread = updatedConvs.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    set({ conversations: updatedConvs, unreadTotal: unread });

    // Nếu đang mở đúng conversation đó thì tự động đánh dấu đã đọc trên server
    if (isCurrentActive && !isFromMe) {
      get().markAsRead(convId);
    }
  },

  markAsRead: async (conversationId: number) => {
    try {
      await messageService.markAsRead(conversationId);
      set((state) => {
        const updated = state.conversations.map((c) =>
          c.id === conversationId ? { ...c, unreadCount: 0 } : c
        );
        const unread = updated.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
        return { conversations: updated, unreadTotal: unread };
      });
    } catch (e) {
      console.warn('Failed to mark conversation read:', e);
    }
  },
}));
