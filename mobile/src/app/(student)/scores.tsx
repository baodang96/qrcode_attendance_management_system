import React from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, Skeleton } from '@/components/ui';
import { useStudentScoresQuery } from '@/hooks/queries/useStudentScoresQuery';

export default function StudentScoresScreen() {
  const { data, isLoading, refetch, isRefetching } = useStudentScoresQuery();

  const eligibleCount = (data || []).filter((i) => i.isEligible).length;
  const totalCount = data?.length || 0;
  const avgScore =
    totalCount > 0
      ? (data!.reduce((sum, item) => sum + item.scoreDisplay, 0) / totalCount).toFixed(1)
      : '0.0';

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

        {/* Quick Summary Banner with LinearGradient */}
        <LinearGradient
          colors={['#0055c9', '#022448']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="p-4.5 rounded-3xl mb-3 shadow-md shadow-iuh-500/25"
        >
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-white/80 text-xs font-semibold uppercase tracking-wider">
                Điểm trung bình chuyên cần
              </Text>
              <Text className="text-white text-3xl font-extrabold mt-0.5">
                {avgScore} <Text className="text-sm font-normal text-white/80">/ 10</Text>
              </Text>
            </View>
            <View className="items-end">
              <View className="bg-white/20 px-3 py-1.5 rounded-full mb-1">
                <Text className="text-white text-xs font-bold">
                  {eligibleCount}/{totalCount} Môn đủ điều kiện
                </Text>
              </View>
              <Text className="text-white/70 text-[10px]">Quy chế học vụ IUH</Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      {isLoading ? (
        <View className="px-5 py-4 space-y-3">
          <Skeleton height={110} borderRadius={16} className="mb-3" />
          <Skeleton height={110} borderRadius={16} className="mb-3" />
          <Skeleton height={110} borderRadius={16} className="mb-3" />
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.classGroup.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              colors={['#0055c9']}
            />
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

            const scoreColorClass =
              item.scoreDisplay >= 8.0
                ? 'text-iuh-500'
                : item.scoreDisplay >= 5.0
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
                  <View className="items-end">
                    <Text className={`text-2xl font-extrabold ${scoreColorClass}`}>
                      {item.scoreDisplay.toFixed(1)}
                    </Text>
                    <Text className="text-[10px] text-figma-muted font-medium">Thang 10</Text>
                  </View>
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
