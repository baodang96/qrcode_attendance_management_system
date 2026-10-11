import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, StatsCard, Button, Badge } from '@/components/ui';
import { useAdminDashboardQuery } from '@/hooks/queries/useAdminDashboardQuery';
import { useAuth } from '@/hooks/useAuth';

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: stats, isLoading, refetch, isRefetching } = useAdminDashboardQuery();

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView
        className="flex-1 px-5 pt-4 pb-8"
        showsVerticalScrollIndicator={false}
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
            <View className="flex-row items-center">
              <Text className="text-xs font-bold text-figma-muted uppercase tracking-wider mr-1.5">
                Quản trị viên
              </Text>
              <Badge label="Root Admin" variant="present" size="sm" />
            </View>
            <Text className="text-2xl font-black text-figma-navy mt-1">
              {user?.name || 'Hệ thống IUH'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(admin)/profile' as any)}
            className="w-12 h-12 rounded-2xl bg-white items-center justify-center shadow-sm border border-gray-100"
          >
            <Ionicons name="shield-checkmark" size={24} color="#0055c9" />
          </TouchableOpacity>
        </View>

        {/* System Active Sessions Banner */}
        <View className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 mb-5 flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-10 h-10 rounded-2xl bg-emerald-50 items-center justify-center mr-3 border border-emerald-200">
              <View className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-extrabold text-figma-navy">
                Máy chủ IUH Smart Campus
              </Text>
              <Text className="text-[11px] text-figma-muted mt-0.5">
                {stats?.activeSessionsCount || 0} phiên điểm danh đang phát sóng mã QR
              </Text>
            </View>
          </View>
          <Badge label="Online" variant="present" size="sm" />
        </View>

        {/* System Stats Grid */}
        <Text className="text-sm font-black text-figma-navy uppercase tracking-wider mb-3">
          Số liệu toàn hệ thống
        </Text>

        <View className="flex-row space-x-3 mb-3">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tổng người dùng"
              value={isLoading ? '...' : (stats?.totalUsers || 1420).toLocaleString('vi-VN')}
              color="primary"
              icon={<Ionicons name="people" size={20} color="#0055c9" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Lớp học phần"
              value={isLoading ? '...' : (stats?.totalClasses || 86).toString()}
              color="accent"
              icon={<Ionicons name="school" size={20} color="#10b981" />}
            />
          </View>
        </View>

        <View className="flex-row space-x-3 mb-6">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tổng phiên học"
              value={isLoading ? '...' : (stats?.totalSessions || 142).toString()}
              color="warning"
              icon={<Ionicons name="time" size={20} color="#f59e0b" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Lượt điểm danh"
              value={isLoading ? '...' : (stats?.totalCheckIns || 1850).toLocaleString('vi-VN')}
              color="accent"
              icon={<Ionicons name="checkmark-done-circle" size={20} color="#10b981" />}
            />
          </View>
        </View>

        {/* User Distribution Card */}
        <Card className="p-4 mb-6">
          <Text className="text-xs font-bold text-figma-navy mb-3">
            Phân bổ loại tài khoản
          </Text>
          <View className="flex-row items-center justify-between py-2 border-b border-gray-100">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-blue-500 mr-2" />
              <Text className="text-xs text-figma-navy font-medium">Sinh viên</Text>
            </View>
            <Text className="text-xs font-extrabold text-figma-navy">
              {stats?.studentCount || 1350} tài khoản
            </Text>
          </View>
          <View className="flex-row items-center justify-between py-2 border-b border-gray-100">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-2" />
              <Text className="text-xs text-figma-navy font-medium">Giảng viên bộ môn</Text>
            </View>
            <Text className="text-xs font-extrabold text-figma-navy">
              {stats?.lecturerCount || 65} giảng viên
            </Text>
          </View>
          <View className="flex-row items-center justify-between py-2">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-purple-500 mr-2" />
              <Text className="text-xs text-figma-navy font-medium">Quản trị viên IT</Text>
            </View>
            <Text className="text-xs font-extrabold text-figma-navy">5 cán bộ</Text>
          </View>
        </Card>

        {/* Quick Admin Actions */}
        <Text className="text-sm font-black text-figma-navy uppercase tracking-wider mb-3">
          Tác vụ quản trị nhanh
        </Text>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="people-circle" size={20} color="#0055c9" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Quản lý người dùng
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Thêm, sửa thông tin, phân quyền và khóa tài khoản người dùng
              </Text>
            </View>
            <Button
              title="Quản lý"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(admin)/users' as any)}
            />
          </View>
        </Card>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="cloud-upload" size={20} color="#10b981" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Import sinh viên CSV
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Tải lên tệp danh sách sinh viên từ điện thoại vào lớp học phần
              </Text>
            </View>
            <Button
              title="Import"
              variant="primary"
              size="sm"
              onPress={() => router.push('/(admin)/users/import-review' as any)}
            />
          </View>
        </Card>

        <Card className="p-4 mb-8">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="shield-half" size={20} color="#6366f1" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Hồ sơ & Bảo mật
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Đổi mật khẩu quản trị và kiểm tra thông tin hệ thống
              </Text>
            </View>
            <Button
              title="Cấu hình"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(admin)/profile' as any)}
            />
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
