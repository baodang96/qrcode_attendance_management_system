import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useChatStore } from '@/stores/chatStore';
import { useAuth } from '@/hooks/useAuth';
import { websocketService } from '@/services/websocketService';
import { MessageDto } from '@/types';

export default function LecturerChatDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = Number(id);
  const router = useRouter();
  const { user } = useAuth();
  const currentUserId = user?.id ? Number(user.id) : 0;

  const {
    messages,
    conversations,
    isLoadingMessages,
    fetchMessages,
    sendMessage,
    setActiveConversation,
    markAsRead,
  } = useChatStore();

  const [inputContent, setInputContent] = useState('');
  const [isSending, setIsSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const currentConv = conversations.find((c) => c.id === conversationId);
  const currentMessages = messages[conversationId] || [];

  useFocusEffect(
    useCallback(() => {
      if (conversationId == null || isNaN(conversationId)) return;

      setActiveConversation(conversationId);
      fetchMessages(conversationId);
      markAsRead(conversationId);

      // Fallback đồng bộ nếu WebSocket tạm ngắt kết nối (đổi mạng/VPN)
      const pollInterval = setInterval(() => {
        if (!websocketService.isConnected()) {
          fetchMessages(conversationId, true);
        }
      }, 4000);

      return () => {
        clearInterval(pollInterval);
        setActiveConversation(null);
      };
    }, [conversationId])
  );

  const handleSend = async () => {
    const text = inputContent.trim();
    if (!text || isSending) return;

    setInputContent('');
    setIsSending(true);

    try {
      await sendMessage({
        conversationId,
        content: text,
      });
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (e) {
      console.error('Failed to send chat message:', e);
    } finally {
      setIsSending(false);
    }
  };

  const renderMessageItem = ({ item }: { item: MessageDto }) => {
    const isMe = item.senderId === currentUserId;
    const timeFormatted = item.createdAt
      ? new Date(item.createdAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <View
        className={`flex-row mb-3 px-4 ${
          isMe ? 'justify-end' : 'justify-start'
        }`}
      >
        {!isMe && (
          <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center mr-2 self-end mb-1">
            <Ionicons name="person" size={16} color="#0055c9" />
          </View>
        )}

        <View
          className={`max-w-[78%] px-4 py-2.5 rounded-2xl ${
            isMe
              ? 'bg-iuh-600 rounded-br-none shadow-sm'
              : 'bg-white border border-gray-200 rounded-bl-none shadow-sm'
          }`}
        >
          {!isMe && (
            <Text className="text-[11px] font-bold text-gray-700 mb-0.5">
              {item.senderName}
            </Text>
          )}

          <Text
            className={`text-[15px] leading-5 ${
              isMe ? 'text-white' : 'text-gray-800'
            }`}
          >
            {item.content}
          </Text>

          <Text
            className={`text-[10px] mt-1 self-end ${
              isMe ? 'text-blue-100' : 'text-gray-400'
            }`}
          >
            {timeFormatted}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full items-center justify-center -ml-1 mr-1"
        >
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>

        <View className="flex-1 mr-2">
          <Text className="text-base font-bold text-gray-900" numberOfLines={1}>
            {currentConv?.partnerName || 'Sinh viên'}
            {currentConv?.partnerStudentCode ? ` (${currentConv.partnerStudentCode})` : ''}
          </Text>
          <Text className="text-xs text-iuh-600 font-medium" numberOfLines={1}>
            {currentConv?.courseName
              ? `${currentConv.courseCode} • ${currentConv.courseName}`
              : 'Cuộc trò chuyện'}
          </Text>
        </View>

        <View className="w-9 h-9 rounded-full bg-blue-50 items-center justify-center">
          <Ionicons name="person-outline" size={20} color="#0055c9" />
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Messages */}
        {isLoadingMessages && currentMessages.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#0055c9" />
            <Text className="text-xs text-gray-400 mt-2">Đang tải tin nhắn...</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={currentMessages}
            keyExtractor={(item, index) => item.id?.toString() || index.toString()}
            renderItem={renderMessageItem}
            contentContainerStyle={{ paddingVertical: 16 }}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <View className="items-center justify-center py-20 px-8">
                <Text className="text-sm text-gray-400 text-center">
                  Nhập tin nhắn để phản hồi sinh viên 👇
                </Text>
              </View>
            }
          />
        )}

        {/* Read-Only Notice Banner */}
        {currentConv?.isSemesterActive === false && (
          <View className="bg-amber-50 border-t border-b border-amber-200 px-4 py-2 flex-row items-center justify-center">
            <Ionicons name="lock-closed" size={14} color="#b45309" />
            <Text className="text-xs font-bold text-amber-800 ml-1.5">
              Học kỳ đã kết thúc — Cuộc trò chuyện ở chế độ chỉ xem
            </Text>
          </View>
        )}

        {/* Input Bar */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 8) }}
          className="flex-row items-end px-3 pt-2 bg-white border-t border-gray-200"
        >
          <TextInput
            value={inputContent}
            onChangeText={setInputContent}
            placeholder={
              currentConv?.isSemesterActive === false
                ? 'Học kỳ đã kết thúc (Chỉ xem)'
                : 'Nhập phản hồi cho sinh viên...'
            }
            placeholderTextColor="#9ca3af"
            multiline
            maxLength={1000}
            editable={currentConv?.isSemesterActive !== false && !isSending}
            className={`flex-1 rounded-2xl px-4 py-2.5 max-h-24 text-sm ${
              currentConv?.isSemesterActive === false
                ? 'bg-gray-100 text-gray-400'
                : 'bg-gray-100 text-gray-800'
            }`}
          />

          <TouchableOpacity
            onPress={handleSend}
            disabled={currentConv?.isSemesterActive === false || !inputContent.trim() || isSending}
            className={`w-11 h-11 rounded-full items-center justify-center ml-2 mb-0.5 ${
              currentConv?.isSemesterActive !== false && inputContent.trim() && !isSending
                ? 'bg-iuh-600'
                : 'bg-gray-200'
            }`}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons
                name="send"
                size={20}
                color={
                  currentConv?.isSemesterActive !== false && inputContent.trim()
                    ? '#ffffff'
                    : '#9ca3af'
                }
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
