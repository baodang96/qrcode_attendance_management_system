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
  const { user, logout, updateUser } = useAuth();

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

  // Edit Profile Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editGender, setEditGender] = useState('Nam');
  const [editPhone, setEditPhone] = useState('');
  const [editDob, setEditDob] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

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

    // Fetch latest user data from backend DB
    apiService
      .getCurrentUser()
      .then((fresh) => {
        updateUser(fresh);
      })
      .catch((err) => console.log('Error refreshing user profile:', err));
  }, []);

  const handleOpenEditModal = () => {
    setEditName(user?.name || '');
    setEditGender(user?.gender || 'Nam');
    setEditPhone(user?.phone || '');
    setEditDob(user?.dob || '');
    setShowEditModal(true);
  };

  const handleSubmitEditProfile = async () => {
    if (!editName.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Thiếu thông tin',
        text2: 'Vui lòng nhập họ và tên của bạn.',
      });
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const updated = await apiService.updateCurrentUserProfile({
        name: editName.trim(),
        gender: editGender,
        phone: editPhone.trim(),
        dob: editDob.trim() || undefined,
      });

      await updateUser({
        ...user,
        ...updated,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Toast.show({
        type: 'success',
        text1: 'Cập nhật thành công',
        text2: 'Thông tin hồ sơ đã được lưu vào hệ thống.',
      });
      setShowEditModal(false);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Lỗi cập nhật',
        text2: err?.response?.data?.message || 'Không thể cập nhật thông tin hồ sơ.',
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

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

  const studentIdDisplay = user?.studentCode || (user?.email ? user.email.split('@')[0] : '');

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
          <Text className="text-xl font-bold text-figma-navy text-center">
            {user?.name || 'Chưa cập nhật họ tên'}
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">
            {user?.email || ''}
          </Text>
          <View className="flex-row items-center gap-2 mt-2.5">
            <View className="bg-iuh-50 px-3.5 py-1 rounded-full border border-iuh-200">
              <Text className="text-xs font-bold text-iuh-700">Sinh Viên</Text>
            </View>
            <View className="bg-emerald-50 px-3.5 py-1 rounded-full border border-emerald-200">
              <Text className="text-xs font-bold text-emerald-700">
                {user?.status !== false ? '🟢 Đang theo học' : '🔴 Đã khóa'}
              </Text>
            </View>
          </View>

          {/* Edit Profile Action Button */}
          <TouchableOpacity
            onPress={handleOpenEditModal}
            className="mt-4 flex-row items-center bg-iuh-50 border border-iuh-300 px-4 py-2 rounded-xl active:bg-iuh-100"
          >
            <Ionicons name="create-outline" size={16} color="#0055c9" />
            <Text className="text-xs font-bold text-iuh-700 ml-1.5">
              Chỉnh sửa thông tin hồ sơ
            </Text>
          </TouchableOpacity>
        </Card>

        {/* Details Card */}
        <Card className="p-4 mb-4">
          <Text className="text-sm font-bold text-figma-navy mb-3">
            Thông tin chi tiết sinh viên
          </Text>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Mã số sinh viên (MSSV)</Text>
            <Text className="text-xs font-bold text-figma-navy">
              {studentIdDisplay || 'Chưa cập nhật'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Lớp danh nghĩa</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.classGroupName ? `🏫 ${user.classGroupName}` : 'Chưa cập nhật'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Khoa / Viện</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.departmentName ? `🏛️ ${user.departmentName}` : 'Chưa cập nhật'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Giới tính</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.gender || 'Nam'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Ngày sinh</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.dob ? user.dob : 'Chưa cập nhật'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <Text className="text-xs text-figma-muted">Số điện thoại</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.phone ? user.phone : 'Chưa cập nhật'}
            </Text>
          </View>

          <View className="flex-row items-center justify-between py-2.5">
            <Text className="text-xs text-figma-muted">Email trường</Text>
            <Text className="text-xs font-semibold text-figma-navy">
              {user?.email || 'Chưa cập nhật'}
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

      {/* Edit Profile Modal */}
      <Modal
        visible={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Chỉnh sửa thông tin hồ sơ"
      >
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          <Input
            label="Họ và tên"
            placeholder="Nhập họ và tên đầy đủ"
            value={editName}
            onChangeText={setEditName}
          />

          <View className="mb-3.5">
            <Text className="text-sm font-medium text-figma-navy mb-1.5">Giới tính</Text>
            <View className="flex-row gap-2">
              {['Nam', 'Nữ', 'Khác'].map((g) => {
                const isSelected = editGender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    onPress={() => setEditGender(g)}
                    className={`flex-1 py-2 rounded-xl border items-center justify-center ${
                      isSelected
                        ? 'bg-iuh-500 border-iuh-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isSelected ? 'text-white' : 'text-figma-subtext'
                      }`}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Input
            label="Số điện thoại"
            placeholder="Ví dụ: 0912345678"
            value={editPhone}
            onChangeText={setEditPhone}
            keyboardType="phone-pad"
          />

          <Input
            label="Ngày sinh (YYYY-MM-DD)"
            placeholder="Ví dụ: 2003-05-15"
            value={editDob}
            onChangeText={setEditDob}
          />

          <View className="mb-3.5">
            <Text className="text-sm font-medium text-figma-navy mb-1.5">Lớp danh nghĩa</Text>
            <View className="p-3 bg-gray-100 rounded-xl border border-gray-200">
              <Text className="text-xs font-semibold text-figma-navy">
                {user?.classGroupName ? `🏫 ${user.classGroupName}` : 'Chưa phân lớp danh nghĩa'}
              </Text>
              <Text className="text-[10px] text-figma-muted mt-0.5">
                * Lớp danh nghĩa do Quản trị viên phân bổ, sinh viên không được tự ý thay đổi.
              </Text>
            </View>
          </View>
        </ScrollView>

        <Button
          title="Lưu thay đổi hồ sơ"
          variant="primary"
          size="lg"
          fullWidth
          loading={isUpdatingProfile}
          onPress={handleSubmitEditProfile}
          className="mt-3"
        />
      </Modal>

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
