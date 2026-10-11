import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'IUH Attendance',
  slug: 'iuh-attendance-mobile',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'iuhattendance',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'vn.edu.iuh.attendance',
    infoPlist: {
      NSCameraUsageDescription: 'Ứng dụng cần quyền sử dụng Camera để quét mã QR điểm danh.',
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    package: 'vn.edu.iuh.attendance',
    permissions: ['CAMERA'],
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-camera',
      {
        cameraPermission: 'Ứng dụng cần quyền sử dụng Camera để quét mã QR điểm danh.',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0055c9',
        image: './assets/images/splash-icon.png',
        imageWidth: 100,
      },
    ],
    'expo-secure-store',
    'expo-sharing',
  ],
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8386/api',
    eas: {
      projectId: '',
    },
  },
  experiments: {
    typedRoutes: true,
  },
});
