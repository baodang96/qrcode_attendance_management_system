import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { Card, Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';

export default function StudentProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    Toast.show({
      type: 'info',
      text1: 'Đã đăng xuất',
      text2: 'Hẹn gặp lại bạn!',
    });
    router.replace('/login' as any);
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        <Text className="text-2xl font-extrabold text-figma-navy mb-4">
          Thông tin cá nhân
        </Text>

        {/* User Card */}
        <Card className="items-center p-6 mb-5">
          <View className="w-20 h-20 rounded-full bg-iuh-100 items-center justify-center mb-3 border-2 border-iuh-500">
            <Ionicons name="person" size={40} color="#0055c9" />
          </View>
          <Text className="text-xl font-bold text-figma-navy">
            {user?.name || 'Nguyễn Văn An'}
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">{user?.email || 'MSSV: 20081234'}</Text>
          <View className="bg-iuh-50 px-3 py-1 rounded-full mt-2 border border-iuh-200">
            <Text className="text-xs font-semibold text-iuh-700">{user?.role || 'Sinh Viên'}</Text>
          </View>
        </Card>

        {/* Details Card */}
        <Card className="p-4 mb-5">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Thông tin chi tiết
          </Text>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Khoa / Viện</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              Công Nghệ Thông Tin
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Khóa học</Text>
            <Text className="text-xs font-semibold text-figma-navy">K16 (2020 - 2024)</Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Lớp học</Text>
            <Text className="text-xs font-semibold text-figma-navy">DHKTPM16A</Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5">
            <Text className="text-xs text-figma-muted">Email trường</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              20081234@student.iuh.edu.vn
            </Text>
          </View>
        </Card>

        {/* Settings & Actions */}
        <Card className="p-4 mb-6">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Cài đặt ứng dụng
          </Text>

          <TouchableOpacity className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <View className="flex-row items-center">
              <Ionicons name="notifications-outline" size={18} color="#64748b" />
              <Text className="text-sm text-figma-navy ml-2.5">Thông báo điểm danh</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
          </TouchableOpacity>

          <TouchableOpacity className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <View className="flex-row items-center">
              <Ionicons name="finger-print-outline" size={18} color="#64748b" />
              <Text className="text-sm text-figma-navy ml-2.5">Xác thực sinh trắc học</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
          </TouchableOpacity>

          <TouchableOpacity className="flex-row items-center justify-between py-2.5">
            <View className="flex-row items-center">
              <Ionicons name="key-outline" size={18} color="#64748b" />
              <Text className="text-sm text-figma-navy ml-2.5">Đổi mật khẩu</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
          </TouchableOpacity>
        </Card>

        <Button
          title="Đăng xuất"
          variant="outline"
          icon={<Ionicons name="log-out-outline" size={18} color="#ba1a1a" />}
          className="border-rose-300 active:bg-rose-50"
          style={{ borderColor: '#fca5a5' }}
          onPress={handleLogout}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
