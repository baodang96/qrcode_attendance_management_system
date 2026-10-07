import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';

export default function IndexScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      if (user.role === 'ADMIN') {
        router.replace('/(admin)' as any);
      } else if (user.role === 'LECTURER') {
        router.replace('/(lecturer)' as any);
      } else {
        router.replace('/(student)' as any);
      }
    }
  }, [isLoading, isAuthenticated, user, router]);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator size="large" color="#0055c9" />
        <Text className="text-sm text-figma-muted mt-3">Đang khởi tạo IUH Campus...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white items-center justify-between p-6">
      <View className="items-center mt-12">
        <View className="w-24 h-24 rounded-3xl bg-iuh-500 items-center justify-center shadow-lg shadow-iuh-500/30 mb-6">
          <Text className="text-white text-3xl font-extrabold tracking-wider">IUH</Text>
        </View>
        <Text className="text-2xl font-bold text-figma-navy text-center mb-2">
          IUH Smart Campus
        </Text>
        <Text className="text-sm text-figma-subtext text-center max-w-[280px]">
          Hệ thống Quản lý Điểm danh và Đánh giá Chuyên cần thông minh
        </Text>
      </View>

      <View className="w-full space-y-3 mb-8">
        <Button
          title="Đăng nhập ngay"
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => router.push('/login' as any)}
        />
        <View className="mt-4 pt-4 border-t border-gray-100">
          <Text className="text-xs text-center text-gray-400 mb-3">
            Điều hướng nhanh cho kiểm thử giao diện:
          </Text>
          <View className="flex-row justify-between space-x-2">
            <Button
              title="Student"
              variant="outline"
              size="sm"
              className="flex-1 mr-1"
              onPress={() => router.push('/(student)' as any)}
            />
            <Button
              title="Lecturer"
              variant="outline"
              size="sm"
              className="flex-1 mx-1"
              onPress={() => router.push('/(lecturer)' as any)}
            />
            <Button
              title="Admin"
              variant="outline"
              size="sm"
              className="flex-1 ml-1"
              onPress={() => router.push('/(admin)' as any)}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
