import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, SearchBar, EmptyState, Skeleton } from '@/components/ui';
import { useStudentDashboardQuery } from '@/hooks/queries/useStudentDashboardQuery';

type StatusFilter = 'ALL' | 'VERIFIED' | 'EXCUSED' | 'ABSENT';

interface FlattenedAttendanceItem {
  id: string;
  courseName: string;
  courseCode: string;
  sessionTitle: string;
  date: string;
  time: string;
  status: 'present' | 'late' | 'absent' | 'excused';
  verificationStatus: string;
  note?: string | null;
}

export default function StudentAttendanceScreen() {
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('ALL');

  const { data, isLoading, refetch, isRefetching } = useStudentDashboardQuery();

  // Flatten sessions and records across all enrolled courses
  const allItems: FlattenedAttendanceItem[] = [];

  (data?.classDetails || []).forEach((cd) => {
    // Map records
    cd.myRecords.forEach((rec, idx) => {
      const parsedDate = rec.scannedAt ? new Date(rec.scannedAt) : new Date();
      const dateStr = parsedDate.toLocaleDateString('vi-VN');
      const timeStr = parsedDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

      allItems.push({
        id: rec.id || `rec_${cd.classGroup.id}_${idx}`,
        courseName: cd.classGroup.courseName,
        courseCode: cd.classGroup.courseCode,
        sessionTitle: `Buổi ${idx + 1} - Điểm danh lớp ${cd.classGroup.name}`,
        date: dateStr,
        time: timeStr,
        status: rec.verificationStatus === 'VERIFIED' ? 'present' : rec.verificationStatus === 'EXCUSED' ? 'excused' : 'late',
        verificationStatus: rec.verificationStatus,
        note: rec.note,
      });
    });

    // If there were missed sessions, add missed items
    for (let i = 0; i < cd.missedCount; i++) {
      allItems.push({
        id: `missed_${cd.classGroup.id}_${i}`,
        courseName: cd.classGroup.courseName,
        courseCode: cd.classGroup.courseCode,
        sessionTitle: `Buổi vắng - Lớp ${cd.classGroup.name}`,
        date: 'Chưa có',
        time: '--:--',
        status: 'absent',
        verificationStatus: 'ABSENT',
        note: 'Vắng không phép',
      });
    }
  });

  const filtered = allItems.filter((item) => {
    const matchesSearch =
      item.courseName.toLowerCase().includes(search.toLowerCase()) ||
      item.courseCode.toLowerCase().includes(search.toLowerCase()) ||
      item.sessionTitle.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (selectedStatus === 'ALL') return true;
    if (selectedStatus === 'VERIFIED') return item.verificationStatus === 'VERIFIED';
    if (selectedStatus === 'EXCUSED') return item.verificationStatus === 'EXCUSED';
    if (selectedStatus === 'ABSENT') return item.verificationStatus === 'ABSENT';

    return true;
  });

  const getStatusLabel = (status: FlattenedAttendanceItem['status']) => {
    switch (status) {
      case 'present':
        return 'Có mặt';
      case 'late':
        return 'Đi trễ';
      case 'excused':
        return 'Có phép';
      case 'absent':
        return 'Vắng mặt';
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Lịch sử điểm danh
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Chi tiết tất cả các buổi học đã tham gia và vắng mặt
        </Text>

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm theo tên hoặc mã môn học..."
          className="mb-3"
        />

        {/* Status Filter Tabs */}
        <View className="flex-row space-x-2 mb-2">
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'VERIFIED', label: 'Có mặt' },
              { key: 'EXCUSED', label: 'Có phép' },
              { key: 'ABSENT', label: 'Vắng' },
            ] as const
          ).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setSelectedStatus(tab.key)}
              className={`px-3.5 py-1.5 rounded-full mr-1.5 border ${
                selectedStatus === tab.key
                  ? 'bg-iuh-500 border-iuh-500'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selectedStatus === tab.key ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <View className="px-5 py-4 space-y-3">
          <Skeleton height={80} borderRadius={16} className="mb-2" />
          <Skeleton height={80} borderRadius={16} className="mb-2" />
          <Skeleton height={80} borderRadius={16} className="mb-2" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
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
              title="Không tìm thấy bản ghi"
              description="Chưa có dữ liệu điểm danh phù hợp với bộ lọc hiện tại."
            />
          }
          renderItem={({ item }) => (
            <Card className="mb-2.5 p-3.5">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-2">
                  <Text className="text-sm font-bold text-figma-navy">
                    {item.courseName}
                  </Text>
                  <Text className="text-xs text-figma-subtext mt-0.5">
                    {item.sessionTitle}
                  </Text>
                </View>
                <Badge
                  label={getStatusLabel(item.status)}
                  variant={item.status}
                  size="sm"
                />
              </View>

              <View className="flex-row items-center pt-2 border-t border-gray-100 justify-between">
                <View className="flex-row items-center">
                  <Ionicons name="calendar-outline" size={13} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">{item.date}</Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="time-outline" size={13} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">{item.time}</Text>
                </View>
                {item.note ? (
                  <View className="flex-row items-center max-w-[120px]">
                    <Ionicons name="information-circle-outline" size={13} color="#0055c9" />
                    <Text className="text-xs text-iuh-600 ml-1 numberOfLines={1}">
                      {item.note}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}
