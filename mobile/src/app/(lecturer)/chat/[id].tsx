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
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useChatStore } from '@/stores/chatStore';
import { useAuth } from '@/hooks/useAuth';
import { websocketService } from '@/services/websocketService';
import { LocalAttachmentFile, MessageDto } from '@/types';
import ChatAttachmentViewer, { formatFileSize } from '@/components/ChatAttachmentViewer';
import ChatAttachmentPickerModal from '@/components/ChatAttachmentPickerModal';

const MAX_ATTACHMENTS = 5;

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
    sendMessageWithAttachments,
    setActiveConversation,
    markAsRead,
  } = useChatStore();

  const [inputContent, setInputContent] = useState('');
  const [pendingFiles, setPendingFiles] = useState<LocalAttachmentFile[]>([]);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const currentConv = conversations.find((c) => c.id === conversationId);
  const currentMessages = messages[conversationId] || [];
  const isReadOnly = currentConv?.isSemesterActive === false;
  const canSend =
    !isReadOnly &&
    !isSending &&
    (inputContent.trim().length > 0 || pendingFiles.length > 0);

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
    const filesToSend = [...pendingFiles];
    if ((!text && filesToSend.length === 0) || isSending || isReadOnly) return;

    setInputContent('');
    setPendingFiles([]);
    setIsSending(true);

    try {
      if (filesToSend.length > 0) {
        await sendMessageWithAttachments(
          {
            conversationId,
            content: text || undefined,
          },
          filesToSend
        );
      } else {
        await sendMessage({
          conversationId,
          content: text,
        });
      }
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (e: any) {
      console.error('Failed to send chat message:', e);
      setInputContent(text);
      setPendingFiles(filesToSend);
      const errMsg =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        'Không thể gửi tin nhắn. Vui lòng thử lại.';
      Toast.show({
        type: 'error',
        text1: 'Gửi thất bại',
        text2: errMsg,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleFilesSelected = (newFiles: LocalAttachmentFile[]) => {
    setPendingFiles((prev) => [...prev, ...newFiles].slice(0, MAX_ATTACHMENTS));
  };

  const handleRemovePendingFile = (index: number) => {
    setPendingFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const renderMessageItem = ({ item }: { item: MessageDto }) => {
    const isMe = item.senderId === currentUserId;
    const timeFormatted = item.createdAt
      ? new Date(item.createdAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    const hasText = !!item.content?.trim();
    const hasAttachments = !!(item.attachments && item.attachments.length > 0);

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
          className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl ${
            isMe
              ? 'bg-iuh-600 rounded-br-none shadow-sm'
              : 'bg-white border border-gray-200 rounded-bl-none shadow-sm'
          }`}
        >
          {!isMe && (
            <Text className="text-[11px] font-bold text-gray-700 mb-1">
              {item.senderName}
            </Text>
          )}

          {hasAttachments && (
            <ChatAttachmentViewer
              attachments={item.attachments!}
              isMe={isMe}
            />
          )}

          {hasText && (
            <Text
              className={`text-[15px] leading-5 ${
                isMe ? 'text-white' : 'text-gray-800'
              }`}
            >
              {item.content}
            </Text>
          )}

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
        {isReadOnly && (
          <View className="bg-amber-50 border-t border-b border-amber-200 px-4 py-2 flex-row items-center justify-center">
            <Ionicons name="lock-closed" size={14} color="#b45309" />
            <Text className="text-xs font-bold text-amber-800 ml-1.5">
              Học kỳ đã kết thúc — Cuộc trò chuyện ở chế độ chỉ xem
            </Text>
          </View>
        )}

        {/* Pending Attachments Preview Strip */}
        {pendingFiles.length > 0 && !isReadOnly && (
          <View className="bg-white border-t border-gray-200 px-3 pt-2.5 pb-1.5">
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-[11px] font-semibold text-gray-500">
                Đã chọn {pendingFiles.length}/{MAX_ATTACHMENTS} tệp
              </Text>
              <TouchableOpacity
                onPress={() => setPendingFiles([])}
                disabled={isSending}
              >
                <Text className="text-[11px] font-semibold text-red-500">
                  Xóa tất cả
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
            >
              {pendingFiles.map((file, idx) =>
                file.kind === 'IMAGE' ? (
                  <View key={`${file.uri}_${idx}`} className="relative">
                    <Image
                      source={{ uri: file.uri }}
                      style={{ width: 60, height: 60, borderRadius: 12 }}
                      contentFit="cover"
                    />
                    <TouchableOpacity
                      onPress={() => handleRemovePendingFile(idx)}
                      disabled={isSending}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gray-800 items-center justify-center border border-white"
                    >
                      <Ionicons name="close" size={12} color="#ffffff" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View
                    key={`${file.uri}_${idx}`}
                    className="flex-row items-center bg-red-50 border border-red-200 rounded-xl px-2.5 py-2 max-w-[180px]"
                  >
                    <Ionicons name="document-text" size={20} color="#dc2626" />
                    <View className="mx-2 flex-1">
                      <Text
                        className="text-xs font-semibold text-gray-800"
                        numberOfLines={1}
                      >
                        {file.name}
                      </Text>
                      {file.size ? (
                        <Text className="text-[10px] text-gray-500">
                          {formatFileSize(file.size)}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemovePendingFile(idx)}
                      disabled={isSending}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Ionicons name="close-circle" size={18} color="#9ca3af" />
                    </TouchableOpacity>
                  </View>
                )
              )}
            </ScrollView>
          </View>
        )}

        {/* Input Bar */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 8) }}
          className="flex-row items-end px-3 pt-2 bg-white border-t border-gray-200"
        >
          <TouchableOpacity
            onPress={() => setShowPickerModal(true)}
            disabled={isReadOnly || isSending || pendingFiles.length >= MAX_ATTACHMENTS}
            className={`w-10 h-10 rounded-full items-center justify-center mr-2 mb-0.5 ${
              isReadOnly || pendingFiles.length >= MAX_ATTACHMENTS
                ? 'bg-gray-100'
                : 'bg-blue-50'
            }`}
          >
            <Ionicons
              name="attach"
              size={22}
              color={
                isReadOnly || pendingFiles.length >= MAX_ATTACHMENTS
                  ? '#9ca3af'
                  : '#0055c9'
              }
            />
          </TouchableOpacity>

          <TextInput
            value={inputContent}
            onChangeText={setInputContent}
            placeholder={
              isReadOnly
                ? 'Học kỳ đã kết thúc (Chỉ xem)'
                : pendingFiles.length > 0
                ? 'Thêm chú thích (không bắt buộc)...'
                : 'Nhập phản hồi cho sinh viên...'
            }
            placeholderTextColor="#9ca3af"
            multiline
            maxLength={1000}
            editable={!isReadOnly && !isSending}
            className={`flex-1 rounded-2xl px-4 py-2.5 max-h-24 text-sm ${
              isReadOnly
                ? 'bg-gray-100 text-gray-400'
                : 'bg-gray-100 text-gray-800'
            }`}
          />

          <TouchableOpacity
            onPress={handleSend}
            disabled={!canSend}
            className={`w-11 h-11 rounded-full items-center justify-center ml-2 mb-0.5 ${
              canSend ? 'bg-iuh-600' : 'bg-gray-200'
            }`}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons
                name="send"
                size={20}
                color={canSend ? '#ffffff' : '#9ca3af'}
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <ChatAttachmentPickerModal
        visible={showPickerModal}
        remainingSlots={MAX_ATTACHMENTS - pendingFiles.length}
        onClose={() => setShowPickerModal(false)}
        onFilesSelected={handleFilesSelected}
      />
    </SafeAreaView>
  );
}
