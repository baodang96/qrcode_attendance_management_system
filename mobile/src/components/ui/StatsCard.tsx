import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export type StatsCardColor = 'primary' | 'accent' | 'warning' | 'danger';

interface StatsCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  trendUp?: boolean;
  color?: StatsCardColor;
  className?: string;
}

const colorStyles: Record<StatsCardColor, { bg: string; border: string; valueColor: string }> = {
  primary: {
    bg: 'bg-blue-50',
    border: 'border-blue-100',
    valueColor: 'text-iuh-600',
  },
  accent: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-100',
    valueColor: 'text-emerald-600',
  },
  warning: {
    bg: 'bg-amber-50',
    border: 'border-amber-100',
    valueColor: 'text-amber-600',
  },
  danger: {
    bg: 'bg-rose-50',
    border: 'border-rose-100',
    valueColor: 'text-rose-600',
  },
};

export const StatsCard: React.FC<StatsCardProps> = ({
  label,
  value,
  icon,
  trend,
  trendUp,
  color = 'primary',
  className = '',
}) => {
  const current = colorStyles[color];

  return (
    <View
      className={`rounded-2xl p-4.5 border ${current.bg} ${current.border} ${className}`}
      style={styles.card}
    >
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-xs font-medium text-figma-subtext uppercase tracking-wider">
          {label}
        </Text>
        <View className="p-2 rounded-xl bg-white shadow-sm">
          {icon}
        </View>
      </View>

      <Text className={`text-2xl font-bold ${current.valueColor}`}>
        {value}
      </Text>

      {trend && (
        <View className="flex-row items-center mt-2">
          <Text
            className={`text-xs font-semibold ${
              trendUp ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {trendUp ? '↑ ' : '↓ '}
            {trend}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
});
