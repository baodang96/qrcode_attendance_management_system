import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Toast from 'react-native-toast-message';
import { Button, Input, Modal, Card } from '@/components/ui';

export default function StudentScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinCode, setPinCode] = useState('');
  const [facing, setFacing] = useState<'back' | 'front'>('back');

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);

    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    Toast.show({
      type: 'success',
      text1: 'Quét mã thành công!',
      text2: `Dữ liệu nhận: ${data.slice(0, 30)}...`,
    });
  };

  const handlePinSubmit = async () => {
    if (pinCode.length !== 6) {
      Toast.show({
        type: 'error',
        text1: 'Mã PIN không hợp lệ',
        text2: 'Vui lòng nhập đúng 6 chữ số.',
      });
      return;
    }
    setPinModalVisible(false);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    Toast.show({
      type: 'success',
      text1: 'Điểm danh mã PIN thành công!',
      text2: `Mã PIN: ${pinCode}`,
    });
    setPinCode('');
  };

  if (!permission) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center p-6">
        <Text className="text-figma-navy">Đang kiểm tra quyền camera...</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center p-6">
        <Ionicons name="camera-outline" size={64} color="#0055c9" className="mb-4" />
        <Text className="text-xl font-bold text-figma-navy text-center mb-2">
          Cần quyền truy cập Camera
        </Text>
        <Text className="text-sm text-figma-muted text-center max-w-[280px] mb-6">
          Để quét mã QR điểm danh trong lớp học, bạn cần cấp quyền cho ứng dụng.
        </Text>
        <Button
          title="Cấp quyền Camera"
          variant="primary"
          onPress={requestPermission}
        />
        <Button
          title="Nhập mã PIN thay thế"
          variant="outline"
          className="mt-3"
          onPress={() => setPinModalVisible(true)}
        />
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView
        style={StyleSheet.absoluteFill}
        facing={facing}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />

      {/* Overlay UI */}
      <SafeAreaView className="flex-1 justify-between p-6">
        {/* Top Controls */}
        <View className="flex-row items-center justify-between">
          <View className="bg-black/50 px-4 py-2 rounded-full">
            <Text className="text-white text-xs font-semibold">
              Quét mã QR điểm danh
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setFacing((prev) => (prev === 'back' ? 'front' : 'back'))}
            className="w-10 h-10 rounded-full bg-black/50 items-center justify-center"
          >
            <Ionicons name="camera-reverse" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Target Scanner Frame */}
        <View className="items-center justify-center">
          <View className="w-64 h-64 border-2 border-white/80 rounded-3xl items-center justify-center relative">
            <View className="w-12 h-1 bg-iuh-400 absolute top-0 left-0 rounded" />
            <View className="w-1 h-12 bg-iuh-400 absolute top-0 left-0 rounded" />
            <View className="w-12 h-1 bg-iuh-400 absolute top-0 right-0 rounded" />
            <View className="w-1 h-12 bg-iuh-400 absolute top-0 right-0 rounded" />
            <View className="w-12 h-1 bg-iuh-400 absolute bottom-0 left-0 rounded" />
            <View className="w-1 h-12 bg-iuh-400 absolute bottom-0 left-0 rounded" />
            <View className="w-12 h-1 bg-iuh-400 absolute bottom-0 right-0 rounded" />
            <View className="w-1 h-12 bg-iuh-400 absolute bottom-0 right-0 rounded" />
            <Text className="text-white/60 text-xs text-center px-4">
              Hướng camera về phía mã QR của giảng viên
            </Text>
          </View>

          {scanned && (
            <Button
              title="Quét lại"
              variant="secondary"
              size="sm"
              className="mt-6"
              onPress={() => setScanned(false)}
            />
          )}
        </View>

        {/* Bottom Pin Button */}
        <View className="items-center">
          <Button
            title="Nhập mã PIN dự phòng (6 số)"
            variant="outline"
            className="bg-white/90 border-0"
            icon={<Ionicons name="keypad" size={18} color="#0055c9" />}
            onPress={() => setPinModalVisible(true)}
          />
        </View>
      </SafeAreaView>

      {/* Pin Input Modal */}
      <Modal
        visible={pinModalVisible}
        onClose={() => setPinModalVisible(false)}
        title="Nhập mã PIN điểm danh"
      >
        <Text className="text-sm text-figma-muted mb-4">
          Nhập mã 6 chữ số do giảng viên cung cấp nếu camera không thể quét QR:
        </Text>
        <Input
          placeholder="000000"
          value={pinCode}
          onChangeText={setPinCode}
          keyboardType="number-pad"
          maxLength={6}
          className="text-center text-2xl tracking-widest font-bold text-iuh-600"
        />
        <Button
          title="Xác nhận điểm danh"
          variant="primary"
          fullWidth
          onPress={handlePinSubmit}
          className="mt-3"
        />
      </Modal>
    </View>
  );
}
