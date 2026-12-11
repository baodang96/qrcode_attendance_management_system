import React, { useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { LocalAttachmentFile } from '@/types';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_PDF_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface ChatAttachmentPickerModalProps {
  visible: boolean;
  remainingSlots: number;
  onClose: () => void;
  onFilesSelected: (files: LocalAttachmentFile[]) => void;
}

function normalizeImageMime(mimeType?: string | null, uri?: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower === 'image/jpg' || lower === 'image/jpeg') return 'image/jpeg';
  if (lower === 'image/png') return 'image/png';
  if (lower === 'image/webp') return 'image/webp';
  if (lower) return lower;

  const cleanUri = (uri || '').toLowerCase().split('?')[0];
  if (cleanUri.endsWith('.png')) return 'image/png';
  if (cleanUri.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function getFileSizeSafe(uri: string, providedSize?: number | null): number | undefined {
  if (typeof providedSize === 'number' && providedSize > 0) {
    return providedSize;
  }
  try {
    const f = new File(uri);
    if (f.exists && typeof f.size === 'number' && f.size > 0) {
      return f.size;
    }
  } catch {}
  return undefined;
}

export default function ChatAttachmentPickerModal({
  visible,
  remainingSlots,
  onClose,
  onFilesSelected,
}: ChatAttachmentPickerModalProps) {
  const pendingActionRef = useRef<(() => void) | null>(null);

  const runAfterModalClose = (action: () => void) => {
    if (Platform.OS === 'ios') {
      // Trên iOS, đợi Modal đóng hoàn toàn (onDismiss) mới mở native picker để tránh xung đột view controller
      pendingActionRef.current = action;
      onClose();
    } else {
      onClose();
      action();
    }
  };

  const handleModalDismiss = () => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action) {
      action();
    }
  };

  const handlePickImagesFromLibrary = async () => {
    if (remainingSlots <= 0) {
      Toast.show({
        type: 'error',
        text1: 'Đã đạt giới hạn 5 tệp',
        text2: 'Mỗi tin nhắn chỉ được gửi tối đa 5 tệp đính kèm.',
      });
      return;
    }

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Toast.show({
          type: 'error',
          text1: 'Chưa cấp quyền thư viện ảnh',
          text2: 'Vui lòng cấp quyền truy cập ảnh trong Cài đặt.',
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.length) return;

      const validFiles: LocalAttachmentFile[] = [];
      const errors: string[] = [];

      for (const asset of result.assets) {
        if (validFiles.length >= remainingSlots) {
          errors.push('Vượt quá giới hạn tối đa 5 tệp mỗi tin nhắn.');
          break;
        }

        const mime = normalizeImageMime(asset.mimeType, asset.uri);
        if (!ALLOWED_IMAGE_MIMES.has(mime)) {
          errors.push(`${asset.fileName || 'Ảnh'}: chỉ hỗ trợ JPG, PNG, WEBP.`);
          continue;
        }

        const size = getFileSizeSafe(asset.uri, asset.fileSize);
        if (size && size > MAX_IMAGE_SIZE) {
          errors.push(`${asset.fileName || 'Ảnh'}: vượt quá dung lượng tối đa 5 MB.`);
          continue;
        }

        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const name = asset.fileName || `image_${Date.now()}_${validFiles.length}.${ext}`;

        validFiles.push({
          uri: asset.uri,
          name,
          mimeType: mime,
          size,
          kind: 'IMAGE',
        });
      }

      if (errors.length > 0) {
        Toast.show({
          type: 'error',
          text1: 'Một số ảnh không hợp lệ',
          text2: errors[0],
        });
      }

      if (validFiles.length > 0) {
        onFilesSelected(validFiles);
      }
    } catch (err) {
      console.error('Image library pick error:', err);
      Toast.show({
        type: 'error',
        text1: 'Không thể chọn ảnh',
        text2: 'Vui lòng thử lại.',
      });
    }
  };

  const handleTakePhoto = async () => {
    if (remainingSlots <= 0) {
      Toast.show({
        type: 'error',
        text1: 'Đã đạt giới hạn 5 tệp',
        text2: 'Mỗi tin nhắn chỉ được gửi tối đa 5 tệp đính kèm.',
      });
      return;
    }

    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Toast.show({
          type: 'error',
          text1: 'Chưa cấp quyền Camera',
          text2: 'Vui lòng cấp quyền Camera trong Cài đặt để chụp ảnh.',
        });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const mime = normalizeImageMime(asset.mimeType, asset.uri);
      if (!ALLOWED_IMAGE_MIMES.has(mime)) {
        Toast.show({
          type: 'error',
          text1: 'Định dạng ảnh không hỗ trợ',
          text2: 'Chỉ hỗ trợ ảnh JPG, PNG, WEBP.',
        });
        return;
      }

      const size = getFileSizeSafe(asset.uri, asset.fileSize);
      if (size && size > MAX_IMAGE_SIZE) {
        Toast.show({
          type: 'error',
          text1: 'Ảnh quá lớn',
          text2: 'Mỗi ảnh không được vượt quá 5 MB.',
        });
        return;
      }

      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const name = asset.fileName || `photo_${Date.now()}.${ext}`;

      onFilesSelected([
        {
          uri: asset.uri,
          name,
          mimeType: mime,
          size,
          kind: 'IMAGE',
        },
      ]);
    } catch (err) {
      console.error('Camera capture error:', err);
      Toast.show({
        type: 'error',
        text1: 'Không thể chụp ảnh',
        text2: 'Vui lòng thử lại.',
      });
    }
  };

  const handlePickPdf = async () => {
    if (remainingSlots <= 0) {
      Toast.show({
        type: 'error',
        text1: 'Đã đạt giới hạn 5 tệp',
        text2: 'Mỗi tin nhắn chỉ được gửi tối đa 5 tệp đính kèm.',
      });
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const validFiles: LocalAttachmentFile[] = [];
      const errors: string[] = [];

      for (const asset of result.assets) {
        if (validFiles.length >= remainingSlots) {
          errors.push('Vượt quá giới hạn tối đa 5 tệp mỗi tin nhắn.');
          break;
        }

        const isPdf =
          asset.mimeType === 'application/pdf' ||
          asset.name?.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
          errors.push(`${asset.name || 'Tệp'}: chỉ hỗ trợ định dạng PDF.`);
          continue;
        }

        const size = getFileSizeSafe(asset.uri, asset.size);
        if (size && size > MAX_PDF_SIZE) {
          errors.push(`${asset.name || 'Tệp PDF'}: vượt quá dung lượng tối đa 10 MB.`);
          continue;
        }

        validFiles.push({
          uri: asset.uri,
          name: asset.name || `document_${Date.now()}.pdf`,
          mimeType: 'application/pdf',
          size,
          kind: 'PDF',
        });
      }

      if (errors.length > 0) {
        Toast.show({
          type: 'error',
          text1: 'Một số tệp PDF không hợp lệ',
          text2: errors[0],
        });
      }

      if (validFiles.length > 0) {
        onFilesSelected(validFiles);
      }
    } catch (err) {
      console.error('PDF pick error:', err);
      Toast.show({
        type: 'error',
        text1: 'Không thể chọn tệp PDF',
        text2: 'Vui lòng thử lại.',
      });
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onDismiss={handleModalDismiss}
    >
      <Pressable
        className="flex-1 bg-black/40 justify-end"
        onPress={onClose}
      >
        <Pressable
          className="bg-white rounded-t-3xl px-5 pt-3 pb-8"
          onPress={(e) => e.stopPropagation()}
        >
          {/* Handle bar */}
          <View className="w-10 h-1 bg-gray-300 rounded-full self-center mb-4" />

          <Text className="text-base font-bold text-gray-900 mb-1">
            Đính kèm tệp
          </Text>
          <Text className="text-xs text-gray-500 mb-4">
            Còn có thể chọn tối đa {Math.max(0, remainingSlots)} tệp (Ảnh ≤ 5 MB, PDF ≤ 10 MB)
          </Text>

          {/* Option 1: Pick images from library */}
          <TouchableOpacity
            onPress={() => runAfterModalClose(handlePickImagesFromLibrary)}
            className="flex-row items-center py-3.5 border-b border-gray-100"
          >
            <View className="w-11 h-11 rounded-2xl bg-blue-50 items-center justify-center mr-3.5">
              <Ionicons name="images-outline" size={22} color="#0055c9" />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-gray-800">
                Chọn ảnh từ thư viện
              </Text>
              <Text className="text-xs text-gray-500 mt-0.5">
                Hỗ trợ JPG, PNG, WEBP (tối đa 5 MB/ảnh)
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </TouchableOpacity>

          {/* Option 2: Take photo */}
          <TouchableOpacity
            onPress={() => runAfterModalClose(handleTakePhoto)}
            className="flex-row items-center py-3.5 border-b border-gray-100"
          >
            <View className="w-11 h-11 rounded-2xl bg-emerald-50 items-center justify-center mr-3.5">
              <Ionicons name="camera-outline" size={22} color="#059669" />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-gray-800">
                Chụp ảnh mới
              </Text>
              <Text className="text-xs text-gray-500 mt-0.5">
                Mở camera để chụp và gửi trực tiếp
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </TouchableOpacity>

          {/* Option 3: Pick PDF */}
          <TouchableOpacity
            onPress={() => runAfterModalClose(handlePickPdf)}
            className="flex-row items-center py-3.5"
          >
            <View className="w-11 h-11 rounded-2xl bg-red-50 items-center justify-center mr-3.5">
              <Ionicons name="document-text-outline" size={22} color="#dc2626" />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-gray-800">
                Chọn tệp PDF
              </Text>
              <Text className="text-xs text-gray-500 mt-0.5">
                Tài liệu, đơn xin phép, báo cáo (tối đa 10 MB/tệp)
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </TouchableOpacity>

          {/* Cancel button */}
          <TouchableOpacity
            onPress={onClose}
            className="mt-4 py-3 rounded-2xl bg-gray-100 items-center"
          >
            <Text className="text-sm font-semibold text-gray-700">Hủy</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
