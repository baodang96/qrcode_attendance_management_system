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
import { ConversationDto } from '@/types';
import messageService from '@/services/messageService';
import api from '@/services/api';
import Toast from 'react-native-toast-message';

export default function LecturerMessagesScreen() {
  const router = useRouter();
  const { conversations, isLoadingConversations, fetchConversations } = useChatStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [semestersList, setSemestersList] = useState<any[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');

  // Lecturer Class Selection State
  const [classes, setClasses] = useState<any[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [selectedClass, setSelectedClass] = useState<any | null>(null);

  // Student Picker Modal for a selected class
  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [classStudents, setClassStudents] = useState<any[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => {
    fetchConversations();
    loadSemesters();
    loadLecturerClasses();
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchConversations();
    }, [])
  );

  const loadSemesters = async () => {
    try {
      const res = await api.get('/semesters');
      const list = res.data || [];
      setSemestersList(list);
      const cur = list.find((s: any) => s.isCurrent);
      if (cur) setSelectedSemester(cur.name);
    } catch (e) {
      console.warn('Failed to load semesters:', e);
    }
  };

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

  const loadLecturerClasses = async () => {
    setLoadingClasses(true);
    try {
      const res = await api.get('/class-groups');
      setClasses(res.data || []);
    } catch (e) {
      console.warn('Failed to load lecturer classes:', e);
    } finally {
      setLoadingClasses(false);
    }
  };

  const onRefresh = async () => {
    await Promise.all([fetchConversations(), loadLecturerClasses()]);
  };

  // Is "All classes" mode active?
  const isAllClasses = !selectedClass || selectedClass.id === 0 || selectedClass.id === 'ALL';

  // Filter classes according to selected semester
  const filteredClasses = useMemo(() => {
    return classes.filter((c) => {
      if (selectedSemester === 'ALL') return true;
      const sem = c.semesterName || (typeof c.semester === 'string' ? c.semester : c.semester?.name);
      return sem === selectedSemester;
    });
  }, [classes, selectedSemester]);

  // Conversations filtered by selected semester, selected class, and search query
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      // Semester filter
      if (selectedSemester !== 'ALL') {
        const convSem = c.semesterName || (typeof (c as any).semester === 'string' ? (c as any).semester : (c as any).semester?.name);
        if (convSem && convSem !== selectedSemester) {
          return false;
        }
      }
      // Class filter (only filter if viewing a specific course)
      if (!isAllClasses && Number(c.courseId) !== Number(selectedClass.id)) {
        return false;
      }
      // Search
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.partnerName?.toLowerCase().includes(q) ||
        c.partnerStudentCode?.toLowerCase().includes(q) ||
        c.courseName?.toLowerCase().includes(q) ||
        c.courseCode?.toLowerCase().includes(q) ||
        c.lastMessage?.toLowerCase().includes(q)
      );
    });
  }, [conversations, selectedSemester, selectedClass, isAllClasses, searchQuery]);

  // Check if current view is read-only
  const isSelectedSemesterEnded = useMemo(() => {
    if (selectedClass && !isAllClasses) {
      return selectedClass.isActive === false;
    }
    if (selectedSemester !== 'ALL') {
      const sem = semestersList.find((s) => s.name === selectedSemester);
      if (sem && sem.endDate) {
        return new Date(sem.endDate) < new Date();
      }
    }
    return false;
  }, [selectedClass, isAllClasses, selectedSemester, semestersList]);

  // Open modal to pick a student from the selected class
  const handleOpenStudentPicker = async () => {
    if (!selectedClass || isAllClasses) return;
    if (isSelectedSemesterEnded) {
      Toast.show({
        type: 'error',
        text1: 'Học kỳ đã kết thúc',
        text2: 'Không thể tạo cuộc hội thoại mới trong học kỳ này.',
      });
      return;
    }

    setShowStudentPicker(true);
    setLoadingStudents(true);
    try {
      const res = await api.get(`/class-groups/${selectedClass.id}/students`);
      setClassStudents(res.data || []);
    } catch (e: any) {
      console.warn('Failed to load class students:', e);
      Toast.show({
        type: 'error',
        text1: 'Lỗi tải danh sách sinh viên',
        text2: e?.response?.data?.message || e.message,
      });
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleStartChatWithStudent = async (student: any) => {
    const targetUserId = student.userId || student.id;
    if (!targetUserId || !selectedClass) return;

    try {
      setShowStudentPicker(false);
      const res = await messageService.getOrCreateConversation(
        Number(selectedClass.id),
        Number(targetUserId)
      );
      router.push(`/(lecturer)/chat/${res.conversationId}` as any);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể mở cuộc trò chuyện',
        text2: e?.response?.data?.message || e.message,
      });
    }
  };

  const renderConversationItem = ({ item }: { item: ConversationDto }) => {
    const isUnread = item.unreadCount > 0;
    const timeFormatted = item.lastMessageTime
      ? new Date(item.lastMessageTime).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <TouchableOpacity
        onPress={() => router.push(`/(lecturer)/chat/${item.id}` as any)}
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
        <View className="w-12 h-12 rounded-full bg-blue-50 items-center justify-center mr-3 border border-blue-100">
          <Ionicons name="person" size={22} color="#0055c9" />
        </View>

        {/* Content */}
        <View className="flex-1 mr-2">
          <View className="flex-row items-center justify-between mb-0.5">
            <View className="flex-row items-center flex-1 mr-2">
              <Text className="text-base font-bold text-gray-900" numberOfLines={1}>
                {item.partnerName}
              </Text>
              {item.partnerStudentCode ? (
                <Text className="text-xs font-semibold text-gray-400 ml-1.5">
                  ({item.partnerStudentCode})
                </Text>
              ) : null}
            </View>
            <Text className="text-xs text-gray-400 font-medium">{timeFormatted}</Text>
          </View>

          {/* Course Name */}
          <View className="flex-row items-center mb-1">
            <View className="bg-gray-100 px-2 py-0.5 rounded-md mr-1.5">
              <Text className="text-[10px] font-semibold text-gray-600">
                {item.courseCode || 'Lớp HP'}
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

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return classStudents;
    const q = studentSearch.toLowerCase();
    return classStudents.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.studentName?.toLowerCase().includes(q) ||
        s.fullName?.toLowerCase().includes(q) ||
        s.studentCode?.toLowerCase().includes(q) ||
        s.studentId?.toLowerCase().includes(q)
    );
  }, [classStudents, studentSearch]);

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      {/* Top Header */}
      <View className="px-5 pt-3 pb-3 bg-white border-b border-gray-100">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className="text-2xl font-black text-gray-900">Tin nhắn</Text>
            <Text className="text-xs text-gray-400 font-medium">
              Trao đổi với sinh viên theo lớp học phần
            </Text>
          </View>
          {Boolean(selectedClass && !isAllClasses) ? (
            <TouchableOpacity
              onPress={handleOpenStudentPicker}
              disabled={isSelectedSemesterEnded}
              className={`flex-row items-center px-3 py-2 rounded-xl border ${
                isSelectedSemesterEnded
                  ? 'bg-gray-100 border-gray-200 opacity-60'
                  : 'bg-iuh-50 border-iuh-200'
              }`}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={16}
                color={isSelectedSemesterEnded ? '#9ca3af' : '#0055c9'}
              />
              <Text
                className={`text-xs font-bold ml-1.5 ${
                  isSelectedSemesterEnded ? 'text-gray-400' : 'text-iuh-600'
                }`}
              >
                Trò chuyện mới
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Semester Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-2.5 -mx-1"
          contentContainerStyle={{ paddingHorizontal: 4 }}
        >
          <TouchableOpacity
            onPress={() => {
              setSelectedSemester('ALL');
              setSelectedClass(null);
            }}
            className={`px-3 py-1 rounded-full mr-2 ${
              selectedSemester === 'ALL' ? 'bg-[#0055c9]' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                selectedSemester === 'ALL' ? 'text-white' : 'text-gray-600'
              }`}
            >
              Tất cả HK
            </Text>
          </TouchableOpacity>

          {displaySemesters.map((s) => {
            const isSelected = selectedSemester === s.name;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => {
                  setSelectedSemester(s.name);
                  setSelectedClass(null);
                }}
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
                    className={`ml-1 px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-white/20' : 'bg-emerald-100'
                    }`}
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

        {/* Class Selection Pills / Active Class Bar */}
        {selectedClass ? (
          <View className="flex-row items-center justify-between bg-blue-50/80 border border-blue-200 px-3 py-2 rounded-xl">
            <View className="flex-1 mr-2">
              <Text className="text-[10px] font-bold text-iuh-600 uppercase">
                {isAllClasses ? 'Chế độ xem:' : 'Lớp đang chọn:'}
              </Text>
              <Text className="text-sm font-bold text-gray-900" numberOfLines={1}>
                {selectedClass.name || selectedClass.courseName || 'Tất cả cuộc trò chuyện'}
              </Text>
              {!isAllClasses && (selectedClass.code || selectedClass.courseCode) ? (
                <Text className="text-[11px] text-gray-500 font-medium">
                  Mã: {selectedClass.code || selectedClass.courseCode}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => setSelectedClass(null)}
              className="bg-white px-2.5 py-1.5 rounded-lg border border-blue-200 flex-row items-center"
            >
              <Ionicons name="swap-horizontal" size={14} color="#0055c9" />
              <Text className="text-xs font-bold text-iuh-600 ml-1">Đổi lớp</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2">
            <Ionicons name="search" size={18} color="#9ca3af" />
            <TextInput
              placeholder="Tìm theo tên SV, MSSV, tên lớp..."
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
        )}
      </View>

      {/* Read-Only Banner if semester is ended */}
      {isSelectedSemesterEnded ? (
        <View className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex-row items-center justify-center">
          <Ionicons name="lock-closed" size={14} color="#b45309" />
          <Text className="text-xs font-bold text-amber-800 ml-1.5">
            Học kỳ đã kết thúc — Chỉ xem lịch sử trò chuyện
          </Text>
        </View>
      ) : null}

      {/* MAIN VIEW: If no class is selected, show Class Selection level */}
      {!selectedClass ? (
        <ScrollView
          className="flex-1 px-4 py-3"
          refreshControl={
            <RefreshControl
              refreshing={isLoadingConversations || loadingClasses}
              onRefresh={onRefresh}
              colors={['#0055c9']}
            />
          }
        >
          {/* Option: View All Conversations */}
          <TouchableOpacity
            onPress={() => setSelectedClass({ id: 0, name: 'Tất cả cuộc trò chuyện' })}
            className="p-4 mb-3 rounded-2xl bg-white border border-gray-200 flex-row items-center justify-between shadow-xs"
          >
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-10 h-10 rounded-xl bg-blue-50 items-center justify-center mr-3 border border-blue-100">
                <Ionicons name="chatbubbles" size={20} color="#0055c9" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold text-gray-900">
                  Tất cả cuộc trò chuyện
                </Text>
                <Text className="text-xs text-gray-400">
                  Xem tất cả {conversations.length} cuộc trò chuyện
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </TouchableOpacity>

          <View className="flex-row items-center justify-between mb-2 mt-2 px-1">
            <Text className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Chọn lớp học phần ({filteredClasses.length})
            </Text>
          </View>

          {loadingClasses ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="small" color="#0055c9" />
              <Text className="text-xs text-gray-400 mt-2">Đang tải danh sách lớp...</Text>
            </View>
          ) : filteredClasses.length === 0 ? (
            <View className="py-12 items-center bg-white rounded-2xl border border-gray-100">
              <Ionicons name="folder-open-outline" size={36} color="#9ca3af" />
              <Text className="text-sm font-semibold text-gray-600 mt-2">
                Không có lớp học phần nào trong học kỳ này
              </Text>
            </View>
          ) : (
            filteredClasses.map((cls) => {
              const convCount = conversations.filter(
                (c) => Number(c.courseId) === Number(cls.id)
              ).length;
              const isClassActive = cls.isActive !== false;

              return (
                <TouchableOpacity
                  key={cls.id}
                  onPress={() => setSelectedClass(cls)}
                  className="p-4 mb-2.5 rounded-2xl bg-white border border-gray-200 flex-row items-center justify-between shadow-xs"
                  activeOpacity={0.7}
                >
                  <View className="flex-1 mr-3">
                    <View className="flex-row items-center mb-1">
                      <View className="bg-blue-50 px-2 py-0.5 rounded-md mr-1.5 border border-blue-100">
                        <Text className="text-[10px] font-bold text-iuh-600">
                          {cls.code || cls.courseCode}
                        </Text>
                      </View>
                      {!isClassActive && (
                        <View className="bg-amber-100 px-1.5 py-0.5 rounded-md">
                          <Text className="text-[9px] font-bold text-amber-800">
                            Đã kết thúc
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-base font-bold text-gray-900" numberOfLines={1}>
                      {cls.name || cls.courseName}
                    </Text>
                    <Text className="text-xs text-gray-400 mt-0.5">
                      {convCount} cuộc trò chuyện với sinh viên
                    </Text>
                  </View>

                  <View className="flex-row items-center">
                    {convCount > 0 && (
                      <View className="bg-blue-100 px-2.5 py-1 rounded-full mr-2">
                        <Text className="text-xs font-bold text-iuh-600">{convCount}</Text>
                      </View>
                    )}
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      ) : (
        /* LEVEL 2: Conversations in Selected Class */
        <FlatList
          data={filteredConversations}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderConversationItem}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={isLoadingConversations}
              onRefresh={fetchConversations}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-16">
              <View className="w-16 h-16 rounded-full bg-blue-50 items-center justify-center mb-3">
                <Ionicons name="chatbubbles-outline" size={32} color="#0055c9" />
              </View>
              <Text className="text-base font-bold text-gray-800 mb-1">
                Chưa có cuộc trò chuyện nào
              </Text>
              <Text className="text-xs text-gray-400 text-center max-w-[260px] mb-4">
                {!isAllClasses
                  ? 'Chưa có sinh viên nào trong lớp này nhắn tin'
                  : 'Không có cuộc trò chuyện nào phù hợp'}
              </Text>
              {Boolean(!isAllClasses && !isSelectedSemesterEnded) ? (
                <TouchableOpacity
                  onPress={handleOpenStudentPicker}
                  className="bg-iuh-600 px-4 py-2.5 rounded-xl flex-row items-center shadow-sm"
                >
                  <Ionicons name="person-add" size={16} color="#ffffff" />
                  <Text className="text-white font-bold ml-1.5 text-xs">
                    Nhắn tin cho sinh viên
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          }
        />
      )}

      {/* Modal: Pick a student to initiate conversation */}
      <Modal visible={showStudentPicker} animationType="slide" transparent>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-5 max-h-[80%] min-h-[50%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 mb-3">
              <View>
                <Text className="text-lg font-bold text-gray-900">
                  Chọn sinh viên để nhắn tin
                </Text>
                <Text className="text-xs text-gray-400">
                  Lớp: {selectedClass?.name || selectedClass?.courseName}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowStudentPicker(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            {/* Search Student */}
            <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2 mb-3">
              <Ionicons name="search" size={16} color="#9ca3af" />
              <TextInput
                placeholder="Tìm tên hoặc MSSV..."
                placeholderTextColor="#9ca3af"
                value={studentSearch}
                onChangeText={setStudentSearch}
                className="flex-1 ml-2 text-sm text-gray-800"
              />
              {studentSearch ? (
                <TouchableOpacity onPress={() => setStudentSearch('')}>
                  <Ionicons name="close-circle" size={16} color="#9ca3af" />
                </TouchableOpacity>
              ) : null}
            </View>

            {loadingStudents ? (
              <View className="py-10 items-center">
                <ActivityIndicator size="large" color="#0055c9" />
                <Text className="text-xs text-gray-400 mt-2">
                  Đang tải danh sách sinh viên trong lớp...
                </Text>
              </View>
            ) : filteredStudents.length === 0 ? (
              <View className="py-10 items-center">
                <Text className="text-gray-500 font-medium text-sm">
                  Không tìm thấy sinh viên nào
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredStudents}
                keyExtractor={(item, index) =>
                  (item.studentId || item.id || index).toString()
                }
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => handleStartChatWithStudent(item)}
                    className="p-3.5 mb-2 rounded-xl bg-gray-50 border border-gray-200 flex-row items-center justify-between"
                  >
                    <View className="flex-1 mr-2">
                      <Text className="text-base font-bold text-gray-800">
                        {item.name || item.studentName || item.fullName || 'Sinh viên'}
                      </Text>
                      <Text className="text-xs text-gray-400 font-medium">
                        MSSV: {item.studentCode || item.studentId || item.code || 'N/A'}
                      </Text>
                    </View>
                    <Ionicons name="chatbubble-ellipses" size={20} color="#0055c9" />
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
