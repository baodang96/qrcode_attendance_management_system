import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, FlatList, RefreshControl, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, Skeleton } from '@/components/ui';
import { useStudentScoresQuery } from '@/hooks/queries/useStudentScoresQuery';
import { apiService } from '@/services/api';
import { SemesterDto } from '@/types';

export default function StudentScoresScreen() {
  const { data, isLoading, refetch, isRefetching } = useStudentScoresQuery();

  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);

  useEffect(() => {
    apiService
      .getSemesters()
      .then((sems) => {
        setSemestersList(sems);
        const current = sems.find((s) => s.isCurrent);
        if (current) {
          setSelectedSemester(current.name);
        }
      })
      .catch((err) => {
        console.log('Error fetching semesters in mobile scores:', err);
      });
  }, []);

  // Chỉ nạp các học kỳ mà bản thân sinh viên có dữ liệu học phần và đã/đang diễn ra
  const semesters = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const listFromClasses = (data || [])
      .map((i) => i.classGroup.semester)
      .filter((s): s is string => !!s);
    const unique = Array.from(new Set(listFromClasses));

    // Loại bỏ các học kỳ chưa diễn ra
    const filtered = unique.filter((semName) => {
      const semObj = semestersList.find((s) => s.name === semName);
      if (!semObj) return true;
      if (semObj.isCurrent) return true;
      if (semObj.startDate && semObj.startDate > todayStr) {
        return false;
      }
      return true;
    });

    // Sắp xếp thứ tự thời gian: mới nhất -> cũ nhất
    filtered.sort((a, b) => {
      const semA = semestersList.find((s) => s.name === a);
      const semB = semestersList.find((s) => s.name === b);
      if (semA?.startDate && semB?.startDate) {
        return semB.startDate.localeCompare(semA.startDate);
      }
      return b.localeCompare(a);
    });
    return filtered;
  }, [data, semestersList]);

  const filteredData = useMemo(() => {
    if (selectedSemester === 'Tất cả') return data || [];
    return (data || []).filter((i) => i.classGroup.semester === selectedSemester);
  }, [data, selectedSemester]);

  const scoredData = filteredData.filter(
    (i) => i.config?.enabled && i.scoreDisplay !== null && i.scoreDisplay !== undefined
  );
  const eligibleCount = filteredData.filter((i) => i.isEligible).length;
  const totalCount = filteredData.length;
  const avgScore =
    scoredData.length > 0
      ? (scoredData.reduce((sum, item) => sum + (item.scoreDisplay ?? 0), 0) / scoredData.length).toFixed(1)
      : '--';

  const getStatusBadge = (status: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED') => {
    switch (status) {
      case 'SAFE':
        return { label: 'Đạt chuẩn dự thi', variant: 'present' as const, subtext: 'Được phép dự thi cuối kỳ' };
      case 'WARNING':
        return { label: 'Nguy cơ cấm thi', variant: 'late' as const, subtext: 'Độ an toàn < 85% (cần chú ý)' };
      case 'ELIGIBLE_BAN':
        return { label: 'Đủ điều kiện cấm thi', variant: 'absent' as const, subtext: 'Độ an toàn < 80% (vắng > 20%)' };
      case 'EXAM_BANNED':
        return { label: 'Đã bị cấm thi', variant: 'absent' as const, subtext: 'Giảng viên đã khóa thi' };
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Điểm chuyên cần
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Điểm số chuyên cần tích lũy và điều kiện dự thi từng học phần
        </Text>

        {/* Semester Filter Pills */}
        {semesters.length > 0 && (
          <View className="mb-3">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {['Tất cả', ...semesters].map((sem) => {
                const isCurrent = sem !== 'Tất cả' && semestersList.find((s) => s.name === sem)?.isCurrent;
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
          </View>
        )}

        {/* Quick Summary Banner with LinearGradient */}
        <View
          style={{
            borderRadius: 22,
            overflow: 'hidden',
            marginBottom: 14,
            shadowColor: '#0055c9',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 10,
            elevation: 4,
          }}
        >
          <LinearGradient
            colors={['#0055c9', '#022448']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 20, paddingVertical: 20, minHeight: 96 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Điểm TB chuyên cần {selectedSemester !== 'Tất cả' ? `(${selectedSemester})` : ''}
                </Text>
                <Text style={{ color: '#ffffff', fontSize: 28, fontWeight: '800', marginTop: 4 }}>
                  {avgScore} <Text style={{ fontSize: 14, fontWeight: '400', color: 'rgba(255, 255, 255, 0.8)' }}>/ 10</Text>
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <View style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginBottom: 4 }}>
                  <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>
                    {eligibleCount}/{totalCount} Môn đủ điều kiện
                  </Text>
                </View>
                <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 10 }}>Quy chế học vụ IUH</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      </View>

      {isLoading ? (
        <View className="px-5 py-4 space-y-3">
          <Skeleton height={110} borderRadius={16} className="mb-3" />
          <Skeleton height={110} borderRadius={16} className="mb-3" />
          <Skeleton height={110} borderRadius={16} className="mb-3" />
        </View>
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={(item) => item.classGroup.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <Card className="p-6 items-center justify-center">
              <Text className="text-xs text-figma-muted text-center font-medium">
                Không có dữ liệu điểm chuyên cần trong học kỳ này.
              </Text>
            </Card>
          }
          ListFooterComponent={
            <View className="mt-4 p-4 bg-amber-50 rounded-2xl border border-amber-200">
              <View className="flex-row items-center mb-1">
                <Ionicons name="alert-circle" size={16} color="#f59e0b" />
                <Text className="text-xs font-bold text-amber-800 ml-1.5">
                  Quy định cấm thi chuyên cần IUH:
                </Text>
              </View>
              <Text className="text-[11px] text-amber-700 leading-4">
                Sinh viên vắng quá 20% tổng số tiết học phần theo quy chế đào tạo sẽ bị cấm thi kết thúc môn.
                Độ an toàn dưới 85% có nguy cơ cấm thi, dưới 80% đủ điều kiện cấm thi. Hãy đảm bảo tỷ lệ có mặt luôn từ 80% trở lên.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusInfo = getStatusBadge(item.riskStatus);
            const isSafe = item.riskStatus === 'SAFE';
            const isWarning = item.riskStatus === 'WARNING';

            const isScoringEnabled = item.config?.enabled && item.scoreDisplay !== null && item.scoreDisplay !== undefined;
            const scoreVal = item.scoreDisplay ?? 0;
            const scoreColorClass =
              scoreVal >= 8.0
                ? 'text-iuh-500'
                : scoreVal >= 5.0
                ? 'text-amber-600'
                : 'text-rose-600';

            const progressColorClass = isSafe
              ? 'bg-emerald-500'
              : isWarning
              ? 'bg-amber-500'
              : 'bg-rose-500';

            return (
              <Card className="mb-3 p-4">
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-bold text-figma-navy">
                      {item.classGroup.courseName}
                    </Text>
                    <Text className="text-xs text-figma-muted mt-0.5">
                      Mã HP: {item.classGroup.courseCode} • {item.classGroup.name}
                    </Text>
                  </View>
                  {isScoringEnabled ? (
                    <View className="items-end">
                      <Text className={`text-2xl font-extrabold ${scoreColorClass}`}>
                        {item.scoreDisplay!.toFixed(1)}
                      </Text>
                      <Text className="text-[10px] text-figma-muted font-medium">Thang 10</Text>
                    </View>
                  ) : (
                    <View className="items-end justify-center">
                      <View className="bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                        <Text className="text-[11px] font-bold text-slate-500">Chưa bật điểm</Text>
                      </View>
                      <Text className="text-[10px] text-slate-400 mt-0.5 font-medium">Chuyên cần</Text>
                    </View>
                  )}
                </View>

                {/* Attendance details */}
                <View className="my-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-xs text-figma-subtext">
                      Điểm danh: <Text className="font-bold text-figma-navy">{item.attendedSessions}/{item.createdSessions} buổi</Text> đã tạo
                    </Text>
                    <Text className="text-xs font-bold text-iuh-500">
                      {item.attendancePercent}% có mặt
                    </Text>
                  </View>
                  <View className="flex-row justify-between mt-1">
                    <Text className="text-xs text-figma-subtext">
                      Vắng: <Text className="font-bold text-rose-600">{item.missedSessions}/{item.totalSessions} buổi</Text> học phần
                    </Text>
                    <Text className={`text-xs font-bold ${isSafe ? 'text-emerald-600' : isWarning ? 'text-amber-600' : 'text-rose-600'}`}>
                      An toàn: {item.safetyPercent}%
                    </Text>
                  </View>

                  {/* Safety Progress bar */}
                  <View className="h-2 bg-gray-200 rounded-full overflow-hidden mt-2">
                    <View
                      className={`h-full rounded-full ${progressColorClass}`}
                      style={{ width: `${Math.min(100, Math.max(0, item.safetyPercent))}%` }}
                    />
                  </View>
                </View>

                <View className="mt-1 pt-2.5 border-t border-gray-100 flex-row justify-between items-center">
                  <Badge
                    label={statusInfo.label}
                    variant={statusInfo.variant}
                    size="sm"
                  />
                  <Text className="text-[11px] text-figma-muted font-medium">
                    {statusInfo.subtext}
                  </Text>
                </View>
              </Card>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
