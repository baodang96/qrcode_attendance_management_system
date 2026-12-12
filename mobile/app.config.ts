import { ExpoConfig, ConfigContext } from 'expo/config';

// Node.js build-time modules
const fs = (typeof require !== 'undefined' ? require('fs') : null);
const path = (typeof require !== 'undefined' ? require('path') : null);

// Config plugin to enable HTTP cleartext traffic for local network (Wi-Fi) testing
const withCleartextTraffic = (baseConfig: ExpoConfig): ExpoConfig => {
  try {
    const { withAndroidManifest } = require('@expo/config-plugins');
    return withAndroidManifest(baseConfig, (modConfig: any) => {
      const mainApp = modConfig.modResults?.manifest?.application?.[0];
      if (mainApp?.$) {
        mainApp.$['android:usesCleartextTraffic'] = 'true';
      }
      return modConfig;
    });
  } catch {
    return baseConfig;
  }
};

export default ({ config }: ConfigContext): ExpoConfig => {
  const hasGoogleServices =
    fs && path
      ? fs.existsSync(path.resolve(process.cwd(), 'google-services.json'))
      : false;

  const resolvedConfig: ExpoConfig = {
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
        NSCameraUsageDescription: 'Ứng dụng cần quyền sử dụng Camera để quét mã QR điểm danh và chụp ảnh gửi tin nhắn.',
        NSPhotoLibraryUsageDescription: 'Ứng dụng cần quyền truy cập thư viện ảnh để đính kèm hình ảnh trong tin nhắn.',
      },
    },
    android: {
      adaptiveIcon: {
        backgroundColor: '#0055C9',
        foregroundImage: './assets/images/android-icon-foreground.png',
        backgroundImage: './assets/images/android-icon-background.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      package: 'vn.edu.iuh.attendance',
      permissions: [
        'CAMERA',
        'POST_NOTIFICATIONS',
        'VIBRATE',
        'RECEIVE_BOOT_COMPLETED',
      ],
      ...(hasGoogleServices || process.env.GOOGLE_SERVICES_JSON
        ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json' }
        : {}),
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
        'expo-image-picker',
        {
          photosPermission: 'Ứng dụng cần quyền truy cập thư viện ảnh để đính kèm hình ảnh trong tin nhắn.',
          cameraPermission: 'Ứng dụng cần quyền sử dụng Camera để chụp ảnh gửi tin nhắn.',
        },
      ],
      [
        'expo-splash-screen',
        {
          backgroundColor: '#0055c9',
          image: './assets/images/splash-icon.png',
          imageWidth: 120,
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/images/notification-icon.png',
          color: '#0055c9',
          defaultChannel: 'iuh-attendance-channel',
        },
      ],
      'expo-secure-store',
      'expo-sharing',
    ],
  extra: {
    apiUrl:
      process.env.EXPO_PUBLIC_API_URL ||
      'https://iuh-attendance.zalolite.app/api',
    eas: {
      projectId: '669ad221-64bf-49ed-9b44-bd6f64069c35',
    },
  },
    experiments: {
      typedRoutes: true,
    },
  };

  return withCleartextTraffic(resolvedConfig);
};
