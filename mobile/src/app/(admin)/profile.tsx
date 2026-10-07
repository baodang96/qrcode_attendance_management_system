import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { Card, Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';

export default function AdminProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    Toast.show({
      type: 'info',
      text1: 'Đã đăng xuất',
      text2: 'Phiên quản trị viên đã kết thúc.',
    });
    router.replace('/login' as any);
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        <Text className="text-2xl font-extrabold text-figma-navy mb-4">
          Hồ sơ Quản trị viên
        </Text>

        <Card className="items-center p-6 mb-5">
          <View className="w-20 h-20 rounded-full bg-iuh-100 items-center justify-center mb-3 border-2 border-iuh-500">
            <Ionicons name="shield-checkmark" size={40} color="#0055c9" />
          </View>
          <Text className="text-xl font-bold text-figma-navy">
            {user?.name || 'Quản trị viên Hệ thống'}
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">{user?.email || 'Mã số: ADM001'}</Text>
          <View className="bg-emerald-50 px-3 py-1 rounded-full mt-2 border border-emerald-200">
            <Text className="text-xs font-semibold text-emerald-700">{user?.role || 'Root Admin'}</Text>
          </View>
        </Card>

        <Card className="p-4 mb-5">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Thông tin hệ thống
          </Text>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Phòng ban</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              Trung tâm CNTT & Chuyển đổi số
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Email liên hệ</Text>
            <Text className="text-xs font-semibold text-figma-navy">admin@iuh.edu.vn</Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5">
            <Text className="text-xs text-figma-muted">Môi trường</Text>
            <Text className="text-xs font-semibold text-emerald-600">Production v1.0.0</Text>
          </View>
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
