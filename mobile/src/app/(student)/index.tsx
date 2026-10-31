import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BarChart } from 'react-native-gifted-charts';
import { Card, StatsCard, Badge, Button, Skeleton } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useStudentDashboardQuery } from '@/hooks/queries/useStudentDashboardQuery';
import { useNotificationStore } from '@/stores/notificationStore';
import { apiService } from '@/services/api';
import { SemesterDto } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function StudentDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, isLoading, refetch, isRefetching } = useStudentDashboardQuery();
  const unreadNotiCount = useNotificationStore((state) => state.unreadCount);

  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('');

  useEffect(() => {
    apiService
      .getSemesters()
      .then((sems) => {
        setSemestersList(sems);
      })
      .catch((err) => {
        console.log('Error fetching semesters in mobile student dashboard:', err);
      });
  }, []);

  // Chỉ nạp học kỳ mà bản thân sinh viên có dữ liệu học phần và đã/đang diễn ra
  const semesters = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const listFromClasses = (data?.classDetails || [])
      .map((cd) => cd.classGroup.semester)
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

  // Tự động chọn học kỳ hiện tại nếu sinh viên có môn, nếu không chọn học kỳ mới nhất (phần tử đầu tiên)
  useEffect(() => {
    if (semesters.length > 0 && !selectedSemester) {
      const current = semestersList.find((s) => s.isCurrent);
      if (current && semesters.includes(current.name)) {
        setSelectedSemester(current.name);
      } else {
        setSelectedSemester(semesters[0]);
      }
    }
  }, [semesters, semestersList]);

  // Lọc danh sách lớp học phần theo học kỳ đã chọn
  const filteredClassDetails = useMemo(() => {
    if (!selectedSemester || selectedSemester === 'Tất cả') {
      return data?.classDetails || [];
    }
    return (data?.classDetails || []).filter(
      (cd) => cd.classGroup.semester === selectedSemester
    );
  }, [data, selectedSemester]);

  // Tính toán lại các chỉ số thống kê theo học kỳ được lọc
  const semesterAttended = useMemo(
    () => filteredClassDetails.reduce((sum, cd) => sum + cd.attendedCount, 0),
    [filteredClassDetails]
  );
  const semesterMissed = useMemo(
    () => filteredClassDetails.reduce((sum, cd) => sum + cd.missedCount, 0),
    [filteredClassDetails]
  );
  const semesterTotalSessions = useMemo(
    () => filteredClassDetails.reduce((sum, cd) => sum + cd.totalSessions, 0),
    [filteredClassDetails]
  );
  const semesterOverallPercent = useMemo(
    () => (semesterTotalSessions > 0 ? Math.round((semesterAttended / semesterTotalSessions) * 100) : 100),
    [semesterTotalSessions, semesterAttended]
  );
  const semesterWarningCount = useMemo(
    () => filteredClassDetails.filter((cd) => cd.riskStatus !== 'SAFE').length,
    [filteredClassDetails]
  );

  const getRiskBadge = (status: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED') => {
    switch (status) {
      case 'SAFE':
        return { label: 'Đạt chuẩn', variant: 'present' as const };
      case 'WARNING':
        return { label: 'Nguy cơ cấm thi', variant: 'late' as const };
      case 'ELIGIBLE_BAN':
        return { label: 'Đủ điều kiện cấm thi', variant: 'absent' as const };
      case 'EXAM_BANNED':
        return { label: 'Đã cấm thi', variant: 'absent' as const };
    }
  };

  // Build chart data from filtered courses
  const chartData = filteredClassDetails.map((cd) => ({
    value: cd.attendancePercent,
    label: cd.classGroup.courseCode || cd.classGroup.name.slice(0, 6),
    frontColor: cd.attendancePercent >= 80 ? '#0055c9' : '#ba1a1a',
    topLabelComponent: () => (
      <Text className="text-[10px] font-bold text-figma-navy">
        {cd.attendancePercent}%
      </Text>
    ),
  }));

  const activeSessionsForStudent = filteredClassDetails.flatMap((cd) => {
    return (cd.sessions || [])
      .filter((s) => s.status === 'ACTIVE')
      .map((s) => ({
        session: s,
        classGroup: cd.classGroup,
        hasAttended: (cd.myRecords || []).some(
          (r) => r.sessionId === s.id && r.verificationStatus === 'VERIFIED'
        ),
      }))
      .filter((item) => !item.hasAttended);
  });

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
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => router.push('/(student)/notifications' as any)}
              className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100 mr-2 relative"
            >
              <Ionicons name="notifications-outline" size={22} color="#0055c9" />
              {unreadNotiCount > 0 && (
                <View className="absolute top-2 right-2 bg-red-500 rounded-full w-2.5 h-2.5 border-2 border-white" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(student)/profile' as any)}
              className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
            >
              <Ionicons name="person" size={22} color="#0055c9" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Live Session Alert Banner for Student */}
        {activeSessionsForStudent.length > 0 && (
          <View className="mb-4">
            {activeSessionsForStudent.map(({ session, classGroup }) => (
              <View
                key={session.id}
                style={{
                  borderRadius: 24,
                  overflow: 'hidden',
                  borderWidth: 2,
                  borderColor: '#10b981',
                  shadowColor: '#10b981',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.35,
                  shadowRadius: 10,
                  elevation: 5,
                  marginBottom: 12,
                }}
              >
                <LinearGradient
                  colors={['#059669', '#022448']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ padding: 18 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#34d399', marginRight: 8 }} />
                    <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      ĐANG CÓ PHIÊN ĐIỂM DANH MỞ (LIVE)
                    </Text>
                    {session.geofencingEnabled && (
                      <View style={{ marginLeft: 'auto', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                        <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '700' }}>
                          GPS ({session.maxRadiusMeters || 100}m)
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '900', marginBottom: 2 }}>
                    {classGroup.name} - {classGroup.courseName}
                  </Text>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 12, marginBottom: 14 }}>
                    GV: {classGroup.lecturerName} • Bắt đầu lúc {new Date(session.startedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </Text>

                  <Button
                    title="Quét QR Điểm Danh Ngay"
                    variant="secondary"
                    size="md"
                    icon={<Ionicons name="camera" size={18} color="#065f46" />}
                    onPress={() => router.push('/(student)/scan' as any)}
                  />
                </LinearGradient>
              </View>
            ))}
          </View>
        )}

        {/* Quick QR Check-in Banner with LinearGradient */}
        <View
          style={{
            borderRadius: 24,
            overflow: 'hidden',
            marginBottom: 20,
            shadowColor: '#0055c9',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 12,
            elevation: 4,
          }}
        >
          <LinearGradient
            colors={['#0055c9', '#022448']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 20, paddingBottom: 22, minHeight: 150 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#34d399', marginRight: 8 }} />
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Điểm danh thông minh
                  </Text>
                </View>
                <Text style={{ color: '#ffffff', fontSize: 20, fontWeight: '800', marginBottom: 4 }}>
                  Quét mã QR trong lớp
                </Text>
                <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 12, marginBottom: 14 }}>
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
              <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.2)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="camera" size={32} color="#ffffff" />
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* Loading state skeleton */}
        {isLoading ? (
          <View className="space-y-4 mb-6">
            <Skeleton height={90} borderRadius={16} className="mb-3" />
            <Skeleton height={180} borderRadius={16} className="mb-3" />
          </View>
        ) : (
          <>
            {/* Semester Filter Pills */}
            {semesters.length > 0 && (
              <View className="mb-4">
                <Text className="text-xs font-bold text-figma-muted uppercase tracking-wider mb-2">
                  Chọn học kỳ
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
                  {['Tất cả', ...semesters].map((sem) => {
                    const isCurrent = sem !== 'Tất cả' && semestersList.find((s) => s.name === sem)?.isCurrent;
                    const isSelected = (selectedSemester || 'Tất cả') === sem;
                    return (
                      <TouchableOpacity
                        key={sem}
                        onPress={() => setSelectedSemester(sem)}
                        className={`px-3 py-1 rounded-full mr-2 border flex-row items-center ${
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

            {/* Overview Stats Row */}
            <Text className="text-base font-bold text-figma-navy mb-3">
              Chỉ số chuyên cần học kỳ {selectedSemester && selectedSemester !== 'Tất cả' ? `(${selectedSemester})` : ''}
            </Text>
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              <View style={{ flex: 1 }}>
                <StatsCard
                  label="Tổng buổi có mặt"
                  value={semesterAttended}
                  color="accent"
                  trend={`${semesterOverallPercent}%`}
                  trendUp={true}
                  icon={<Ionicons name="checkmark-done" size={20} color="#10b981" />}
                />
              </View>
              <View style={{ flex: 1 }}>
                <StatsCard
                  label="Vắng mặt"
                  value={semesterMissed}
                  color={semesterMissed > 3 ? 'danger' : 'warning'}
                  trend={semesterWarningCount ? `${semesterWarningCount} môn cảnh báo` : 'An toàn'}
                  trendUp={semesterWarningCount === 0}
                  icon={<Ionicons name="warning" size={20} color={semesterMissed > 3 ? '#ba1a1a' : '#f59e0b'} />}
                />
              </View>
            </View>

            {/* Attendance Chart Card */}
            {chartData.length > 0 && (
              <Card className="p-4 mb-5 overflow-hidden">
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

                <View className="items-center py-2 overflow-hidden">
                  <BarChart
                    data={chartData}
                    barWidth={36}
                    spacing={30}
                    roundedTop
                    roundedBottom
                    hideRules
                    xAxisThickness={1}
                    yAxisThickness={0}
                    xAxisColor="#e2e8f0"
                    yAxisTextStyle={{ color: '#94a3b8', fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: '#43474e', fontSize: 10, fontWeight: '600' }}
                    maxValue={100}
                    noOfSections={4}
                    height={130}
                    width={SCREEN_WIDTH - 100}
                  />
                </View>
              </Card>
            )}

            {/* Enrolled Classes List */}
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-base font-bold text-figma-navy">
                Lớp học phần của bạn ({filteredClassDetails.length})
              </Text>
              <TouchableOpacity onPress={() => router.push('/(student)/scores' as any)}>
                <Text className="text-xs font-semibold text-iuh-500">Xem điểm số</Text>
              </TouchableOpacity>
            </View>

            <View className="mb-5">
              {filteredClassDetails.length === 0 ? (
                <Card className="p-6 items-center justify-center">
                  <Text className="text-xs text-figma-muted text-center font-medium">
                    Không có lớp học phần nào trong học kỳ này.
                  </Text>
                </Card>
              ) : (
                filteredClassDetails.map((item, idx) => {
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

                      {/* Progress Bar & Details */}
                      {(() => {
                        const safety = item.safetyPercent ?? 100;
                        return (
                          <View className="my-1.5">
                            <View className="flex-row justify-between mb-1">
                              <Text className="text-[11px] text-figma-subtext">
                                Điểm danh: {item.attendedCount}/{item.totalSessions} buổi • Vắng: {item.missedCount}/{item.courseTotalSessions || 15}
                              </Text>
                              <Text className="text-[11px] font-bold text-figma-navy">
                                {item.attendancePercent}% (An toàn: {safety}%)
                              </Text>
                            </View>
                            <View className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <View
                                className={`h-full rounded-full ${
                                  safety >= 85
                                    ? 'bg-emerald-500'
                                    : safety >= 80
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, safety))}%` }}
                              />
                            </View>
                          </View>
                        );
                      })()}
                    </Card>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
