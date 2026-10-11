import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/authStore';

export default function IndexScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [loggingInRole, setLoggingInRole] = useState<string | null>(null);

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

  const handleRoleQuickLogin = async (role: 'STUDENT' | 'LECTURER' | 'ADMIN') => {
    setLoggingInRole(role);
    try {
      const creds = {
        STUDENT: { email: 'student1@attendance.com', password: 'student123' },
        LECTURER: { email: 'lecturer@attendance.com', password: 'lecturer123' },
        ADMIN: { email: 'admin@attendance.com', password: 'admin123' },
      }[role];

      await useAuthStore.getState().login(creds);
      if (role === 'ADMIN') {
        router.replace('/(admin)' as any);
      } else if (role === 'LECTURER') {
        router.replace('/(lecturer)' as any);
      } else {
        router.replace('/(student)' as any);
      }
    } catch {
      // Fallback navigation
      if (role === 'ADMIN') {
        router.push('/(admin)' as any);
      } else if (role === 'LECTURER') {
        router.push('/(lecturer)' as any);
      } else {
        router.push('/(student)' as any);
      }
    } finally {
      setLoggingInRole(null);
    }
  };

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
            Đăng nhập nhanh bằng tài khoản CSDL thật:
          </Text>
          <View className="flex-row justify-between space-x-2">
            <Button
              title={loggingInRole === 'STUDENT' ? '...' : 'Sinh viên'}
              variant="outline"
              size="sm"
              loading={loggingInRole === 'STUDENT'}
              className="flex-1 mr-1"
              onPress={() => handleRoleQuickLogin('STUDENT')}
            />
            <Button
              title={loggingInRole === 'LECTURER' ? '...' : 'Giảng viên'}
              variant="outline"
              size="sm"
              loading={loggingInRole === 'LECTURER'}
              className="flex-1 mx-1"
              onPress={() => handleRoleQuickLogin('LECTURER')}
            />
            <Button
              title={loggingInRole === 'ADMIN' ? '...' : 'Admin'}
              variant="outline"
              size="sm"
              loading={loggingInRole === 'ADMIN'}
              className="flex-1 ml-1"
              onPress={() => handleRoleQuickLogin('ADMIN')}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
