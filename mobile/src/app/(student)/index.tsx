import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BarChart } from 'react-native-gifted-charts';
import { Card, StatsCard, Badge, Button, Skeleton } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useStudentDashboardQuery } from '@/hooks/queries/useStudentDashboardQuery';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function StudentDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, isLoading, refetch, isRefetching } = useStudentDashboardQuery();

  const getRiskBadge = (status: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED') => {
    switch (status) {
      case 'SAFE':
        return { label: 'Đạt chuẩn', variant: 'present' as const };
      case 'WARNING':
        return { label: 'Cảnh báo vắng', variant: 'late' as const };
      case 'ELIGIBLE_BAN':
        return { label: 'Nguy cơ cấm thi', variant: 'absent' as const };
      case 'EXAM_BANNED':
        return { label: 'Đã cấm thi', variant: 'absent' as const };
    }
  };

  // Build chart data from enrolled courses
  const chartData = (data?.classDetails || []).map((cd) => ({
    value: cd.attendancePercent,
    label: cd.classGroup.courseCode || cd.classGroup.name.slice(0, 6),
    frontColor: cd.attendancePercent >= 80 ? '#0055c9' : '#ba1a1a',
    topLabelComponent: () => (
      <Text className="text-[10px] font-bold text-figma-navy">
        {cd.attendancePercent}%
      </Text>
    ),
  }));

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView
        className="flex-1 px-5 pt-4 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            colors={['#0055c9']}
          />
        }
      >
        {/* Header */}
        <View className="flex-row items-center justify-between mb-5">
          <View>
            <Text className="text-sm font-medium text-figma-muted">Xin chào 👋</Text>
            <Text className="text-2xl font-extrabold text-figma-navy">
              {user?.name || 'Sinh Viên IUH'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(student)/profile' as any)}
            className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
          >
            <Ionicons name="person" size={22} color="#0055c9" />
          </TouchableOpacity>
        </View>

        {/* Quick QR Check-in Banner */}
        <Card className="bg-iuh-500 p-5 rounded-3xl mb-5 shadow-md shadow-iuh-500/20">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-4">
              <View className="flex-row items-center mb-1">
                <View className="w-2 h-2 rounded-full bg-emerald-400 mr-2" />
                <Text className="text-white/80 text-xs font-semibold uppercase tracking-wider">
                  Điểm danh thông minh
                </Text>
              </View>
              <Text className="text-white text-xl font-bold mb-1.5">
                Quét mã QR trong lớp
              </Text>
              <Text className="text-white/80 text-xs mb-3.5">
                Hỗ trợ Camera AI hoặc nhập mã PIN 6 số dự phòng
              </Text>
              <Button
                title="Mở máy quét ngay"
                variant="secondary"
                size="sm"
                icon={<Ionicons name="qr-code" size={16} color="#00419e" />}
                onPress={() => router.push('/(student)/scan' as any)}
              />
            </View>
            <View className="w-16 h-16 rounded-2xl bg-white/20 items-center justify-center">
              <Ionicons name="camera" size={32} color="#ffffff" />
            </View>
          </View>
        </Card>

        {/* Loading state skeleton */}
        {isLoading ? (
          <View className="space-y-4 mb-6">
            <Skeleton height={90} borderRadius={16} className="mb-3" />
            <Skeleton height={180} borderRadius={16} className="mb-3" />
          </View>
        ) : (
          <>
            {/* Overview Stats Row */}
            <Text className="text-base font-bold text-figma-navy mb-3">
              Chỉ số chuyên cần học kỳ
            </Text>
            <View className="flex-row space-x-3 mb-3">
              <View className="flex-1 mr-1.5">
                <StatsCard
                  label="Tổng buổi có mặt"
                  value={data?.totalAttended ?? 0}
                  color="accent"
                  trend={`${data?.overallPercent ?? 0}%`}
                  trendUp={true}
                  icon={<Ionicons name="checkmark-done" size={20} color="#10b981" />}
                />
              </View>
              <View className="flex-1 ml-1.5">
                <StatsCard
                  label="Vắng mặt"
                  value={data?.totalMissed ?? 0}
                  color={data && data.totalMissed > 3 ? 'danger' : 'warning'}
                  trend={data?.warningCount ? `${data.warningCount} môn cảnh báo` : 'An toàn'}
                  trendUp={data?.warningCount === 0}
                  icon={<Ionicons name="warning" size={20} color={data && data.totalMissed > 3 ? '#ba1a1a' : '#f59e0b'} />}
                />
              </View>
            </View>

            {/* Attendance Chart Card */}
            {chartData.length > 0 && (
              <Card className="p-4 mb-5">
                <View className="flex-row items-center justify-between mb-3">
                  <View>
                    <Text className="text-sm font-bold text-figma-navy">
                      Biểu đồ chuyên cần theo môn học
                    </Text>
                    <Text className="text-[11px] text-figma-muted">
                      Tỷ lệ có mặt (%) theo mã học phần
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    <View className="w-2.5 h-2.5 rounded-full bg-iuh-500 mr-1.5" />
                    <Text className="text-[11px] text-figma-muted">Chuẩn ≥ 80%</Text>
                  </View>
                </View>

                <View className="items-center py-2">
                  <BarChart
                    data={chartData}
                    barWidth={32}
                    spacing={24}
                    roundedTop
                    roundedBottom
                    hideRules
                    xAxisThickness={1}
                    yAxisThickness={0}
                    yAxisTextStyle={{ color: '#94a3b8', fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: '#43474e', fontSize: 10, fontWeight: '600' }}
                    maxValue={100}
                    noOfSections={4}
                    height={140}
                    width={SCREEN_WIDTH - 90}
                  />
                </View>
              </Card>
            )}

            {/* Enrolled Classes List */}
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-base font-bold text-figma-navy">
                Lớp học phần của bạn ({data?.classDetails.length || 0})
              </Text>
              <TouchableOpacity onPress={() => router.push('/(student)/scores' as any)}>
                <Text className="text-xs font-semibold text-iuh-500">Xem điểm số</Text>
              </TouchableOpacity>
            </View>

            <View className="mb-5">
              {(data?.classDetails || []).map((item, idx) => {
                const badge = getRiskBadge(item.riskStatus);
                return (
                  <Card key={idx} className="mb-2.5 p-3.5">
                    <View className="flex-row items-start justify-between mb-2">
                      <View className="flex-1 mr-2">
                        <Text className="text-sm font-bold text-figma-navy">
                          {item.classGroup.courseName}
                        </Text>
                        <Text className="text-xs text-figma-muted mt-0.5">
                          {item.classGroup.name} • {item.classGroup.lecturerName || 'Giảng viên IUH'}
                        </Text>
                      </View>
                      <Badge label={badge.label} variant={badge.variant} size="sm" />
                    </View>

                    {/* Progress Bar */}
                    <View className="my-1.5">
                      <View className="flex-row justify-between mb-1">
                        <Text className="text-[11px] text-figma-subtext">
                          Điểm danh: {item.attendedCount}/{item.totalSessions} buổi
                        </Text>
                        <Text className="text-[11px] font-bold text-figma-navy">
                          {item.attendancePercent}%
                        </Text>
                      </View>
                      <View className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <View
                          className={`h-full rounded-full ${
                            item.attendancePercent >= 80 ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                          style={{ width: `${item.attendancePercent}%` }}
                        />
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
