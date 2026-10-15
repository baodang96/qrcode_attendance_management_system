import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Toast from 'react-native-toast-message';
import { Card, Button, Modal, Input } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { biometricService } from '@/services/biometricService';
import { notificationService } from '@/services/notificationService';
import { apiService } from '@/services/api';

export default function StudentProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  // Biometrics State
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricType, setBiometricType] = useState<'FACE' | 'FINGERPRINT' | 'NONE'>('NONE');

  // Change Password Modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    async function loadBiometrics() {
      const avail = await biometricService.isBiometricAvailable();
      setBiometricsAvailable(avail);
      if (avail) {
        const type = await biometricService.getBiometricType();
        setBiometricType(type);
        const enabled = await biometricService.isBiometricLoginEnabled();
        setBiometricEnabled(enabled);
      }
    }
    loadBiometrics();
  }, []);

  const handleToggleBiometrics = async (value: boolean) => {
    Haptics.selectionAsync();
    if (value) {
      const auth = await biometricService.authenticate(
        `Kích hoạt ${biometricType === 'FACE' ? 'Face ID' : 'Vân tay'} cho tài khoản`
      );
      if (auth) {
        setBiometricEnabled(true);
        Toast.show({
          type: 'success',
          text1: 'Đã kích hoạt sinh trắc học',
          text2: 'Bạn có thể đăng nhập nhanh trong các lần sau.',
        });
      }
    } else {
      await biometricService.disableBiometricLogin();
      setBiometricEnabled(false);
      Toast.show({
        type: 'info',
        text1: 'Đã tắt sinh trắc học',
        text2: 'Đã hủy đăng nhập nhanh trên thiết bị này.',
      });
    }
  };

  const handleTestNotification = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await notificationService.sendLocalNotification(
      'Điểm danh IUH Thông Báo',
      'Bạn vừa quét thành công phiên điểm danh môn Kỹ thuật phần mềm!',
      { type: 'TEST' }
    );
    Toast.show({
      type: 'success',
      text1: 'Đã gửi thông báo thử nghiệm',
      text2: 'Kiểm tra thanh thông báo thiết bị của bạn.',
    });
  };

  const handleSubmitChangePassword = async () => {
    if (!oldPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Thiếu thông tin',
        text2: 'Vui lòng điền đầy đủ các trường mật khẩu.',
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
        text2: 'Mật khẩu phải từ 4 ký tự trở lên.',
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
        text2: 'Mật khẩu mới đã được cập nhật.',
      });
      setShowPasswordModal(false);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể đổi mật khẩu',
        text2: err?.response?.data?.message || 'Mật khẩu cũ không chính xác.',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Xác nhận đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi ứng dụng điểm danh?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
        <Text className="text-2xl font-extrabold text-figma-navy mb-4">
          Thông tin cá nhân
        </Text>

        {/* User Card */}
        <Card className="items-center p-6 mb-5">
          <View className="w-20 h-20 rounded-full bg-iuh-100 items-center justify-center mb-3 border-2 border-iuh-500 shadow-sm">
            <Ionicons name="person" size={40} color="#0055c9" />
          </View>
          <Text className="text-xl font-bold text-figma-navy">
            {user?.name || 'Nguyễn Văn An'}
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">{user?.email || 'MSSV: 20081234'}</Text>
          <View className="bg-iuh-50 px-3.5 py-1 rounded-full mt-2.5 border border-iuh-200">
            <Text className="text-xs font-bold text-iuh-700">{user?.role || 'Sinh Viên'}</Text>
          </View>
        </Card>

        {/* Details Card */}
        <Card className="p-4 mb-4">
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
            <Text className="text-xs text-figma-muted">Lớp danh nghĩa</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.classGroupName || 'Chưa cập nhật'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5">
            <Text className="text-xs text-figma-muted">Email trường</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.email || '20081234@student.iuh.edu.vn'}
            </Text>
          </View>
        </Card>

        {/* Settings & Actions */}
        <Card className="p-4 mb-6">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Cài đặt ứng dụng
          </Text>

          {/* Biometrics Toggle */}
          {biometricsAvailable && (
            <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
              <View className="flex-row items-center flex-1 mr-2">
                <Ionicons
                  name={biometricType === 'FACE' ? 'scan-outline' : 'finger-print-outline'}
                  size={18}
                  color="#0055c9"
                />
                <View className="ml-2.5">
                  <Text className="text-xs font-bold text-figma-navy">
                    {biometricType === 'FACE' ? 'Face ID' : 'Đăng nhập vân tay'}
                  </Text>
                  <Text className="text-[10px] text-figma-muted">Mở khóa nhanh không cần nhập mật khẩu</Text>
                </View>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={handleToggleBiometrics}
                trackColor={{ false: '#cbd5e1', true: '#10b981' }}
                thumbColor="#ffffff"
              />
            </View>
          )}

          {/* Test Notification */}
          <TouchableOpacity
            onPress={handleTestNotification}
            className="flex-row items-center justify-between py-2.5 border-b border-gray-100"
          >
            <View className="flex-row items-center">
              <Ionicons name="notifications-outline" size={18} color="#0055c9" />
              <View className="ml-2.5">
                <Text className="text-xs font-bold text-figma-navy">Thông báo đẩy</Text>
                <Text className="text-[10px] text-figma-muted">Bấm để kiểm tra gửi thông báo thử</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
          </TouchableOpacity>

          {/* Change Password */}
          <TouchableOpacity
            onPress={() => setShowPasswordModal(true)}
            className="flex-row items-center justify-between py-2.5"
          >
            <View className="flex-row items-center">
              <Ionicons name="key-outline" size={18} color="#0055c9" />
              <Text className="text-xs font-bold text-figma-navy ml-2.5">Đổi mật khẩu tài khoản</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
          </TouchableOpacity>
        </Card>

        {/* Logout */}
        <Button
          title="Đăng xuất"
          variant="outline"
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
          placeholder="Nhập mật khẩu cũ"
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
