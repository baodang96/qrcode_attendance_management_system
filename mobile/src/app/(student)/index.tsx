import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Button, Skeleton, Modal } from '@/components/ui';
import { MobileScheduleView } from '@/components/schedule/MobileScheduleView';
import { useAuth } from '@/hooks/useAuth';
import { useStudentDashboardQuery } from '@/hooks/queries/useStudentDashboardQuery';
import { useNotificationStore } from '@/stores/notificationStore';
import { CourseLessonDto, StudentMyRiskItemDto } from '@/types';
import { aiAnalyticsService } from '@/services/aiAnalyticsService';

export default function StudentDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, isLoading, refetch, isRefetching } = useStudentDashboardQuery();
  const unreadNotiCount = useNotificationStore((state) => state.unreadCount);

  const [selectedLesson, setSelectedLesson] = useState<CourseLessonDto | null>(null);
  const [aiRisks, setAiRisks] = useState<StudentMyRiskItemDto[]>([]);

  const fetchAiRisks = () => {
    aiAnalyticsService
      .getMyRiskPredictions()
      .then((list) => setAiRisks((list || []).filter((r) => r.riskLevel === 'HIGH' || r.riskLevel === 'MEDIUM')))
      .catch(() => setAiRisks([]));
  };

  useEffect(() => {
    fetchAiRisks();
  }, []);

  const activeSessionsForStudent = (data?.classDetails || []).flatMap((cd) => {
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
            onRefresh={() => {
              refetch();
              fetchAiRisks();
              useNotificationStore.getState().fetchUnreadCount();
            }}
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
              onPress={() => router.push('/(student)/ai-assistant' as any)}
              className="w-11 h-11 rounded-full bg-blue-50 items-center justify-center shadow-sm border border-blue-100 mr-2"
              accessibilityLabel="Mở Trợ lý AI"
            >
              <Ionicons name="sparkles" size={21} color="#0055c9" />
            </TouchableOpacity>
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

        {/* AI Early Exam-Ban Risk Warning Banner */}
        {aiRisks.length > 0 && (
          <View className="mb-4 bg-white rounded-2xl p-4 border border-amber-200 shadow-sm">
            <View className="flex-row items-center mb-2">
              <Ionicons name="warning" size={18} color="#d97706" />
              <Text className="text-xs font-extrabold text-amber-800 uppercase ml-1.5">
                Cảnh báo sớm từ AI (Nguy cơ cấm thi)
              </Text>
            </View>
            {aiRisks.slice(0, 2).map((risk) => (
              <View
                key={risk.courseId}
                className={`p-3 rounded-xl mb-1.5 border ${
                  risk.riskLevel === 'HIGH'
                    ? 'bg-red-50 border-red-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-bold text-figma-navy flex-1 mr-2" numberOfLines={1}>
                    {risk.subjectName || risk.courseName}
                  </Text>
                  <Text
                    className={`text-xs font-extrabold ${
                      risk.riskLevel === 'HIGH' ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {risk.riskPercent.toFixed(0)}% nguy cơ
                  </Text>
                </View>
                {risk.reasons && risk.reasons.length > 0 && (
                  <Text className="text-[11px] text-slate-600 mt-1" numberOfLines={2}>
                    • {risk.reasons[0]}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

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
            marginBottom: 14,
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

        {/* Quick access to Attendance Scores */}
        <TouchableOpacity
          onPress={() => router.push('/(student)/scores' as any)}
          activeOpacity={0.8}
          className="bg-white rounded-2xl p-3.5 mb-5 border border-gray-100 flex-row items-center justify-between shadow-sm"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-10 h-10 rounded-xl bg-iuh-50 items-center justify-center mr-3 border border-iuh-100">
              <Ionicons name="ribbon" size={20} color="#0055c9" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-extrabold text-figma-navy">
                Điểm chuyên cần các lớp
              </Text>
              <Text className="text-[11px] text-figma-muted mt-0.5">
                Xem điểm tổng kết, chi tiết cộng/trừ từng buổi và điều kiện dự thi
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#0055c9" />
        </TouchableOpacity>

        {/* Loading state skeleton or Student Schedule View (Day / Week / Month) */}
        {isLoading ? (
          <View className="space-y-4 mb-6">
            <Skeleton height={90} borderRadius={16} className="mb-3" />
            <Skeleton height={180} borderRadius={16} className="mb-3" />
          </View>
        ) : (
          <MobileScheduleView
            role="STUDENT"
            lessons={data?.scheduleLessons || []}
            onLessonPress={(lesson) => setSelectedLesson(lesson)}
          />
        )}
      </ScrollView>

      {/* Lesson Detail Modal */}
      <Modal
        visible={!!selectedLesson}
        onClose={() => setSelectedLesson(null)}
        title="Chi tiết buổi học"
      >
        {selectedLesson && (
          <View>
            <Text className="text-base font-extrabold text-figma-navy mb-1">
              {selectedLesson.courseCode ? `${selectedLesson.courseCode} - ` : ''}
              {selectedLesson.subjectName || selectedLesson.courseName}
            </Text>
            <Text className="text-xs text-figma-muted mb-3">
              Lớp: {selectedLesson.courseName} • Buổi {selectedLesson.lessonOrder}
            </Text>

            <View className="bg-iuh-50 p-3.5 rounded-2xl border border-iuh-200 mb-3.5 space-y-1.5">
              <View className="flex-row justify-between">
                <Text className="text-xs text-figma-subtext">Ngày học:</Text>
                <Text className="text-xs font-bold text-figma-navy">
                  {selectedLesson.lessonDate.split('-').reverse().join('/')}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-xs text-figma-subtext">Tiết học:</Text>
                <Text className="text-xs font-bold text-[#0055c9]">
                  Tiết {selectedLesson.startPeriod} – {selectedLesson.endPeriod} ({selectedLesson.startTime} – {selectedLesson.endTime})
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-xs text-figma-subtext">Giảng viên:</Text>
                <Text className="text-xs font-bold text-figma-navy">
                  {selectedLesson.lecturerName || 'Giảng viên IUH'}
                </Text>
              </View>
            </View>

            {(selectedLesson.sessionStatus === 'ACTIVE' || selectedLesson.sessionStatus === 'REOPENED') &&
            selectedLesson.myAttendanceStatus !== 'VERIFIED' ? (
              <Button
                title="Quét QR Điểm Danh Ngay"
                variant="primary"
                size="lg"
                fullWidth
                icon={<Ionicons name="qr-code" size={16} color="#ffffff" />}
                onPress={() => {
                  setSelectedLesson(null);
                  router.push('/(student)/scan' as any);
                }}
              />
            ) : (
              <Button
                title="Đóng"
                variant="outline"
                size="md"
                fullWidth
                onPress={() => setSelectedLesson(null)}
              />
            )}
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}
