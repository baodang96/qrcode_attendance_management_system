import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  isPassword?: boolean;
  className?: string;
  containerClassName?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  isPassword = false,
  className = '',
  containerClassName = '',
  secureTextEntry,
  ...rest
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View className={`w-full mb-3.5 ${containerClassName}`}>
      {label && (
        <Text className="text-sm font-medium text-figma-navy mb-1.5">
          {label}
        </Text>
      )}

      <View
        className={`flex-row items-center bg-white border rounded-xl px-3.5 py-1 ${
          error
            ? 'border-figma-rose'
            : isFocused
            ? 'border-iuh-500'
            : 'border-gray-200'
        }`}
      >
        {leftIcon && <View className="mr-2.5">{leftIcon}</View>}

        <TextInput
          placeholderTextColor="#94a3b8"
          secureTextEntry={isPassword ? !showPassword : secureTextEntry}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className={`flex-1 text-base text-figma-navy py-2.5 ${className}`}
          {...rest}
        />

        {isPassword ? (
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="p-1"
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color="#64748b"
            />
          </TouchableOpacity>
        ) : (
          rightIcon && <View className="ml-2.5">{rightIcon}</View>
        )}
      </View>

      {error ? (
        <Text className="text-xs text-figma-rose mt-1 ml-1 font-medium">{error}</Text>
      ) : helperText ? (
        <Text className="text-xs text-figma-muted mt-1 ml-1">{helperText}</Text>
      ) : null}
    </View>
  );
};
