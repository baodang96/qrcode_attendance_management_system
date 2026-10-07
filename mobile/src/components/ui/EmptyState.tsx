import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'file-tray-outline',
  title,
  description,
  actionTitle,
  onAction,
  className = '',
}) => {
  return (
    <View className={`items-center justify-center p-8 my-6 ${className}`}>
      <View className="w-16 h-16 rounded-full bg-iuh-50 items-center justify-center mb-4">
        <Ionicons name={icon} size={32} color="#0055c9" />
      </View>
      <Text className="text-lg font-bold text-figma-navy text-center mb-1">
        {title}
      </Text>
      {description && (
        <Text className="text-sm text-figma-muted text-center max-w-[280px] mb-4">
          {description}
        </Text>
      )}
      {actionTitle && onAction && (
        <Button
          title={actionTitle}
          onPress={onAction}
          size="sm"
          variant="outline"
          className="mt-2"
        />
      )}
    </View>
  );
};
