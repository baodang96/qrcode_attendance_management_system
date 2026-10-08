import React, { useState } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Button, Input, Card } from '@/components/ui';
import { useLoginMutation } from '@/hooks/mutations/useLoginMutation';
import { useAuthStore } from '@/stores/authStore';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const loginMutation = useLoginMutation();

  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      newErrors.email = 'Vui lòng nhập email hoặc mã số';
    }
    if (!password) {
      newErrors.password = 'Vui lòng nhập mật khẩu';
    } else if (password.length < 4) {
      newErrors.password = 'Mật khẩu phải từ 4 ký tự trở lên';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;

    try {
      const response = await loginMutation.mutateAsync({ email: email.trim(), password });
      // Redirect based on returned role
      if (response.role === 'ADMIN') {
        router.replace('/(admin)' as any);
      } else if (response.role === 'LECTURER') {
        router.replace('/(lecturer)' as any);
      } else {
        router.replace('/(student)' as any);
      }
    } catch (error) {
      // Login mutation onError already shows toast notification
    }
  };

  // Demo shortcut for fast testing without active backend running
  const handleQuickDemoLogin = (role: 'STUDENT' | 'LECTURER' | 'ADMIN') => {
    const demoUsers = {
      STUDENT: { email: 'student@attendance.com', name: 'Nguyễn Văn An' },
      LECTURER: { email: 'lecturer@attendance.com', name: 'ThS. Nguyễn Văn Giảng' },
      ADMIN: { email: 'admin@attendance.com', name: 'Quản trị viên Hệ thống' },
    };
    setEmail(demoUsers[role].email);
    setPassword('123456');
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          className="px-6 py-8"
        >
          {/* Header */}
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center mb-6 shadow-sm"
          >
            <Ionicons name="arrow-back" size={20} color="#022448" />
          </TouchableOpacity>

          <View className="mb-8">
            <View className="w-14 h-14 rounded-2xl bg-iuh-500 items-center justify-center mb-4 shadow-md">
              <Text className="text-white text-xl font-bold">IUH</Text>
            </View>
            <Text className="text-3xl font-extrabold text-figma-navy tracking-tight">
              Đăng nhập
            </Text>
            <Text className="text-sm text-figma-subtext mt-1">
              Sử dụng tài khoản sinh viên hoặc giảng viên IUH
            </Text>
          </View>

          {/* Form */}
          <Card variant="elevated" className="p-6 mb-4">
            <Input
              label="Email hoặc Mã số"
              placeholder="VD: 20012345@iuh.edu.vn"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              error={errors.email}
              leftIcon={
                <Ionicons name="mail-outline" size={20} color="#64748b" />
              }
            />

            <Input
              label="Mật khẩu"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              isPassword
              error={errors.password}
              leftIcon={
                <Ionicons name="lock-closed-outline" size={20} color="#64748b" />
              }
            />

            <Button
              title="Đăng nhập"
              variant="primary"
              size="lg"
              loading={loginMutation.isPending}
              onPress={handleLogin}
              fullWidth
              className="mt-2"
            />
          </Card>

          {/* Quick Fill For Testing */}
          <View className="bg-white/70 p-3 rounded-2xl border border-gray-200 mb-6">
            <Text className="text-xs font-semibold text-figma-muted mb-2 text-center">
              Điền nhanh tài khoản thử nghiệm:
            </Text>
            <View className="flex-row justify-between space-x-1">
              <Button
                title="SV mẫu"
                variant="ghost"
                size="sm"
                className="flex-1 py-1"
                onPress={() => handleQuickDemoLogin('STUDENT')}
              />
              <Button
                title="GV mẫu"
                variant="ghost"
                size="sm"
                className="flex-1 py-1"
                onPress={() => handleQuickDemoLogin('LECTURER')}
              />
              <Button
                title="Admin mẫu"
                variant="ghost"
                size="sm"
                className="flex-1 py-1"
                onPress={() => handleQuickDemoLogin('ADMIN')}
              />
            </View>
          </View>

          {/* Footer note */}
          <View className="items-center mt-auto">
            <Text className="text-xs text-figma-muted text-center">
              Cổng thông tin điểm danh điện tử IUH Smart Campus
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
