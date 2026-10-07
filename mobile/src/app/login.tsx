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

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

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
    setLoading(true);

    // Mock for Phase 1 UI test: show toast and allow entry
    setTimeout(() => {
      setLoading(false);
      Toast.show({
        type: 'success',
        text1: 'Đăng nhập thành công',
        text2: `Chào mừng ${email}!`,
      });
      // Route based on email pattern or default to student
      if (email.includes('admin')) {
        router.replace('/(admin)' as any);
      } else if (email.includes('gv') || email.includes('lecturer')) {
        router.replace('/(lecturer)' as any);
      } else {
        router.replace('/(student)' as any);
      }
    }, 800);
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
          <Card variant="elevated" className="p-6 mb-6">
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
              loading={loading}
              onPress={handleLogin}
              fullWidth
              className="mt-2"
            />
          </Card>

          {/* Help note */}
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
