import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const BIOMETRIC_ENABLED_KEY = 'biometric_login_enabled';
const BIOMETRIC_SAVED_EMAIL_KEY = 'biometric_saved_email';
const BIOMETRIC_SAVED_PASS_KEY = 'biometric_saved_password';

export const biometricService = {
  /**
   * Check if the device hardware supports biometrics and is enrolled
   */
  async isBiometricAvailable(): Promise<boolean> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      return hasHardware && isEnrolled;
    } catch {
      return false;
    }
  },

  /**
   * Get biometrics type (Face ID, Fingerprint, etc.)
   */
  async getBiometricType(): Promise<'FACE' | 'FINGERPRINT' | 'NONE'> {
    try {
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        return 'FACE';
      }
      if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        return 'FINGERPRINT';
      }
      return 'NONE';
    } catch {
      return 'NONE';
    }
  },

  /**
   * Authenticate with biometrics prompt
   */
  async authenticate(promptMessage: string = 'Xác thực sinh trắc học để tiếp tục'): Promise<boolean> {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Hủy',
        disableDeviceFallback: false,
      });
      return result.success;
    } catch {
      return false;
    }
  },

  /**
   * Check if user enabled biometric login in settings
   */
  async isBiometricLoginEnabled(): Promise<boolean> {
    try {
      const val = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
      return val === 'true';
    } catch {
      return false;
    }
  },

  /**
   * Save credentials for quick biometric login
   */
  async saveBiometricCredentials(email: string, pass: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
      await SecureStore.setItemAsync(BIOMETRIC_SAVED_EMAIL_KEY, email);
      await SecureStore.setItemAsync(BIOMETRIC_SAVED_PASS_KEY, pass);
    } catch (e) {
      console.warn('Failed to store biometric credentials', e);
    }
  },

  /**
   * Get saved credentials after successful biometrics authentication
   */
  async getStoredCredentials(): Promise<{ email: string; pass: string } | null> {
    try {
      const email = await SecureStore.getItemAsync(BIOMETRIC_SAVED_EMAIL_KEY);
      const pass = await SecureStore.getItemAsync(BIOMETRIC_SAVED_PASS_KEY);
      if (email && pass) {
        return { email, pass };
      }
      return null;
    } catch {
      return null;
    }
  },

  /**
   * Disable biometric login and remove stored credentials
   */
  async disableBiometricLogin(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(BIOMETRIC_ENABLED_KEY);
      await SecureStore.deleteItemAsync(BIOMETRIC_SAVED_EMAIL_KEY);
      await SecureStore.deleteItemAsync(BIOMETRIC_SAVED_PASS_KEY);
    } catch (e) {
      console.warn('Failed to clear biometric credentials', e);
    }
  },
};
