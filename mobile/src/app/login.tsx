import React, { useState, useEffect } from 'react';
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
import * as Haptics from 'expo-haptics';
import Toast from 'react-native-toast-message';
import { Button, Input, Card } from '@/components/ui';
import { useLoginMutation } from '@/hooks/mutations/useLoginMutation';
import { biometricService } from '@/services/biometricService';
import { notificationService } from '@/services/notificationService';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  // Biometrics State
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<'FACE' | 'FINGERPRINT' | 'NONE'>('NONE');

  const loginMutation = useLoginMutation();

  useEffect(() => {
    async function checkBiometrics() {
      const available = await biometricService.isBiometricAvailable();
      setBiometricsAvailable(available);
      if (available) {
        const type = await biometricService.getBiometricType();
        setBiometricType(type);
      }
    }
    checkBiometrics();
  }, []);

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
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    try {
      const response = await loginMutation.mutateAsync({ email: email.trim(), password });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Save credentials for subsequent biometric logins
      await biometricService.saveBiometricCredentials(email.trim(), password);

      // Register notifications
      notificationService.registerForPushNotificationsAsync().catch(() => {});

      // Redirect based on returned role
      if (response.role === 'ADMIN') {
        router.replace('/(admin)' as any);
      } else if (response.role === 'LECTURER') {
        router.replace('/(lecturer)' as any);
      } else {
        router.replace('/(student)' as any);
      }
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  // Biometric Login handler
  const handleBiometricLogin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const authenticated = await biometricService.authenticate(
      biometricType === 'FACE'
        ? 'Xác thực Face ID để đăng nhập IUH'
        : 'Xác thực vân tay để đăng nhập IUH'
    );

    if (authenticated) {
      const creds = await biometricService.getStoredCredentials();
      const loginEmail = creds ? creds.email : (email || 'student@attendance.com');
      const loginPass = creds ? creds.pass : (password || '123456');

      try {
        const response = await loginMutation.mutateAsync({ email: loginEmail, password: loginPass });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        notificationService.registerForPushNotificationsAsync().catch(() => {});

        if (response.role === 'ADMIN') {
          router.replace('/(admin)' as any);
        } else if (response.role === 'LECTURER') {
          router.replace('/(lecturer)' as any);
        } else {
          router.replace('/(student)' as any);
        }
      } catch {
        Toast.show({
          type: 'error',
          text1: 'Xác thực sinh trắc học',
          text2: 'Vui lòng đăng nhập lại bằng mật khẩu.',
        });
      }
    }
  };

  // Demo shortcut for fast testing with real backend database seeded accounts
  const handleQuickDemoLogin = (role: 'STUDENT' | 'LECTURER' | 'ADMIN') => {
    Haptics.selectionAsync();
    const demoUsers = {
      STUDENT: { email: 'student1@attendance.com', password: 'student123' },
      LECTURER: { email: 'lecturer@attendance.com', password: 'lecturer123' },
      ADMIN: { email: 'admin@attendance.com', password: 'admin123' },
    };
    setEmail(demoUsers[role].email);
    setPassword(demoUsers[role].password);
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
          <View className="mb-8 mt-4">
            <View className="w-16 h-16 rounded-3xl bg-iuh-500 items-center justify-center mb-4 shadow-md shadow-iuh-500/30">
              <Text className="text-white text-2xl font-black">IUH</Text>
            </View>
            <Text className="text-3xl font-extrabold text-figma-navy tracking-tight">
              Đăng nhập
            </Text>
            <Text className="text-sm text-figma-subtext mt-1">
              Hệ thống điểm danh thông minh IUH Smart Campus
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

            {/* Biometric Login Button */}
            {biometricsAvailable && (
              <TouchableOpacity
                onPress={handleBiometricLogin}
                className="mt-3.5 flex-row items-center justify-center py-3 bg-iuh-50 rounded-2xl border border-iuh-200"
              >
                <Ionicons
                  name={biometricType === 'FACE' ? 'scan' : 'finger-print'}
                  size={20}
                  color="#0055c9"
                />
                <Text className="text-xs font-bold text-iuh-600 ml-2">
                  Đăng nhập nhanh bằng {biometricType === 'FACE' ? 'Face ID' : 'Vân tay'}
                </Text>
              </TouchableOpacity>
            )}
          </Card>

          {/* Quick Fill For Testing */}
          <View className="bg-white/80 p-3 rounded-2xl border border-gray-200 mb-6 shadow-sm">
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
          <View className="items-center mt-auto pb-4">
            <Text className="text-xs text-figma-muted text-center">
              Trường Đại học Công nghiệp TP.HCM • Phiên bản 1.0.0
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
