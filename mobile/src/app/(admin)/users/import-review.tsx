import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import Toast from 'react-native-toast-message';
import { Card, Button, Badge } from '@/components/ui';

interface PreviewStudent {
  studentId: string;
  fullName: string;
  email: string;
  status: 'VALID' | 'DUPLICATE' | 'INVALID';
}

export default function AdminImportReviewScreen() {
  const [pickedFile, setPickedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [previewList, setPreviewList] = useState<PreviewStudent[]>([]);

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        setPickedFile(file);

        // Simulated parsed CSV preview
        setPreviewList([
          { studentId: '20090001', fullName: 'Đặng Quốc Bảo', email: '20090001@student.iuh.edu.vn', status: 'VALID' },
          { studentId: '20090002', fullName: 'Vũ Thị Diễm', email: '20090002@student.iuh.edu.vn', status: 'VALID' },
          { studentId: '20081234', fullName: 'Nguyễn Văn An', email: '20081234@student.iuh.edu.vn', status: 'DUPLICATE' },
          { studentId: '20090004', fullName: 'Hoàng Kim Long', email: '20090004@student.iuh.edu.vn', status: 'VALID' },
        ]);

        Toast.show({
          type: 'success',
          text1: 'Đã tải file thành công!',
          text2: file.name,
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Lỗi chọn file',
        text2: 'Không thể mở trình chọn tài liệu.',
      });
    }
  };

  const handleConfirmImport = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      Toast.show({
        type: 'success',
        text1: 'Import thành công!',
        text2: `Đã thêm ${previewList.filter((p) => p.status === 'VALID').length} sinh viên mới.`,
      });
      setPickedFile(null);
      setPreviewList([]);
    }, 1200);
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Import sinh viên từ CSV
        </Text>
        <Text className="text-xs text-figma-muted mb-5">
          Chọn file CSV danh sách sinh viên từ bộ nhớ máy
        </Text>

        {/* Upload box */}
        <TouchableOpacity
          onPress={handlePickDocument}
          className="border-2 border-dashed border-iuh-300 bg-white rounded-3xl p-6 items-center justify-center mb-5"
        >
          <View className="w-14 h-14 rounded-2xl bg-iuh-50 items-center justify-center mb-3">
            <Ionicons name="cloud-upload-outline" size={28} color="#0055c9" />
          </View>
          <Text className="text-base font-bold text-figma-navy mb-1 text-center">
            {pickedFile ? pickedFile.name : 'Nhấn để chọn file CSV'}
          </Text>
          <Text className="text-xs text-figma-muted text-center">
            {pickedFile
              ? `${(pickedFile.size ? (pickedFile.size / 1024).toFixed(1) : '0')} KB`
              : 'Định dạng hỗ trợ: .csv với các cột MSSV, Họ tên, Email'}
          </Text>
        </TouchableOpacity>

        {/* Preview List */}
        {previewList.length > 0 && (
          <View className="mb-6">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-base font-bold text-figma-navy">
                Xem trước dữ liệu ({previewList.length} dòng)
              </Text>
              <Badge
                label={`${previewList.filter((p) => p.status === 'VALID').length} hợp lệ`}
                variant="present"
                size="sm"
              />
            </View>

            {previewList.map((item, idx) => (
              <Card key={idx} className="mb-2 p-3 flex-row items-center justify-between">
                <View className="flex-1 mr-2">
                  <Text className="text-sm font-bold text-figma-navy">
                    {item.fullName}
                  </Text>
                  <Text className="text-xs text-figma-muted">
                    MSSV: {item.studentId} • {item.email}
                  </Text>
                </View>
                <Badge
                  label={item.status === 'VALID' ? 'Hợp lệ' : 'Trùng lặp'}
                  variant={item.status === 'VALID' ? 'present' : 'late'}
                  size="sm"
                />
              </Card>
            ))}

            <Button
              title="Xác nhận lưu vào CSDL"
              variant="primary"
              size="lg"
              loading={loading}
              fullWidth
              onPress={handleConfirmImport}
              className="mt-4"
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
