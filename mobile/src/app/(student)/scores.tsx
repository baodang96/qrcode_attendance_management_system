import React from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Điểm chuyên cần
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Điểm số chuyên cần tích lũy và điều kiện dự thi từng học phần
        </Text>

        {/* Quick Summary Banner */}
        <Card className="bg-iuh-500 p-4 rounded-2xl mb-3 shadow-sm">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-white/80 text-xs font-semibold uppercase">
                Điểm trung bình chuyên cần
              </Text>
              <Text className="text-white text-3xl font-extrabold mt-0.5">
                {avgScore} <Text className="text-sm font-normal text-white/80">/ 10</Text>
              </Text>
            </View>
            <View className="items-end">
              <View className="bg-white/20 px-3 py-1 rounded-full mb-1">
                <Text className="text-white text-xs font-bold">
                  {eligibleCount}/{totalCount} Môn đủ điều kiện
                </Text>
              </View>
              <Text className="text-white/70 text-[10px]">Quy chế học vụ IUH</Text>
            </View>
          </View>
        </Card>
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
                <Ionicons name="alert-circle" size={16} color="#f59e0b" className="mr-1.5" />
                <Text className="text-xs font-bold text-amber-800 ml-1">
                  Quy định cấm thi chuyên cần IUH:
                </Text>
              </View>
              <Text className="text-[11px] text-amber-700 leading-4">
                Sinh viên vắng quá 20% tổng số tiết học phần theo quy chế đào tạo sẽ bị cấm thi kết thúc môn. Hãy đảm bảo tỷ lệ có mặt luôn từ 80% trở lên.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isGood = item.isEligible;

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
                    <Text
                      className={`text-2xl font-extrabold ${
                        item.scoreDisplay >= 8.0
                          ? 'text-iuh-600'
                          : item.scoreDisplay >= 5.0
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {item.scoreDisplay.toFixed(1)}
                    </Text>
                    <Text className="text-[10px] text-figma-muted">Thang 10</Text>
                  </View>
                </View>

                {/* Progress bar */}
                <View className="my-2">
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-xs text-figma-subtext">
                      Đã tham gia: {item.attendedSessions}/{item.totalSessions} buổi
                    </Text>
                    <Text
                      className={`text-xs font-bold ${
                        isGood ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {item.attendancePercent}%
                    </Text>
                  </View>
                  <View className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <View
                      className={`h-full rounded-full ${
                        isGood ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, item.attendancePercent)}%` }}
                    />
                  </View>
                </View>

                <View className="mt-2 pt-2.5 border-t border-gray-100 flex-row justify-between items-center">
                  <Badge
                    label={isGood ? 'Đạt chuẩn dự thi' : 'Nguy cơ cấm thi'}
                    variant={isGood ? 'present' : 'absent'}
                    size="sm"
                  />
                  <Text className="text-[11px] text-figma-muted">
                    {isGood ? 'Được dự thi cuối kỳ' : 'Vắng quá quy định'}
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
