import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, Badge, SearchBar, Button, EmptyState, Skeleton } from '@/components/ui';
import { useClassGroupsQuery } from '@/hooks/queries/useClassGroupsQuery';
import { apiService } from '@/services/api';
import { SemesterDto } from '@/types';

export default function LecturerClassesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');

  const { data: classGroups, isLoading, refetch, isRefetching } = useClassGroupsQuery();

  // Load semesters from API & default to current semester
  useEffect(() => {
    apiService
      .getSemesters()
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

  // Combine unique semesters from API and class groups
  const semesters = useMemo(() => {
    const list = [...semestersList.map((s) => s.name)];
    (classGroups || []).forEach((cg) => {
      if (cg.semester && !list.includes(cg.semester)) {
        list.push(cg.semester);
      }
    });
    return list;
  }, [semestersList, classGroups]);

  const filtered = (classGroups || []).filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.courseName.toLowerCase().includes(search.toLowerCase()) ||
      item.courseCode.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (selectedSemester !== 'Tất cả' && item.semester !== selectedSemester) {
      return false;
    }

    return true;
  });

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-3">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Lớp học phần
        </Text>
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
          <View className="flex-row space-x-1.5">
            {['Tất cả', ...semesters].map((sem) => {
              const isCurrent = sem !== 'Tất cả' && semestersList.find((s) => s.name === sem)?.isCurrent;
              return (
                <TouchableOpacity
                  key={sem}
                  onPress={() => setSelectedSemester(sem)}
                  className={`px-3 py-1.5 rounded-full mr-1.5 border ${
                    selectedSemester === sem
                      ? 'bg-iuh-500 border-iuh-500'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      selectedSemester === sem ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {sem} {isCurrent ? '⭐ (Hiện tại)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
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
                  {item.isActive === false && (
                    <Badge label="Đã kết thúc" variant="late" size="sm" />
                  )}
                  <Badge
                    label={item.examBanned ? 'Có SV cấm thi' : 'Bình thường'}
                    variant={item.examBanned ? 'absent' : 'info'}
                    size="sm"
                  />
                </View>
              </View>

              <View className="flex-row items-center py-2 border-t border-gray-100 justify-between">
                <View className="flex-row items-center">
                  <Ionicons name="people-outline" size={14} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">Sĩ số: {item.studentCount !== undefined ? `${item.studentCount} SV` : 'Đang tải...'}</Text>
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
    </SafeAreaView>
  );
}
