import React from 'react';
import { View, Text } from 'react-native';
import { Link, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Không tìm thấy trang' }} />
      <SafeAreaView className="flex-1 bg-white items-center justify-center p-6">
        <Ionicons name="alert-circle-outline" size={64} color="#ba1a1a" className="mb-4" />
        <Text className="text-xl font-bold text-figma-navy text-center mb-2">
          Trang không tồn tại
        </Text>
        <Text className="text-sm text-figma-muted text-center mb-6">
          Đường dẫn bạn yêu cầu không tồn tại hoặc đã bị thay đổi.
        </Text>
        <Link href="/" className="text-base font-bold text-iuh-600 underline">
          Quay lại trang chủ
        </Link>
      </SafeAreaView>
    </>
  );
}
