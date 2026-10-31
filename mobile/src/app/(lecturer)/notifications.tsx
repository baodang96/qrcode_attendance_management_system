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
import { announcementService } from '@/services/announcementService';
import { AnnouncementDto, NotificationLogDto } from '@/types';

export default function LecturerNotificationsScreen() {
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

  const [activeTab, setActiveTab] = useState<'LOGS' | 'ANNOUNCEMENTS'>('LOGS');
  const [myAnnouncements, setMyAnnouncements] = useState<AnnouncementDto[]>([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);

  useEffect(() => {
    fetchNotifications();
    loadAnnouncements();
  }, []);

  const loadAnnouncements = async () => {
    setLoadingAnnouncements(true);
    try {
      const list = await announcementService.getLecturerAnnouncements();
      setMyAnnouncements(list);
    } catch (e) {
      console.warn('Failed to load lecturer announcements:', e);
    } finally {
      setLoadingAnnouncements(false);
    }
  };

  const handleRefresh = async () => {
    if (activeTab === 'LOGS') {
      await fetchNotifications();
    } else {
      await loadAnnouncements();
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

  const renderLogItem = ({ item }: { item: NotificationLogDto }) => {
    return (
      <TouchableOpacity
        onPress={() => markAsRead(item.id)}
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
                  {item.tag || 'Sinh viên'}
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

  const renderAnnouncementItem = ({ item }: { item: AnnouncementDto }) => {
    return (
      <View className="p-4 mb-3 rounded-2xl bg-white border border-gray-100 shadow-sm">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-8 h-8 rounded-lg bg-amber-50 items-center justify-center mr-2 border border-amber-200">
              <Ionicons name="megaphone" size={16} color="#d97706" />
            </View>
            <Text className="text-sm font-bold text-gray-900 flex-1" numberOfLines={1}>
              {item.title}
            </Text>
          </View>
          <Text className="text-[11px] text-gray-400">{formatTimestamp(item.createdAt)}</Text>
        </View>

        <Text className="text-xs text-gray-600 leading-5 mb-3">{item.content}</Text>

        {/* Classes targeted */}
        <View className="flex-row flex-wrap gap-1.5 pt-2 border-t border-gray-100">
          {(item.courseNames || []).map((cName, idx) => (
            <View key={idx} className="bg-gray-100 px-2 py-0.5 rounded-md">
              <Text className="text-[10px] font-semibold text-gray-600">
                {cName}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-3 pb-3 bg-white border-b border-gray-100">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <View className="flex-row items-center gap-1.5">
              <Ionicons name="notifications-outline" size={22} color="#022448" />
              <Text className="text-xl font-black text-gray-900">Thông báo</Text>
            </View>
            <Text className="text-xs text-gray-400 font-medium mt-0.5">
              Quản lý thông báo lớp học và tin nhắn
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/(lecturer)/announcements/create' as any)}
            className="flex-row items-center bg-[#0055c9] px-3.5 py-2 rounded-xl shadow-sm"
          >
            <Ionicons name="add" size={18} color="#ffffff" />
            <Text className="text-xs font-bold text-white ml-1">Tạo thông báo</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View className="flex-row">
          <TouchableOpacity
            onPress={() => setActiveTab('LOGS')}
            className={`px-4 py-1.5 rounded-full mr-2 ${
              activeTab === 'LOGS' ? 'bg-[#0055c9]' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                activeTab === 'LOGS' ? 'text-white' : 'text-gray-600'
              }`}
            >
              Hộp thư đến {unreadCount > 0 ? `(${unreadCount})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('ANNOUNCEMENTS')}
            className={`px-4 py-1.5 rounded-full ${
              activeTab === 'ANNOUNCEMENTS' ? 'bg-[#0055c9]' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                activeTab === 'ANNOUNCEMENTS' ? 'text-white' : 'text-gray-600'
              }`}
            >
              Thông báo đã gửi ({myAnnouncements.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      {activeTab === 'LOGS' ? (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderLogItem}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={handleRefresh}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mb-3">
                <Ionicons name="notifications-off-outline" size={32} color="#9ca3af" />
              </View>
              <Text className="text-base font-bold text-gray-700 mb-1">
                Chưa có thông báo nào
              </Text>
              <Text className="text-xs text-gray-400 text-center max-w-[240px]">
                Các cập nhật hệ thống và tin nhắn từ sinh viên sẽ hiển thị ở đây.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={myAnnouncements}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderAnnouncementItem}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={loadingAnnouncements}
              onRefresh={handleRefresh}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <View className="w-16 h-16 rounded-full bg-amber-50 items-center justify-center mb-3">
                <Ionicons name="megaphone-outline" size={32} color="#d97706" />
              </View>
              <Text className="text-base font-bold text-gray-700 mb-1">
                Chưa gửi thông báo nào
              </Text>
              <Text className="text-xs text-gray-400 text-center max-w-[260px] mb-4">
                Bạn có thể gửi thông báo tới 1 hoặc nhiều lớp học phần đang hoạt động.
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(lecturer)/announcements/create' as any)}
                className="bg-[#0055c9] px-4 py-2.5 rounded-xl flex-row items-center"
              >
                <Ionicons name="add" size={18} color="#ffffff" />
                <Text className="text-white font-bold text-xs ml-1">Tạo thông báo ngay</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
