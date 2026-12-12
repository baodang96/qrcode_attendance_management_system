import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useNotificationStore } from '@/stores/notificationStore';
import { notificationService } from '@/services/notificationService';
import { NotificationLogDto } from '@/types';

export default function StudentNotificationsScreen() {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    isLoading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotificationStore();

  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleNotificationPress = async (item: NotificationLogDto) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }

    try {
      if (item.dataJson) {
        const data = JSON.parse(item.dataJson);
        if (data.type === 'MESSAGE' && data.conversationId) {
          router.push(`/(student)/chat/${data.conversationId}` as any);
          return;
        }
        if (data.type === 'SESSION_OPENED') {
          router.push('/(student)/scan' as any);
          return;
        }
      }
    } catch {
      // Ignore json parse error
    }

    if (item.type === 'SESSION_OPENED') {
      router.push('/(student)/scan' as any);
    } else if (item.type === 'MESSAGE') {
      router.push('/(student)/messages' as any);
    }
  };

  const handleDelete = (item: NotificationLogDto) => {
    Alert.alert(
      'Xóa thông báo',
      'Bạn có chắc chắn muốn xóa thông báo này?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            await deleteNotification(item.id);
          },
        },
      ]
    );
  };

  const formatTimestamp = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${hours}:${minutes} ${day}/${month}/${year}`;
  };

  const renderBodyWithLinks = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);

    return (
      <Text className="text-xs text-gray-600 leading-5">
        {parts.map((part, index) => {
          if (part.match(urlRegex)) {
            return (
              <Text
                key={index}
                className="text-[#0055c9] underline font-medium"
                onPress={() => Linking.openURL(part)}
              >
                {part}
              </Text>
            );
          }
          return <Text key={index}>{part}</Text>;
        })}
      </Text>
    );
  };

  const filteredList =
    filter === 'UNREAD' ? notifications.filter((n) => !n.isRead) : notifications;

  const renderItem = ({ item }: { item: NotificationLogDto }) => {
    return (
      <TouchableOpacity
        onPress={() => handleNotificationPress(item)}
        className={`p-4 mb-2.5 rounded-2xl bg-white border ${
          !item.isRead ? 'border-blue-200 bg-blue-50/15' : 'border-gray-100'
        } shadow-sm`}
        activeOpacity={0.7}
      >
        {/* Row 1: Unread Dot + Title + Tag Badge + Trash Button */}
        <View className="flex-row items-center justify-between mb-1.5">
          <View className="flex-row items-center flex-1 mr-2">
            {!item.isRead ? (
              <View className="w-2 h-2 rounded-full bg-[#0055c9] mr-2 shrink-0" />
            ) : (
              <View className="w-2 mr-2 shrink-0" />
            )}
            <Text
              className={`text-sm flex-1 ${
                !item.isRead ? 'font-bold text-gray-900' : 'font-semibold text-gray-700'
              }`}
              numberOfLines={2}
            >
              {item.title}
            </Text>
          </View>

          <View className="flex-row items-center gap-1.5 shrink-0">
            {/* Tag Badge */}
            {item.tagType === 'USER' ? (
              <View className="flex-row items-center bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                <Ionicons name="person-outline" size={11} color="#0055c9" />
                <Text className="text-[10px] font-semibold text-[#0055c9] ml-1">
                  {item.tag || 'Giảng viên'}
                </Text>
              </View>
            ) : (
              <View className="flex-row items-center bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">
                <Ionicons name="desktop-outline" size={11} color="#64748b" />
                <Text className="text-[10px] font-semibold text-gray-600 ml-1">
                  {item.tag || 'Hệ thống'}
                </Text>
              </View>
            )}

            {/* Trash Button */}
            <TouchableOpacity
              onPress={() => handleDelete(item)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="p-1 rounded-lg ml-0.5 active:bg-red-50"
            >
              <Ionicons name="trash-outline" size={16} color="#9ca3af" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Row 2: Body text */}
        {item.body ? (
          <View className="pl-4 mb-1.5">
            {renderBodyWithLinks(item.body)}
          </View>
        ) : null}

        {/* Row 3: Timestamp */}
        <View className="pl-4">
          <Text className="text-[11px] text-gray-400 font-medium">
            {formatTimestamp(item.createdAt)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      {/* Header matching Image 2 */}
      <View className="px-5 pt-3 pb-3 bg-white border-b border-gray-100">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <View className="flex-row items-center gap-1.5">
              <Ionicons name="notifications-outline" size={22} color="#022448" />
              <Text className="text-xl font-black text-gray-900">Thông báo</Text>
            </View>
            <Text className="text-xs text-gray-400 font-medium mt-0.5">
              {unreadCount > 0
                ? `${unreadCount} thông báo chưa đọc`
                : 'Không có thông báo chưa đọc'}
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  'Thử nghiệm thông báo nổi & màn hình khóa',
                  'Chọn kiểm tra Local (5 giây) hoặc kiểm tra Push FCM thật từ Server:',
                  [
                    { text: 'Hủy', style: 'cancel' },
                    {
                      text: 'Test Local (5s)',
                      onPress: () => {
                        notificationService.scheduleDelayedNotification(
                          5,
                          '📢 IUH Smart Campus: Thông báo mới',
                          'Giảng viên vừa mở phiên điểm danh lớp DHKTPM17A. Hãy mở app để quét mã QR!'
                        );
                      },
                    },
                    {
                      text: 'Test FCM Server',
                      onPress: async () => {
                        try {
                          const res = await notificationService.sendServerTestPush();
                          Alert.alert(
                            res.sentCount > 0 ? 'Đã gửi Push FCM' : 'Chẩn đoán Push FCM',
                            `${res.message}\n\n• Firebase Backend: ${res.firebaseEnabled ? 'BẬT' : 'TẮT (Mock)'}\n• Native FCM token: ${res.nativeFcmCount}\n• Expo token: ${res.expoCount}\n• Mock token: ${res.mockCount}\n• Đã gửi thành công: ${res.sentCount}`
                          );
                        } catch (err: any) {
                          Alert.alert(
                            'Không gọi được Test FCM',
                            err?.response?.data?.message || err?.message || 'Lỗi kết nối máy chủ'
                          );
                        }
                      },
                    },
                  ]
                );
              }}
              className="flex-row items-center px-2.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50 active:bg-blue-100"
            >
              <Ionicons name="phone-portrait-outline" size={13} color="#0055c9" />
              <Text className="text-[11px] font-bold text-[#0055c9] ml-1">
                Test khóa màn hình
              </Text>
            </TouchableOpacity>

            {unreadCount > 0 && (
              <TouchableOpacity
                onPress={markAllAsRead}
                className="flex-row items-center px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white active:bg-gray-100"
              >
                <Ionicons name="checkmark" size={13} color="#0055c9" />
                <Text className="text-[11px] font-bold text-gray-700 ml-1">
                  Đã đọc tất cả
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Filter chips */}
        <View className="flex-row">
          <TouchableOpacity
            onPress={() => setFilter('ALL')}
            className={`px-4 py-1.5 rounded-full mr-2 ${
              filter === 'ALL' ? 'bg-[#0055c9]' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                filter === 'ALL' ? 'text-white' : 'text-gray-600'
              }`}
            >
              Tất cả
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setFilter('UNREAD')}
            className={`px-4 py-1.5 rounded-full ${
              filter === 'UNREAD' ? 'bg-[#0055c9]' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                filter === 'UNREAD' ? 'text-white' : 'text-gray-600'
              }`}
            >
              Chưa đọc {unreadCount > 0 ? `(${unreadCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List */}
      <FlatList
        data={filteredList}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={fetchNotifications}
            colors={['#0055c9']}
          />
        }
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mb-3">
              <Ionicons name="notifications-off-outline" size={32} color="#9ca3af" />
            </View>
            <Text className="text-base font-bold text-gray-700 mb-1">
              {filter === 'UNREAD' ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
            </Text>
            <Text className="text-xs text-gray-400 text-center max-w-[240px]">
              Các thông báo điểm danh, lịch học và cập nhật từ giảng viên sẽ xuất hiện ở đây.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
