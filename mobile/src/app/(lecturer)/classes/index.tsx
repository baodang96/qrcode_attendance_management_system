import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Card, Badge, SearchBar, Button, EmptyState, Skeleton } from '@/components/ui';
import { useClassGroupsQuery } from '@/hooks/queries/useClassGroupsQuery';
import api, { apiService } from '@/services/api';
import { SemesterDto } from '@/types';
import Toast from 'react-native-toast-message';

export default function LecturerClassesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');

  // Broadcast Modal States
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastContent, setBroadcastContent] = useState('');
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

  const { data: classGroups, isLoading, refetch, isRefetching } = useClassGroupsQuery();

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  // Load semesters from API (kèm học kỳ tương lai để hiển thị đúng nhãn "Chưa diễn ra") & default to current semester
  useEffect(() => {
    apiService
      .getSemesters(true)
      .then((data) => {
        setSemestersList(data);
        const current = data.find((s) => s.isCurrent);
        if (current) {
          setSelectedSemester(current.name);
        }
      })
      .catch((err) => {
        console.log('Error fetching semesters in mobile:', err);
      });
  }, []);

  // Combine unique semesters from API and class groups (chỉ nạp các học kỳ đã/đang diễn ra, xếp mới nhất -> cũ nhất)
  const semesters = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const rawList: string[] = [];
    semestersList.forEach((s) => {
      if (s.isCurrent || !s.startDate || s.startDate <= todayStr) {
        if (!rawList.includes(s.name)) rawList.push(s.name);
      }
    });
    (classGroups || []).forEach((cg) => {
      const sem = cg.semester || (cg as any).semesterName;
      if (sem && !rawList.includes(sem)) {
        const semObj = semestersList.find((s) => s.name === sem);
        if (!semObj || semObj.isCurrent || !semObj.startDate || semObj.startDate <= todayStr) {
          rawList.push(sem);
        }
      }
    });

    rawList.sort((a, b) => {
      const semA = semestersList.find((s) => s.name === a);
      const semB = semestersList.find((s) => s.name === b);
      if (semA?.startDate && semB?.startDate) {
        return semB.startDate.localeCompare(semA.startDate);
      }
      return b.localeCompare(a);
    });

    return rawList;
  }, [semestersList, classGroups]);

  const filtered = useMemo(() => {
    const semStartMap = new Map<string, string>();
    semestersList.forEach((s) => {
      if (s.name) semStartMap.set(s.name, s.startDate || '');
    });

    return (classGroups || [])
      .filter((item) => {
        const q = search.toLowerCase();
        const matchesSearch =
          (item.name || '').toLowerCase().includes(q) ||
          (item.courseName || '').toLowerCase().includes(q) ||
          (item.courseCode || '').toLowerCase().includes(q);

        if (!matchesSearch) return false;

        if (selectedSemester !== 'Tất cả') {
          const itemSem = item.semester || (item as any).semesterName;
          if (itemSem && itemSem !== selectedSemester) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const semA = a.semester || (a as any).semesterName || '';
        const semB = b.semester || (b as any).semesterName || '';
        const startA = semStartMap.get(semA) || '';
        const startB = semStartMap.get(semB) || '';
        if (startA !== startB) return startB.localeCompare(startA);
        if (semA !== semB) return semB.localeCompare(semA);
        const idA = Number(a.id);
        const idB = Number(b.id);
        if (!Number.isNaN(idA) && !Number.isNaN(idB)) return idB - idA;
        return String(b.id).localeCompare(String(a.id));
      });
  }, [classGroups, semestersList, search, selectedSemester]);

  // Candidate classes for announcement (chỉ các lớp trong học kỳ đang hoạt động)
  const candidateClasses = useMemo(() => {
    return (classGroups || []).filter((cg) => cg.isActive !== false);
  }, [classGroups]);

  const openBroadcastModal = () => {
    const defaultIds = candidateClasses.map((c) => Number(c.id));
    setSelectedCourseIds(defaultIds);
    setShowBroadcastModal(true);
  };

  const toggleSelectAll = () => {
    const candidateIds = candidateClasses.map((c) => Number(c.id));
    const allSelected =
      candidateIds.length > 0 &&
      candidateIds.every((id) => selectedCourseIds.includes(id));
    if (allSelected) {
      setSelectedCourseIds([]);
    } else {
      setSelectedCourseIds(candidateIds);
    }
  };

  const toggleCourse = (id: number) => {
    setSelectedCourseIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSendBroadcast = async () => {
    if (!broadcastTitle.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tiêu đề thông báo.');
      return;
    }
    if (!broadcastContent.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập nội dung thông báo.');
      return;
    }
    if (selectedCourseIds.length === 0) {
      Alert.alert('Chưa chọn lớp', 'Vui lòng chọn ít nhất một lớp học phần để gửi thông báo.');
      return;
    }

    setIsSendingBroadcast(true);
    try {
      await api.post('/announcements', {
        title: broadcastTitle.trim(),
        content: broadcastContent.trim(),
        courseIds: selectedCourseIds,
      });

      setShowBroadcastModal(false);
      setBroadcastTitle('');
      setBroadcastContent('');
      setSelectedCourseIds([]);

      Toast.show({
        type: 'success',
        text1: 'Gửi thông báo thành công',
        text2: `Đã phát thông báo đến sinh viên của ${selectedCourseIds.length} lớp học phần.`,
      });
    } catch (err: any) {
      Alert.alert(
        'Lỗi gửi thông báo',
        err.response?.data?.message || err.message || 'Không thể gửi thông báo lúc này.'
      );
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-3">
        {/* Header with Gửi thông báo button */}
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-2xl font-extrabold text-figma-navy">
            Lớp học phần
          </Text>
          <TouchableOpacity
            onPress={openBroadcastModal}
            className="flex-row items-center bg-[#0055c9] px-3 py-1.5 rounded-xl shadow-xs"
            activeOpacity={0.8}
          >
            <Ionicons name="megaphone" size={14} color="#ffffff" />
            <Text className="text-xs font-bold text-white ml-1.5">Gửi thông báo</Text>
          </TouchableOpacity>
        </View>
        <Text className="text-xs text-figma-muted mb-4">
          Quản lý danh sách sinh viên và bảng điểm chuyên cần lớp
        </Text>

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm tên lớp hoặc môn học..."
          className="mb-2.5"
        />

        {/* Semester pills */}
        {semesters.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
            {['Tất cả', ...semesters].map((sem) => {
              const isCurrent =
                sem !== 'Tất cả' &&
                semestersList.find((s) => s.name === sem)?.isCurrent;
              const isSelected = selectedSemester === sem;
              return (
                <TouchableOpacity
                  key={sem}
                  onPress={() => setSelectedSemester(sem)}
                  className={`px-3 py-1 rounded-full mr-1.5 border flex-row items-center ${
                    isSelected
                      ? 'bg-iuh-600 border-iuh-600'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      isSelected ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {sem === 'Tất cả' ? 'Tất cả HK' : sem}
                  </Text>
                  {Boolean(isCurrent) && (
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
        )}
      </View>

      {isLoading ? (
        <View className="px-5 space-y-3">
          <Skeleton height={120} borderRadius={16} className="mb-3" />
          <Skeleton height={120} borderRadius={16} className="mb-3" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Không tìm thấy lớp học phần"
              description="Chưa có dữ liệu lớp học phù hợp với từ khóa tìm kiếm."
            />
          }
          renderItem={({ item }) => (
            <Card className="mb-3.5 p-4">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-2">
                  <Text className="text-base font-bold text-figma-navy">
                    {item.name} - {item.courseName}
                  </Text>
                  <Text className="text-xs text-figma-muted mt-0.5">
                    Mã HP: {item.courseCode} • {item.semester || 'HK1 (2026-2027)'}
                  </Text>
                </View>
                <View className="flex-row items-center space-x-1">
                  {(() => {
                    const semInfo = semestersList.find((s) => s.name === item.semester);
                    const todayStr = new Date().toISOString().split('T')[0];
                    const isFuture = !!(semInfo?.startDate && semInfo.startDate > todayStr);
                    if (isFuture) {
                      return <Badge label="Chưa diễn ra" variant="info" size="sm" />;
                    }
                    if (item.isActive === false) {
                      return <Badge label="Đã kết thúc" variant="late" size="sm" />;
                    }
                    return null;
                  })()}
                </View>
              </View>

              <View className="flex-row items-center py-2 border-t border-gray-100 justify-between">
                <View className="flex-row items-center">
                  <Ionicons name="people-outline" size={14} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">
                    Sĩ số:{' '}
                    {item.studentCount !== undefined
                      ? `${item.studentCount} SV`
                      : 'Đang tải...'}
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="calendar-outline" size={14} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">
                    Tổng số tiết: {item.totalSessions || 15} buổi
                  </Text>
                </View>
              </View>

              <View className="flex-row space-x-2 mt-2 pt-2 border-t border-gray-100">
                <Button
                  title="DS Sinh viên"
                  variant="outline"
                  size="sm"
                  className="flex-1 mr-1"
                  icon={<Ionicons name="people" size={14} color="#0055c9" />}
                  onPress={() =>
                    router.push(`/(lecturer)/classes/${item.id}/students` as any)
                  }
                />
                <Button
                  title="Điểm chuyên cần"
                  variant="primary"
                  size="sm"
                  className="flex-1 ml-1"
                  icon={<Ionicons name="bar-chart" size={14} color="#ffffff" />}
                  onPress={() =>
                    router.push(`/(lecturer)/classes/${item.id}/scores` as any)
                  }
                />
              </View>
            </Card>
          )}
        />
      )}

      {/* Modal Gửi thông báo cho nhiều lớp */}
      <Modal visible={showBroadcastModal} animationType="slide" transparent>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-5 max-h-[85%] min-h-[60%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 mb-3">
              <View>
                <Text className="text-lg font-black text-gray-900">
                  Gửi thông báo lớp học
                </Text>
                <Text className="text-xs text-gray-400">
                  Phát thông báo tới sinh viên các lớp học phần
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowBroadcastModal(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
              {/* Tiêu đề */}
              <Text className="text-xs font-bold text-gray-700 uppercase mb-1">
                Tiêu đề thông báo *
              </Text>
              <TextInput
                value={broadcastTitle}
                onChangeText={setBroadcastTitle}
                placeholder="Ví dụ: Nhắc nhở bài tập, kiểm tra..."
                placeholderTextColor="#9ca3af"
                className="bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 mb-3"
              />

              {/* Nội dung */}
              <Text className="text-xs font-bold text-gray-700 uppercase mb-1">
                Nội dung thông báo *
              </Text>
              <TextInput
                value={broadcastContent}
                onChangeText={setBroadcastContent}
                placeholder="Nhập nội dung chi tiết thông báo..."
                placeholderTextColor="#9ca3af"
                multiline
                numberOfLines={3}
                className="bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 mb-3 min-h-[80px]"
                textAlignVertical="top"
              />

              {/* Chọn lớp */}
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-xs font-bold text-gray-700 uppercase">
                  Chọn lớp nhận ({selectedCourseIds.length}/{candidateClasses.length})
                </Text>
                <TouchableOpacity onPress={toggleSelectAll}>
                  <Text className="text-xs font-bold text-[#0055c9]">
                    {candidateClasses.length > 0 &&
                    candidateClasses.every((c) =>
                      selectedCourseIds.includes(Number(c.id))
                    )
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả các lớp'}
                  </Text>
                </TouchableOpacity>
              </View>

              {candidateClasses.length === 0 ? (
                <View className="py-6 items-center">
                  <Text className="text-xs text-gray-400">
                    Không có lớp học phần nào đang hoạt động
                  </Text>
                </View>
              ) : (
                candidateClasses.map((cls) => {
                  const isChecked = selectedCourseIds.includes(Number(cls.id));
                  return (
                    <TouchableOpacity
                      key={cls.id}
                      onPress={() => toggleCourse(Number(cls.id))}
                      className={`flex-row items-center p-3 mb-2 rounded-xl border ${
                        isChecked
                          ? 'bg-blue-50/40 border-[#0055c9]'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isChecked ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={isChecked ? '#0055c9' : '#9ca3af'}
                      />
                      <View className="flex-1 ml-2.5">
                        <View className="flex-row items-center mb-0.5">
                          <Text className="text-xs font-bold text-[#0055c9] mr-1.5">
                            {cls.courseCode}
                          </Text>
                          <Text
                            className="text-xs font-bold text-gray-800 flex-1"
                            numberOfLines={1}
                          >
                            {cls.name}
                          </Text>
                        </View>
                        <Text className="text-[11px] text-gray-400" numberOfLines={1}>
                          {cls.courseName} • {cls.semester || 'Học kỳ'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {/* Footer Buttons */}
            <View className="flex-row items-center space-x-2 pt-3 border-t border-gray-100 mt-2">
              <TouchableOpacity
                onPress={() => setShowBroadcastModal(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 items-center justify-center mr-1"
              >
                <Text className="text-xs font-bold text-gray-600">Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSendBroadcast}
                disabled={isSendingBroadcast || selectedCourseIds.length === 0}
                className={`flex-1 py-3 rounded-xl items-center justify-center ml-1 flex-row ${
                  isSendingBroadcast || selectedCourseIds.length === 0
                    ? 'bg-gray-300'
                    : 'bg-[#0055c9]'
                }`}
              >
                {isSendingBroadcast ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="paper-plane" size={14} color="#ffffff" />
                    <Text className="text-xs font-bold text-white ml-1.5">
                      Gửi ({selectedCourseIds.length} lớp)
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
