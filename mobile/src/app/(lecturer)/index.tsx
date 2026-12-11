import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import Toast from 'react-native-toast-message';
import { Card, Badge, Button, Skeleton, Modal } from '@/components/ui';
import { MobileScheduleView } from '@/components/schedule/MobileScheduleView';
import { useAuth } from '@/hooks/useAuth';
import { useLecturerDashboardQuery } from '@/hooks/queries/useLecturerDashboardQuery';
import { useCreateSessionMutation } from '@/hooks/mutations/useCreateSessionMutation';
import { generatePinFromToken } from '@/services/api';
import { CourseLessonDto } from '@/types';

import { useNotificationStore } from '@/stores/notificationStore';

export default function LecturerDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, isLoading, refetch, isRefetching } = useLecturerDashboardQuery();
  const createMutation = useCreateSessionMutation();
  const unreadNotiCount = useNotificationStore((state) => state.unreadCount);

  const [selectedLesson, setSelectedLesson] = useState<CourseLessonDto | null>(null);
  const [duration, setDuration] = useState<number>(10);
  const [enableGeofencing, setEnableGeofencing] = useState<boolean>(true);
  const [maxRadius, setMaxRadius] = useState<number>(100);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gettingLocation, setGettingLocation] = useState<boolean>(false);

  const fetchLocation = async () => {
    setGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setGpsCoords({
          lat: Number(loc.coords.latitude.toFixed(6)),
          lng: Number(loc.coords.longitude.toFixed(6)),
        });
      } else {
        setGpsCoords({ lat: 10.822159, lng: 106.687497 });
      }
    } catch {
      setGpsCoords({ lat: 10.822159, lng: 106.687497 });
    } finally {
      setGettingLocation(false);
    }
  };

  const handleLessonPress = (lesson: CourseLessonDto) => {
    setSelectedLesson(lesson);
    setDuration(10);
    if (lesson.canCreateQr && enableGeofencing && !gpsCoords) {
      fetchLocation();
    }
  };

  const handleConfirmCreateSession = async () => {
    if (!selectedLesson?.courseId) return;
    try {
      const newSession = await createMutation.mutateAsync({
        classGroupId: String(selectedLesson.courseId),
        durationMinutes: duration,
        latitude: enableGeofencing && gpsCoords ? gpsCoords.lat : undefined,
        longitude: enableGeofencing && gpsCoords ? gpsCoords.lng : undefined,
        maxRadiusMeters: enableGeofencing ? maxRadius : undefined,
      });
      setSelectedLesson(null);
      refetch();
      router.push({
        pathname: '/(lecturer)/sessions' as any,
        params: { autoOpenSessionId: String(newSession.id) },
      });
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể tạo phiên điểm danh',
        text2: error?.response?.data?.message || 'Vui lòng kiểm tra lại khung giờ buổi học.',
      });
    }
  };

  const activeSession = data?.activeSessions && data.activeSessions.length > 0 ? data.activeSessions[0] : null;

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView
        className="flex-1 px-5 pt-4 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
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
              {user?.name || 'ThS. Nguyễn Văn Giảng'}
            </Text>
          </View>
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => router.push('/(lecturer)/ai-assistant' as any)}
              className="w-11 h-11 rounded-full bg-blue-50 items-center justify-center shadow-sm border border-blue-100 mr-2"
              accessibilityLabel="Mở Trợ lý AI"
            >
              <Ionicons name="sparkles" size={21} color="#0055c9" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(lecturer)/notifications' as any)}
              className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100 mr-2 relative"
            >
              <Ionicons name="notifications-outline" size={22} color="#0055c9" />
              {unreadNotiCount > 0 && (
                <View className="absolute top-2 right-2 bg-red-500 rounded-full w-2.5 h-2.5 border-2 border-white" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(lecturer)/profile' as any)}
              className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
            >
              <Ionicons name="school" size={22} color="#0055c9" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Session Alert (If any) */}
        {activeSession ? (
          <Card className="bg-emerald-600 p-5 rounded-3xl mb-5 shadow-lg shadow-emerald-600/30">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center">
                <View className="w-2.5 h-2.5 rounded-full bg-white mr-2" />
                <Text className="text-white text-xs font-bold uppercase tracking-wider">
                  Phiên đang diễn ra
                </Text>
              </View>
              <Badge label="Đang mở" variant="present" size="sm" className="bg-white/20 border-white/30" />
            </View>

            <Text className="text-white text-xl font-bold mb-1">
              {activeSession.classGroupName} - {activeSession.courseName}
            </Text>
            <Text className="text-white/80 text-xs mb-4">
              Đã điểm danh: {activeSession.attendanceCount}/{activeSession.enrolledCount ?? 0} SV • PIN: {generatePinFromToken(activeSession.qrToken)}
            </Text>

            <View className="flex-row space-x-2">
              <Button
                title="Mở màn hình chiếu QR"
                variant="secondary"
                size="sm"
                className="flex-1 mr-1"
                icon={<Ionicons name="qr-code" size={15} color="#00419e" />}
                onPress={() => router.push('/(lecturer)/sessions' as any)}
              />
              <Button
                title="DS Điểm danh"
                variant="outline"
                size="sm"
                className="flex-1 ml-1 bg-white/10 border-white/30"
                style={{ borderColor: 'rgba(255,255,255,0.4)' }}
                icon={<Ionicons name="list" size={15} color="#ffffff" />}
                onPress={() =>
                  router.push(`/(lecturer)/sessions/${activeSession.id}/attendance` as any)
                }
              />
            </View>
          </Card>
        ) : (
          /* Quick Session Start Banner */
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
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
                    Điểm danh lớp học
                  </Text>
                  <Text style={{ color: '#ffffff', fontSize: 20, fontWeight: '800', marginBottom: 4 }}>
                    Tạo phiên điểm danh mới
                  </Text>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 12, marginBottom: 14 }}>
                    Chiếu mã QR và nhận diện sinh viên quét vào lớp tức thì
                  </Text>
                  <Button
                    title="Tạo phiên ngay"
                    variant="secondary"
                    size="sm"
                    icon={<Ionicons name="add-circle" size={16} color="#00419e" />}
                    onPress={() => router.push('/(lecturer)/sessions' as any)}
                  />
                </View>
                <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.2)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="qr-code" size={32} color="#ffffff" />
                </View>
              </View>
            </LinearGradient>
          </View>
        )}

        {/* Lecturer Weekly / Daily / Monthly Schedule */}
        {isLoading ? (
          <View className="space-y-3 mb-6">
            <Skeleton height={80} borderRadius={16} className="mb-2" />
            <Skeleton height={160} borderRadius={16} className="mb-2" />
          </View>
        ) : (
          <MobileScheduleView
            role="LECTURER"
            lessons={data?.scheduleLessons || []}
            onLessonPress={handleLessonPress}
          />
        )}
      </ScrollView>

      {/* Modal hỏi tạo phiên / xem chi tiết khi ấn vào buổi dạy trên lịch */}
      <Modal
        visible={!!selectedLesson}
        onClose={() => setSelectedLesson(null)}
        title="Chi tiết buổi giảng dạy"
      >
        {selectedLesson && (
          <View>
            <Text className="text-base font-extrabold text-figma-navy mb-0.5">
              {selectedLesson.courseCode ? `${selectedLesson.courseCode} - ` : ''}
              {selectedLesson.subjectName || selectedLesson.courseName}
            </Text>
            <Text className="text-xs text-figma-muted mb-3">
              Lớp: {selectedLesson.courseName} • Buổi {selectedLesson.lessonOrder}
            </Text>

            <View className="bg-iuh-50 p-3.5 rounded-2xl border border-iuh-200 mb-3.5 space-y-1">
              <View className="flex-row justify-between">
                <Text className="text-xs text-figma-subtext">Ngày dạy:</Text>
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
            </View>

            {selectedLesson.canCreateQr ? (
              <View>
                <View className="bg-emerald-50 p-3.5 rounded-2xl border border-emerald-200 mb-3.5">
                  <Text className="text-xs font-extrabold text-emerald-900 mb-1">
                    📲 Bạn có muốn tạo phiên điểm danh QR cho buổi học này không?
                  </Text>
                  <Text className="text-[11px] text-emerald-800 leading-4">
                    Buổi học đang diễn ra đúng khung giờ quy định. Nhấn xác nhận để mở mã QR cho sinh viên quét ngay.
                  </Text>
                </View>

                <Text className="text-xs font-bold text-figma-navy mb-1.5">
                  Thời gian hiệu lực mã QR:
                </Text>
                <View className="flex-row mb-3.5">
                  {[5, 10, 15, 30].map((mins) => (
                    <TouchableOpacity
                      key={mins}
                      onPress={() => setDuration(mins)}
                      className={`flex-1 py-2 rounded-xl items-center border mx-0.5 ${
                        duration === mins
                          ? 'bg-iuh-500 border-iuh-500'
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          duration === mins ? 'text-white' : 'text-figma-subtext'
                        }`}
                      >
                        {mins}p
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View className="mb-4 p-3 bg-gray-50 rounded-2xl border border-gray-200">
                  <View className="flex-row items-center justify-between mb-1">
                    <Text className="text-xs font-bold text-figma-navy">
                      Định vị GPS ({maxRadius}m)
                    </Text>
                    <Switch
                      value={enableGeofencing}
                      onValueChange={(val) => {
                        setEnableGeofencing(val);
                        if (val && !gpsCoords) fetchLocation();
                      }}
                      trackColor={{ false: '#cbd5e1', true: '#0055c9' }}
                      thumbColor="#ffffff"
                    />
                  </View>
                  {enableGeofencing && (
                    <View className="mt-1.5">
                      <View className="flex-row mb-2">
                        {[50, 100, 200, 500].map((r) => (
                          <TouchableOpacity
                            key={r}
                            onPress={() => setMaxRadius(r)}
                            className={`flex-1 py-1 rounded-lg items-center border mx-0.5 ${
                              maxRadius === r
                                ? 'bg-iuh-500 border-iuh-500'
                                : 'bg-white border-gray-200'
                            }`}
                          >
                            <Text
                              className={`text-[11px] font-bold ${
                                maxRadius === r ? 'text-white' : 'text-figma-subtext'
                              }`}
                            >
                              {r}m
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <View className="flex-row items-center justify-between">
                        <Text className="text-[10px] text-figma-muted">
                          {gettingLocation
                            ? 'Đang lấy tọa độ GPS...'
                            : gpsCoords
                            ? `${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)}`
                            : 'Chưa có GPS'}
                        </Text>
                        <TouchableOpacity onPress={fetchLocation} disabled={gettingLocation}>
                          <Text className="text-[11px] font-bold text-[#0055c9]">
                            {gettingLocation ? '...' : 'Lấy lại GPS'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>

                <View className="flex-row">
                  <Button
                    title="Để sau"
                    variant="outline"
                    size="md"
                    className="flex-1 mr-1.5"
                    onPress={() => setSelectedLesson(null)}
                  />
                  <Button
                    title="Tạo phiên QR"
                    variant="primary"
                    size="md"
                    className="flex-1 ml-1.5"
                    loading={createMutation.isPending}
                    onPress={handleConfirmCreateSession}
                  />
                </View>
              </View>
            ) : selectedLesson.sessionId ? (
              <View>
                <View className="bg-blue-50 p-3.5 rounded-2xl border border-blue-200 mb-3.5">
                  <Text className="text-xs font-extrabold text-figma-navy mb-1">
                    {selectedLesson.sessionStatus === 'ACTIVE' || selectedLesson.sessionStatus === 'REOPENED'
                      ? 'Phiên điểm danh đang mở'
                      : selectedLesson.canReopen
                      ? 'Phiên hết hạn — Có thể gia hạn 1 lần'
                      : 'Buổi học đã có phiên điểm danh'}
                  </Text>
                  <Text className="text-[11px] text-figma-subtext">
                    Đã điểm danh: {selectedLesson.attendanceCount ?? 0}/{selectedLesson.enrolledCount ?? 0} sinh viên.
                  </Text>
                </View>

                {(selectedLesson.sessionStatus === 'ACTIVE' || selectedLesson.sessionStatus === 'REOPENED') && (
                  <Button
                    title="Mở màn hình chiếu QR"
                    variant="primary"
                    size="md"
                    fullWidth
                    className="mb-2"
                    icon={<Ionicons name="qr-code" size={16} color="#ffffff" />}
                    onPress={() => {
                      const sid = String(selectedLesson.sessionId);
                      setSelectedLesson(null);
                      router.push({
                        pathname: '/(lecturer)/sessions' as any,
                        params: { autoOpenSessionId: sid },
                      });
                    }}
                  />
                )}

                {selectedLesson.canReopen && (
                  <Button
                    title="Gia hạn cho SV đi trễ"
                    variant="primary"
                    size="md"
                    fullWidth
                    className="mb-2"
                    style={{ backgroundColor: '#d97706' }}
                    icon={<Ionicons name="refresh" size={16} color="#ffffff" />}
                    onPress={() => {
                      const sid = String(selectedLesson.sessionId);
                      setSelectedLesson(null);
                      router.push({
                        pathname: '/(lecturer)/sessions' as any,
                        params: { autoReopenSessionId: sid },
                      });
                    }}
                  />
                )}

                <Button
                  title="Xem danh sách điểm danh"
                  variant="outline"
                  size="md"
                  fullWidth
                  icon={<Ionicons name="list" size={16} color="#0055c9" />}
                  onPress={() => {
                    const sid = String(selectedLesson.sessionId);
                    setSelectedLesson(null);
                    router.push(`/(lecturer)/sessions/${sid}/attendance` as any);
                  }}
                />
              </View>
            ) : (
              <View>
                <View className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 mb-3.5">
                  <Text className="text-xs font-extrabold text-amber-900 mb-1">
                    {selectedLesson.status === 'UPCOMING'
                      ? 'Chưa tới giờ tạo mã QR'
                      : 'Đã qua khung giờ buổi học'}
                  </Text>
                  <Text className="text-[11px] text-amber-800 leading-4">
                    Chỉ có thể tạo mã QR trong khung giờ quy định ({selectedLesson.startTime} – {selectedLesson.endTime} ngày{' '}
                    {selectedLesson.lessonDate.split('-').reverse().join('/')}).
                  </Text>
                </View>

                <Button
                  title="Xem danh sách sinh viên lớp"
                  variant="outline"
                  size="md"
                  fullWidth
                  onPress={() => {
                    const cid = String(selectedLesson.courseId);
                    setSelectedLesson(null);
                    router.push(`/(lecturer)/classes/${cid}/students` as any);
                  }}
                />
              </View>
            )}
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}
