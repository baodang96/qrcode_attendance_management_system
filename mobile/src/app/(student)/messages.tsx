import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useChatStore } from '@/stores/chatStore';
import { useAuth } from '@/hooks/useAuth';
import { ConversationDto } from '@/types';
import messageService from '@/services/messageService';
import api from '@/services/api';
import Toast from 'react-native-toast-message';

export default function StudentMessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { conversations, isLoadingConversations, fetchConversations } = useChatStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [myCourses, setMyCourses] = useState<any[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [semestersList, setSemestersList] = useState<any[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');

  useEffect(() => {
    fetchConversations();
    api.get('/semesters').then((res) => {
      const list = res.data || [];
      setSemestersList(list);
      const cur = list.find((s: any) => s.isCurrent);
      if (cur) setSelectedSemester(cur.name);
    }).catch(() => {});
  }, []);

  // Chỉ nạp các học kỳ đã/đang diễn ra, xếp mới nhất -> cũ nhất
  const displaySemesters = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const list = (semestersList || []).filter((s: any) => {
      if (s.isCurrent) return true;
      if (s.startDate && s.startDate > todayStr) return false;
      return true;
    });
    list.sort((a: any, b: any) => {
      if (a.startDate && b.startDate) {
        return b.startDate.localeCompare(a.startDate);
      }
      return (b.name || '').localeCompare(a.name || '');
    });
    return list;
  }, [semestersList]);

  useFocusEffect(
    useCallback(() => {
      fetchConversations();
    }, [])
  );

  const openNewChat = async () => {
    setShowNewChatModal(true);
    setLoadingCourses(true);
    try {
      // Chỉ lấy danh sách lớp học phần đang hoạt động
      const res = await api.get('/class-groups');
      const classes = (res.data || [])
        .filter((c: any) => c.isActive !== false)
        .map((c: any) => ({
          courseId: c.id || c.classGroupId,
          courseName: c.courseName || c.name,
          courseCode: c.courseCode || c.code,
          lecturerName: c.lecturerName || 'Chưa phân công Giảng viên',
          lecturerId: c.lecturerId,
        }));
      setMyCourses(classes);
    } catch (e) {
      console.warn('Failed to load courses from /class-groups, trying fallback:', e);
      try {
        const resFb = await api.get('/student/dashboard');
        const classes = (resFb.data?.classDetails || [])
          .filter((cd: any) => cd.classGroup?.isActive !== false)
          .map((cd: any) => ({
            courseId: cd.classGroup?.id || cd.course?.id,
            courseName: cd.classGroup?.name || cd.course?.name,
            courseCode: cd.classGroup?.courseCode || cd.course?.courseCode,
            lecturerName: cd.classGroup?.lecturerName || 'Giảng viên',
            lecturerId: cd.classGroup?.lecturerId,
          }));
        setMyCourses(classes);
      } catch (fbErr) {
        console.warn('Fallback also failed:', fbErr);
        Toast.show({ type: 'error', text1: 'Không tải được danh sách môn học' });
      }
    } finally {
      setLoadingCourses(false);
    }
  };

  const startChatWithLecturer = async (course: any) => {
    if (!course.lecturerId) {
      Toast.show({ type: 'error', text1: 'Lớp học phần này chưa có giảng viên phụ trách' });
      return;
    }
    try {
      setShowNewChatModal(false);
      const res = await messageService.getOrCreateConversation(
        Number(course.courseId),
        Number(course.lecturerId)
      );
      router.push(`/(student)/chat/${res.conversationId}` as any);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Lỗi khởi tạo hội thoại',
        text2: e?.response?.data?.message || e.message,
      });
    }
  };

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (selectedSemester !== 'ALL') {
        const convSem = c.semesterName || (typeof (c as any).semester === 'string' ? (c as any).semester : (c as any).semester?.name);
        if (convSem && convSem !== selectedSemester) {
          return false;
        }
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.partnerName?.toLowerCase().includes(q) ||
        c.courseName?.toLowerCase().includes(q) ||
        c.courseCode?.toLowerCase().includes(q) ||
        c.lastMessage?.toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, selectedSemester]);

  const renderItem = ({ item }: { item: ConversationDto }) => {
    const isUnread = item.unreadCount > 0;
    const timeFormatted = item.lastMessageTime
      ? new Date(item.lastMessageTime).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <TouchableOpacity
        onPress={() => router.push(`/(student)/chat/${item.id}` as any)}
        className="flex-row items-center px-4 py-3.5 mb-2.5 rounded-2xl border"
        style={{
          backgroundColor: isUnread ? '#f0f7ff' : '#ffffff',
          borderColor: isUnread ? '#99bdf1' : '#f3f4f6',
          ...(isUnread
            ? {
                shadowColor: '#022448',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.06,
                shadowRadius: 3,
                elevation: 1,
              }
            : {}),
        }}
        activeOpacity={0.7}
      >
        {/* Avatar */}
        <View className="w-12 h-12 rounded-full bg-iuh-100 items-center justify-center mr-3 border border-iuh-200">
          <Ionicons name="school" size={24} color="#0055c9" />
        </View>

        {/* Content */}
        <View className="flex-1 mr-2">
          <View className="flex-row items-center justify-between mb-0.5">
            <Text className="text-base font-bold text-gray-900" numberOfLines={1}>
              {item.partnerName}
            </Text>
            <Text className="text-xs text-gray-400 font-medium">{timeFormatted}</Text>
          </View>

          {/* Course Name */}
          <View className="flex-row items-center mb-1">
            <View className="bg-gray-100 px-2 py-0.5 rounded-md mr-1.5">
              <Text className="text-[10px] font-semibold text-gray-600">
                {item.courseCode || 'Môn học'}
              </Text>
            </View>
            <Text className="text-xs text-gray-500 font-medium flex-1" numberOfLines={1}>
              {item.courseName}
            </Text>
          </View>

          {/* Last message */}
          <Text
            className={`text-sm ${
              isUnread ? 'font-bold text-gray-900' : 'text-gray-500'
            }`}
            numberOfLines={1}
          >
            {item.lastMessage || 'Chưa có tin nhắn'}
          </Text>
        </View>

        {/* Unread badge */}
        {isUnread && (
          <View className="bg-iuh-600 rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center">
            <Text className="text-white text-xs font-bold">{item.unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-3 pb-3 bg-white border-b border-gray-100">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className="text-2xl font-black text-gray-900">Tin nhắn</Text>
            <Text className="text-xs text-gray-400 font-medium">
              Trao đổi trực tiếp với Giảng viên bộ môn
            </Text>
          </View>
          <TouchableOpacity
            onPress={openNewChat}
            className="flex-row items-center px-3 py-2 rounded-xl bg-iuh-50 border border-iuh-200"
          >
            <Ionicons name="chatbubble-ellipses-outline" size={16} color="#0055c9" />
            <Text className="text-xs font-bold ml-1.5 text-iuh-600">
              Trò chuyện mới
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2">
          <Ionicons name="search" size={18} color="#9ca3af" />
          <TextInput
            placeholder="Tìm theo tên giảng viên, mã môn..."
            placeholderTextColor="#9ca3af"
            value={searchQuery}
            onChangeText={setSearchQuery}
            className="flex-1 ml-2 text-sm text-gray-800"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#9ca3af" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Semester Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-2.5 -mx-1"
          contentContainerStyle={{ paddingHorizontal: 4 }}
        >
          <TouchableOpacity
            onPress={() => setSelectedSemester('ALL')}
            className={`px-3 py-1 rounded-full mr-2 ${
              selectedSemester === 'ALL' ? 'bg-[#0055c9]' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                selectedSemester === 'ALL' ? 'text-white' : 'text-gray-600'
              }`}
            >
              Tất cả
            </Text>
          </TouchableOpacity>

          {displaySemesters.map((s) => {
            const isSelected = selectedSemester === s.name;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSelectedSemester(s.name)}
                className={`px-3 py-1 rounded-full mr-2 flex-row items-center ${
                  isSelected ? 'bg-[#0055c9]' : 'bg-gray-100'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    isSelected ? 'text-white' : 'text-gray-600'
                  }`}
                >
                  {s.name}
                </Text>
                {Boolean(s.isCurrent) && (
                  <View
                    className="ml-1 px-1.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.2)' : '#d1fae5',
                    }}
                  >
                    <Text
                      className={`text-[9px] font-bold ${
                        isSelected ? 'text-white' : 'text-emerald-700'
                      }`}
                    >
                      Hiện tại
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* List */}
      <FlatList
        data={filteredConversations}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingConversations}
            onRefresh={fetchConversations}
            colors={['#0055c9']}
          />
        }
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <View className="w-20 h-20 rounded-full bg-blue-50 items-center justify-center mb-4">
              <Ionicons name="chatbubbles-outline" size={40} color="#0055c9" />
            </View>
            <Text className="text-lg font-bold text-gray-800 mb-1">
              Chưa có cuộc trò chuyện nào
            </Text>
            <Text className="text-sm text-gray-400 text-center max-w-[260px] mb-6">
              Bạn có thể nhắn tin trực tiếp với Giảng viên của các lớp học phần mình đang theo học
            </Text>
            <TouchableOpacity
              onPress={openNewChat}
              className="bg-iuh-600 px-5 py-3 rounded-xl flex-row items-center shadow-md shadow-iuh-600/30"
            >
              <Ionicons name="add" size={20} color="#ffffff" className="mr-1" />
              <Text className="text-white font-bold ml-1">Nhắn tin cho Giảng viên</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Modal chọn Giảng viên từ lớp đang học */}
      <Modal visible={showNewChatModal} animationType="slide" transparent>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-5 max-h-[80%] min-h-[50%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 mb-3">
              <Text className="text-lg font-bold text-gray-900">
                Chọn Giảng viên để nhắn tin
              </Text>
              <TouchableOpacity onPress={() => setShowNewChatModal(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            {loadingCourses ? (
              <View className="py-10 items-center">
                <ActivityIndicator size="large" color="#0055c9" />
                <Text className="text-sm text-gray-400 mt-2">Đang tải danh sách lớp học...</Text>
              </View>
            ) : myCourses.length === 0 ? (
              <View className="py-10 items-center">
                <Text className="text-gray-500 font-medium">
                  Không tìm thấy lớp học phần nào có giảng viên
                </Text>
              </View>
            ) : (
              <FlatList
                data={myCourses}
                keyExtractor={(item, index) => item.courseId?.toString() || index.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => startChatWithLecturer(item)}
                    className="p-3.5 mb-2.5 rounded-xl bg-gray-50 border border-gray-200 flex-row items-center justify-between"
                  >
                    <View className="flex-1 mr-2">
                      <Text className="text-xs font-semibold text-iuh-600 mb-0.5">
                        {item.courseCode} - {item.courseName}
                      </Text>
                      <Text className="text-base font-bold text-gray-800">
                        {item.lecturerName || 'Chưa cập nhật GV'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
