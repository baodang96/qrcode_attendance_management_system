import React from 'react';
import { View, Text, ViewProps } from 'react-native';

export type BadgeVariant = 'present' | 'late' | 'absent' | 'excused' | 'info' | 'default';

interface BadgeProps extends ViewProps {
  label: string;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'default',
  size = 'md',
  className = '',
  ...rest
}) => {
  const getBadgeStyles = () => {
    switch (variant) {
      case 'present':
        return {
          bg: 'bg-emerald-50 border-emerald-200',
          text: 'text-emerald-700',
          dot: 'bg-emerald-500',
        };
      case 'late':
        return {
          bg: 'bg-amber-50 border-amber-200',
          text: 'text-amber-700',
          dot: 'bg-amber-500',
        };
      case 'absent':
        return {
          bg: 'bg-rose-50 border-rose-200',
          text: 'text-rose-700',
          dot: 'bg-rose-500',
        };
      case 'excused':
        return {
          bg: 'bg-blue-50 border-blue-200',
          text: 'text-blue-700',
          dot: 'bg-blue-500',
        };
      case 'info':
        return {
          bg: 'bg-iuh-50 border-iuh-200',
          text: 'text-iuh-700',
          dot: 'bg-iuh-500',
        };
      case 'default':
      default:
        return {
          bg: 'bg-gray-100 border-gray-200',
          text: 'text-gray-700',
          dot: 'bg-gray-400',
        };
    }
  };

  const styles = getBadgeStyles();
  const isSm = size === 'sm';

  return (
    <View
      className={`flex-row items-center border rounded-full self-start ${styles.bg} ${
        isSm ? 'px-2 py-0.5' : 'px-2.5 py-1'
      } ${className}`}
      {...rest}
    >
      <View
        className={`rounded-full mr-1.5 ${styles.dot} ${
          isSm ? 'w-1.5 h-1.5' : 'w-2 h-2'
        }`}
      />
      <Text
        className={`font-semibold ${styles.text} ${
          isSm ? 'text-[11px]' : 'text-xs'
        }`}
      >
        {label}
      </Text>
    </View>
  );
};
