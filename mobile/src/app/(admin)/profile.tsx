import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { Card, Button, Modal, Input } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { apiService } from '@/services/api';

export default function AdminProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  // Change Password Modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleOpenChangePassword = () => {
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswordModal(true);
  };

  const handleSubmitChangePassword = async () => {
    if (!oldPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Thiếu thông tin',
        text2: 'Vui lòng điền đầy đủ tất cả các trường mật khẩu.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      Toast.show({
        type: 'error',
        text1: 'Mật khẩu không khớp',
        text2: 'Mật khẩu mới và xác nhận mật khẩu không giống nhau.',
      });
      return;
    }

    if (newPassword.length < 4) {
      Toast.show({
        type: 'error',
        text1: 'Mật khẩu quá ngắn',
        text2: 'Mật khẩu mới phải có ít nhất 4 ký tự.',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      await apiService.changePassword({
        oldPassword: oldPassword.trim(),
        newPassword: newPassword.trim(),
      });

      Toast.show({
        type: 'success',
        text1: 'Đổi mật khẩu thành công!',
        text2: 'Mật khẩu quản trị viên đã được cập nhật.',
      });
      setShowPasswordModal(false);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể đổi mật khẩu',
        text2: err?.response?.data?.message || 'Mật khẩu hiện tại không chính xác.',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Xác nhận đăng xuất',
      'Bạn có chắc chắn muốn kết thúc phiên làm việc của Quản trị viên?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: async () => {
            await logout();
            Toast.show({
              type: 'info',
              text1: 'Đã đăng xuất',
              text2: 'Hẹn gặp lại bạn!',
            });
            router.replace('/login' as any);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-10" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Text className="text-2xl font-extrabold text-figma-navy mb-4">
          Hồ sơ Quản trị viên
        </Text>

        {/* Profile Card */}
        <Card className="items-center p-6 mb-5">
          <View className="w-20 h-20 rounded-full bg-iuh-100 items-center justify-center mb-3 border-2 border-iuh-500 shadow-sm">
            <Ionicons name="shield-checkmark" size={40} color="#0055c9" />
          </View>
          <Text className="text-xl font-extrabold text-figma-navy text-center">
            {user?.name || 'Quản trị viên Hệ thống'}
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">{user?.email || 'admin@attendance.com'}</Text>
          <View className="bg-emerald-50 px-3.5 py-1 rounded-full mt-2.5 border border-emerald-200">
            <Text className="text-xs font-bold text-emerald-700">{user?.role || 'Root Admin'}</Text>
          </View>
        </Card>

        {/* System Settings & Info */}
        <Card className="p-4 mb-4">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Thông tin hệ thống Smart Campus
          </Text>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Cơ quan chủ quản</Text>
            <Text className="text-xs font-bold text-figma-navy">
              Trường Đại học Công nghiệp TP.HCM (IUH)
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Đơn vị quản lý</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              Trung tâm CNTT & Chuyển đổi số
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Email hỗ trợ kỹ thuật</Text>
            <Text className="text-xs font-semibold text-iuh-600">cict@iuh.edu.vn</Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Cổng Backend API</Text>
            <Text className="text-xs font-mono font-semibold text-figma-navy">Port 8386</Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5">
            <Text className="text-xs text-figma-muted">Phiên bản di động</Text>
            <Text className="text-xs font-semibold text-emerald-600">v1.0.0 (Expo SDK 57)</Text>
          </View>
        </Card>

        {/* Security Actions */}
        <Card className="p-4 mb-6">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Bảo mật & Tài khoản
          </Text>

          <Button
            title="Đổi mật khẩu quản trị"
            variant="outline"
            size="md"
            icon={<Ionicons name="key-outline" size={16} color="#0055c9" />}
            onPress={handleOpenChangePassword}
            fullWidth
            className="mb-2"
          />
        </Card>

        {/* Logout */}
        <Button
          title="Đăng xuất khỏi thiết bị"
          variant="outline"
          size="lg"
          icon={<Ionicons name="log-out-outline" size={18} color="#ba1a1a" />}
          className="border-rose-300 active:bg-rose-50"
          style={{ borderColor: '#fca5a5' }}
          onPress={handleLogout}
        />
      </ScrollView>

      {/* Change Password Modal */}
      <Modal
        visible={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="Đổi mật khẩu tài khoản"
      >
        <Input
          label="Mật khẩu hiện tại"
          placeholder="Nhập mật khẩu đang dùng"
          value={oldPassword}
          onChangeText={setOldPassword}
          secureTextEntry
        />
        <Input
          label="Mật khẩu mới"
          placeholder="Tối thiểu 4 ký tự"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
        <Input
          label="Xác nhận mật khẩu mới"
          placeholder="Nhập lại mật khẩu mới"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />

        <Button
          title="Xác nhận thay đổi"
          variant="primary"
          size="lg"
          fullWidth
          loading={isChangingPassword}
          onPress={handleSubmitChangePassword}
          className="mt-3"
        />
      </Modal>
    </SafeAreaView>
  );
}
