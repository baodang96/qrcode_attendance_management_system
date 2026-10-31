import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, StatsCard, Badge, Button, Skeleton } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useLecturerDashboardQuery } from '@/hooks/queries/useLecturerDashboardQuery';
import { generatePinFromToken } from '@/services/api';

import { useNotificationStore } from '@/stores/notificationStore';

export default function LecturerDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, isLoading, refetch, isRefetching } = useLecturerDashboardQuery();
  const unreadNotiCount = useNotificationStore((state) => state.unreadCount);

  const activeSession = data?.activeSessions && data.activeSessions.length > 0 ? data.activeSessions[0] : null;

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
              {user?.name || 'ThS. Nguyễn Văn Giảng'}
            </Text>
          </View>
          <View className="flex-row items-center">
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

        {/* Stats Row */}
        <Text className="text-base font-bold text-figma-navy mb-3">
          Tổng quan giảng dạy
        </Text>
        {isLoading ? (
          <View className="space-y-3 mb-6">
            <Skeleton height={80} borderRadius={16} className="mb-2" />
          </View>
        ) : (
          <View className="flex-row space-x-3 mb-5">
            <View className="flex-1 mr-1.5">
              <StatsCard
                label="Lớp học phần"
                value={data?.totalClasses ?? 0}
                color="primary"
                icon={<Ionicons name="book" size={20} color="#0055c9" />}
              />
            </View>
            <View className="flex-1 ml-1.5">
              <StatsCard
                label="Tổng sinh viên"
                value={data?.totalStudents ?? 0}
                color="accent"
                icon={<Ionicons name="people" size={20} color="#10b981" />}
              />
            </View>
          </View>
        )}

        {/* Recent Sessions */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-base font-bold text-figma-navy">
            Phiên điểm danh gần đây
          </Text>
          <TouchableOpacity onPress={() => router.push('/(lecturer)/sessions' as any)}>
            <Text className="text-xs font-semibold text-iuh-500">Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        <Card className="p-4 mb-6">
          {(data?.recentSessions || []).map((session, idx) => {
            const isActive = session.status === 'ACTIVE';

            return (
              <TouchableOpacity
                key={session.id}
                onPress={() =>
                  router.push(`/(lecturer)/sessions/${session.id}/attendance` as any)
                }
                className={`py-3 ${idx > 0 ? 'border-t border-gray-100' : ''}`}
              >
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-sm font-bold text-figma-navy">
                    {session.classGroupName} - {session.courseName}
                  </Text>
                  <Badge
                    label={isActive ? 'Đang mở' : 'Đã kết thúc'}
                    variant={isActive ? 'present' : 'default'}
                    size="sm"
                  />
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs text-figma-muted">
                    {new Date(session.startedAt).toLocaleDateString('vi-VN')} • Có mặt: {session.attendanceCount}/{session.enrolledCount ?? 0} SV
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color="#94a3b8" />
                </View>
              </TouchableOpacity>
            );
          })}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
