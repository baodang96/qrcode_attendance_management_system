import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Modal, Card, Badge } from '@/components/ui';
import { useSubmitAttendanceMutation } from '@/hooks/mutations/useSubmitAttendanceMutation';
import { AttendanceResponse } from '@/types';

export default function StudentScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [gpsGranted, setGpsGranted] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinCode, setPinCode] = useState('');
  const [lastResult, setLastResult] = useState<AttendanceResponse | null>(null);

  const submitMutation = useSubmitAttendanceMutation();

  useEffect(() => {
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => setGpsGranted(status === 'granted'))
      .catch(() => setGpsGranted(false));
  }, []);

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (scanned || submitMutation.isPending) return;
    setScanned(true);

    try {
      const result = await submitMutation.mutateAsync(data);
      setLastResult(result);
    } catch {
      // Error handled by mutation hook - cho phép quét lại sau 2.5s
      setTimeout(() => {
        setScanned(false);
      }, 2500);
    }
  };

  const handlePinSubmit = async () => {
    if (pinCode.length !== 6) return;
    setPinModalVisible(false);

    try {
      const result = await submitMutation.mutateAsync(`PIN_${pinCode}`);
      setLastResult(result);
      setPinCode('');
      setScanned(true);
    } catch {
      // Error handled by mutation hook
    }
  };

  const handleResetScan = () => {
    setScanned(false);
    setLastResult(null);
  };

  if (!permission) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center p-6">
        <ActivityIndicator size="large" color="#0055c9" />
        <Text className="text-figma-navy mt-3 text-sm">Đang khởi tạo máy ảnh...</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center p-6">
        <View className="w-20 h-20 rounded-full bg-iuh-50 items-center justify-center mb-4">
          <Ionicons name="camera-outline" size={40} color="#0055c9" />
        </View>
        <Text className="text-xl font-bold text-figma-navy text-center mb-2">
          Cần quyền truy cập Camera
        </Text>
        <Text className="text-sm text-figma-muted text-center max-w-[280px] mb-6">
          Để quét mã QR điểm danh trong lớp học, bạn cần cấp quyền máy ảnh cho ứng dụng.
        </Text>
        <Button
          title="Cấp quyền Camera"
          variant="primary"
          size="md"
          onPress={requestPermission}
        />
        <Button
          title="Nhập mã PIN thay thế"
          variant="outline"
          size="md"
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
        enableTorch={torchEnabled}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />

      {/* Overlay UI */}
      <SafeAreaView className="flex-1 justify-between p-6">
        {/* Top Controls */}
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center space-x-2">
            <View className="bg-black/60 px-3.5 py-2 rounded-full border border-white/20 mr-2">
              <Text className="text-white text-xs font-semibold">
                Quét mã QR IUH
              </Text>
            </View>

            <View className="bg-black/60 px-3 py-2 rounded-full border border-white/20 flex-row items-center">
              <Ionicons
                name={gpsGranted ? 'location' : 'location-outline'}
                size={13}
                color={gpsGranted ? '#34d399' : '#fbbf24'}
              />
              <Text className="text-white text-[11px] font-medium ml-1">
                {gpsGranted ? 'GPS Bật' : 'Chưa bật GPS'}
              </Text>
            </View>
          </View>

          <View className="flex-row space-x-2">
            <TouchableOpacity
              onPress={() => setTorchEnabled((prev) => !prev)}
              className={`w-10 h-10 rounded-full items-center justify-center mr-2 ${
                torchEnabled ? 'bg-amber-400' : 'bg-black/60 border border-white/20'
              }`}
            >
              <Ionicons
                name={torchEnabled ? 'flash' : 'flash-outline'}
                size={20}
                color={torchEnabled ? '#022448' : '#ffffff'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setFacing((prev) => (prev === 'back' ? 'front' : 'back'))}
              className="w-10 h-10 rounded-full bg-black/60 items-center justify-center border border-white/20"
            >
              <Ionicons name="camera-reverse-outline" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Center Scanner Frame or Success Card */}
        {lastResult ? (
          <View className="items-center px-4">
            {(() => {
              const isLate = lastResult.verificationStatus === 'LATE';
              return (
                <Card className="w-full bg-white p-5 rounded-3xl shadow-xl">
                  <View
                    className={`w-14 h-14 rounded-full items-center justify-center self-center mb-3 ${
                      isLate ? 'bg-amber-100' : 'bg-emerald-100'
                    }`}
                  >
                    <Ionicons
                      name={isLate ? 'time' : 'checkmark-circle'}
                      size={32}
                      color={isLate ? '#d97706' : '#10b981'}
                    />
                  </View>
                  <Text className="text-lg font-bold text-figma-navy text-center mb-1">
                    {isLate ? 'Điểm danh (Đi trễ)' : 'Điểm danh thành công!'}
                  </Text>
                  <Text className="text-xs text-figma-muted text-center mb-4">
                    {lastResult.message ||
                      (isLate
                        ? 'Bạn đã điểm danh qua mã QR mở lại và được ghi nhận đi trễ.'
                        : 'Hệ thống đã ghi nhận chuyên cần của bạn')}
                  </Text>

                  <View className="bg-gray-50 rounded-2xl p-3.5 mb-4">
                    <View className="flex-row justify-between mb-1">
                      <Text className="text-xs text-figma-subtext">Sinh viên:</Text>
                      <Text className="text-xs font-bold text-figma-navy">{lastResult.studentName}</Text>
                    </View>
                    <View className="flex-row justify-between mb-1">
                      <Text className="text-xs text-figma-subtext">MSSV:</Text>
                      <Text className="text-xs font-bold text-figma-navy">{lastResult.studentId}</Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-figma-subtext">Trạng thái:</Text>
                      <Badge
                        label={isLate ? 'Đi trễ (Mở lại)' : 'Có mặt'}
                        variant={isLate ? 'late' : 'present'}
                        size="sm"
                      />
                    </View>
                    {lastResult.distanceMeters != null && (
                      <View className="flex-row justify-between mt-1 pt-1 border-t border-gray-100">
                        <Text className="text-xs text-figma-subtext">Khoảng cách:</Text>
                        <Text className="text-xs font-semibold text-emerald-600">
                          ~{Math.round(lastResult.distanceMeters)}m (Hợp lệ)
                        </Text>
                      </View>
                    )}
                  </View>

                  <Button
                    title="Quét buổi học khác"
                    variant="primary"
                    size="md"
                    fullWidth
                    onPress={handleResetScan}
                  />
                </Card>
              );
            })()}
          </View>
        ) : (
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

              {submitMutation.isPending ? (
                <View className="items-center bg-black/60 p-4 rounded-2xl">
                  <ActivityIndicator size="large" color="#ffffff" />
                  <Text className="text-white text-xs font-semibold mt-2">
                    Đang xác thực điểm danh...
                  </Text>
                </View>
              ) : (
                <Text className="text-white/70 text-xs text-center px-4">
                  Hướng camera vào mã QR của giảng viên trên màn chiếu
                </Text>
              )}
            </View>

            {scanned && !submitMutation.isPending && (
              <Button
                title="Quét lại"
                variant="secondary"
                size="sm"
                className="mt-6"
                onPress={handleResetScan}
              />
            )}
          </View>
        )}

        {/* Bottom PIN entry button */}
        <View className="items-center">
          <Button
            title="Nhập mã PIN dự phòng (6 số)"
            variant="outline"
            className="bg-white/95 border-0 shadow-lg"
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
          Nhập mã 6 chữ số do giảng viên cung cấp nếu máy ảnh không thể quét được mã QR:
        </Text>
        <Input
          placeholder="000000"
          value={pinCode}
          onChangeText={setPinCode}
          keyboardType="number-pad"
          maxLength={6}
          className="text-center text-3xl tracking-widest font-extrabold text-iuh-600 py-3"
        />
        <Button
          title="Xác nhận điểm danh"
          variant="primary"
          size="lg"
          fullWidth
          loading={submitMutation.isPending}
          disabled={pinCode.length !== 6}
          onPress={handlePinSubmit}
          className="mt-3"
        />
      </Modal>
    </View>
  );
}
