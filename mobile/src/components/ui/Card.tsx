import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';

interface CardProps extends ViewProps {
  children: React.ReactNode;
  variant?: 'elevated' | 'outlined' | 'flat';
  className?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'elevated',
  className = '',
  style,
  ...rest
}) => {
  const hasCustomBg = className.includes('bg-');
  const hasCustomPadding = className.includes('p-');

  const getVariantClass = () => {
    if (hasCustomBg) return '';
    switch (variant) {
      case 'outlined':
        return 'bg-white border border-gray-200';
      case 'flat':
        return 'bg-gray-50';
      case 'elevated':
      default:
        return 'bg-white';
    }
  };

  const paddingClass = hasCustomPadding ? '' : 'p-4.5';

  return (
    <View
      className={`rounded-2xl ${paddingClass} ${getVariantClass()} ${className}`.trim()}
      style={[variant === 'elevated' ? styles.elevation : null, style]}
      {...rest}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  elevation: {
    shadowColor: '#0055c9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
});
