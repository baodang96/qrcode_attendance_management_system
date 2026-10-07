import React from 'react';
import { View, Text } from 'react-native';
import { BaseToastProps } from 'react-native-toast-message';
import { Ionicons } from '@expo/vector-icons';

export const toastConfig = {
  success: ({ text1, text2 }: BaseToastProps) => (
    <View className="w-[90%] bg-white border border-emerald-200 rounded-2xl p-4 shadow-lg flex-row items-center">
      <View className="w-10 h-10 rounded-full bg-emerald-50 items-center justify-center mr-3">
        <Ionicons name="checkmark-circle" size={24} color="#10b981" />
      </View>
      <View className="flex-1">
        {text1 ? <Text className="font-bold text-figma-navy text-sm">{text1}</Text> : null}
        {text2 ? <Text className="text-figma-subtext text-xs mt-0.5">{text2}</Text> : null}
      </View>
    </View>
  ),
  error: ({ text1, text2 }: BaseToastProps) => (
    <View className="w-[90%] bg-white border border-rose-200 rounded-2xl p-4 shadow-lg flex-row items-center">
      <View className="w-10 h-10 rounded-full bg-rose-50 items-center justify-center mr-3">
        <Ionicons name="alert-circle" size={24} color="#ba1a1a" />
      </View>
      <View className="flex-1">
        {text1 ? <Text className="font-bold text-figma-navy text-sm">{text1}</Text> : null}
        {text2 ? <Text className="text-figma-subtext text-xs mt-0.5">{text2}</Text> : null}
      </View>
    </View>
  ),
  info: ({ text1, text2 }: BaseToastProps) => (
    <View className="w-[90%] bg-white border border-iuh-200 rounded-2xl p-4 shadow-lg flex-row items-center">
      <View className="w-10 h-10 rounded-full bg-iuh-50 items-center justify-center mr-3">
        <Ionicons name="information-circle" size={24} color="#0055c9" />
      </View>
      <View className="flex-1">
        {text1 ? <Text className="font-bold text-figma-navy text-sm">{text1}</Text> : null}
        {text2 ? <Text className="text-figma-subtext text-xs mt-0.5">{text2}</Text> : null}
      </View>
    </View>
  ),
};
