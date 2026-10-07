import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  TouchableOpacityProps,
} from 'react-native';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  style,
  className = '',
  ...rest
}) => {
  const getVariantStyles = (): string => {
    switch (variant) {
      case 'primary':
        return 'bg-iuh-500 active:bg-iuh-600 border border-transparent';
      case 'secondary':
        return 'bg-iuh-100 active:bg-iuh-200 border border-transparent';
      case 'outline':
        return 'bg-transparent border border-iuh-500 active:bg-iuh-50';
      case 'danger':
        return 'bg-figma-rose active:bg-red-700 border border-transparent';
      case 'ghost':
        return 'bg-transparent active:bg-gray-100 border border-transparent';
      default:
        return 'bg-iuh-500';
    }
  };

  const getTextStyles = (): string => {
    switch (variant) {
      case 'primary':
      case 'danger':
        return 'text-white font-semibold';
      case 'secondary':
        return 'text-iuh-700 font-semibold';
      case 'outline':
      case 'ghost':
        return 'text-iuh-600 font-semibold';
      default:
        return 'text-white font-semibold';
    }
  };

  const getSizeStyles = (): string => {
    switch (size) {
      case 'sm':
        return 'py-2 px-3 rounded-lg text-sm';
      case 'md':
        return 'py-3.5 px-5 rounded-xl text-base';
      case 'lg':
        return 'py-4 px-6 rounded-2xl text-lg';
    }
  };

  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      disabled={isDisabled}
      className={`flex-row items-center justify-center ${getSizeStyles()} ${getVariantStyles()} ${
        fullWidth ? 'w-full' : ''
      } ${isDisabled ? 'opacity-50' : ''} ${className}`}
      style={style}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'danger' ? '#ffffff' : '#0055c9'}
          className="mr-2"
        />
      ) : (
        icon && iconPosition === 'left' && <>{icon}</>
      )}
      <Text className={`${getTextStyles()} ${icon ? 'mx-2' : ''}`}>
        {loading ? 'Đang xử lý...' : title}
      </Text>
      {!loading && icon && iconPosition === 'right' && <>{icon}</>}
    </TouchableOpacity>
  );
};
