import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'ATTENDANCE_DEVICE_ID';
const ASYNC_DEVICE_ID_KEY = '@attendance_device_id';

// Cấu hình SecureStore với iOS Keychain Services:
// - Trên iOS: Lưu vào Keychain (kSecClassGenericPassword). Dữ liệu này KHÔNG BỊ XÓA khi gỡ cài đặt app
//   (ngăn chặn sinh viên xóa app và cài lại để reset Device ID).
// - AFTER_FIRST_UNLOCK: Cho phép đọc ngay sau khi thiết bị được mở khóa lần đầu sau khi khởi động.
const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

let cachedDeviceId: string | null = null;

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Lấy hoặc khởi tạo Device ID phần cứng cho thiết bị di động.
 * - Trên iOS: Lưu trong SecureStore (iOS Keychain) -> Tồn tại vĩnh viễn kể cả khi xoá app tải lại.
 * - Trên Android: Lưu trong Android Keystore (SecureStore) kết hợp AsyncStorage.
 * - Khi user đăng xuất: Device ID KHÔNG bị xóa để ngăn việc đổi tài khoản điểm danh hộ trên cùng máy.
 */
export async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) {
    return cachedDeviceId;
  }

  let deviceId: string | null = null;

  // 1. Đọc từ SecureStore (iOS Keychain / Android Keystore)
  try {
    deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY, SECURE_STORE_OPTIONS);
  } catch (err) {
    console.warn('Lỗi khi đọc SecureStore Device ID:', err);
  }

  // 2. Nếu tìm thấy trong SecureStore, đồng bộ sang AsyncStorage dự phòng
  if (deviceId && deviceId.trim()) {
    cachedDeviceId = deviceId.trim();
    try {
      await AsyncStorage.setItem(ASYNC_DEVICE_ID_KEY, cachedDeviceId);
    } catch {}
    return cachedDeviceId;
  }

  // 3. Nếu chưa có trong SecureStore, kiểm tra AsyncStorage dự phòng
  try {
    const asyncId = await AsyncStorage.getItem(ASYNC_DEVICE_ID_KEY);
    if (asyncId && asyncId.trim()) {
      deviceId = asyncId.trim();
      // Khôi phục lại vào SecureStore / Keychain
      try {
        await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId, SECURE_STORE_OPTIONS);
      } catch {}
      cachedDeviceId = deviceId;
      return cachedDeviceId;
    }
  } catch (err) {
    console.warn('Lỗi khi đọc AsyncStorage Device ID:', err);
  }

  // 4. Nếu là lần đầu chạy: Tạo Device ID mới duy nhất
  const rawUuid = generateUUID();
  const prefix = Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'AND' : 'DEV';
  deviceId = `${prefix}-${rawUuid}`;

  // 5. Lưu vào iOS Keychain qua SecureStore
  try {
    await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId, SECURE_STORE_OPTIONS);
  } catch (err) {
    console.error('Không thể lưu Device ID vào SecureStore:', err);
  }

  // 6. Lưu vào AsyncStorage dự phòng
  try {
    await AsyncStorage.setItem(ASYNC_DEVICE_ID_KEY, deviceId);
  } catch (err) {
    console.error('Không thể lưu Device ID vào AsyncStorage:', err);
  }

  cachedDeviceId = deviceId;
  return deviceId;
}

/**
 * Lấy thông tin model thiết bị cho việc ghi log/hiển thị
 */
export function getDeviceName(): string {
  const brand = Device.brand || '';
  const model = Device.modelName || '';
  return `${brand} ${model}`.trim() || Platform.OS;
}
