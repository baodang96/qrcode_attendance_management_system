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

const colorStyles: Record<StatsCardColor, { bg: string; border: string; valueColor: string; trendColor: string }> = {
  primary: {
    bg: '#eff6ff',
    border: '#dbeafe',
    valueColor: '#0055c9',
    trendColor: '#0055c9',
  },
  accent: {
    bg: '#ecfdf5',
    border: '#d1fae5',
    valueColor: '#059669',
    trendColor: '#059669',
  },
  warning: {
    bg: '#fffbeb',
    border: '#fef3c7',
    valueColor: '#d97706',
    trendColor: '#d97706',
  },
  danger: {
    bg: '#fff1f2',
    border: '#ffe4e6',
    valueColor: '#e11d48',
    trendColor: '#e11d48',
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
      style={[
        styles.card,
        {
          backgroundColor: current.bg,
          borderColor: current.border,
        },
      ]}
      className={className}
    >
      <View style={styles.headerRow}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        <View style={styles.iconContainer}>
          {icon}
        </View>
      </View>

      <Text style={[styles.valueText, { color: current.valueColor }]}>
        {value}
      </Text>

      {trend ? (
        <View style={styles.trendRow}>
          <Text
            style={[
              styles.trendText,
              { color: trendUp ? '#059669' : '#e11d48' },
            ]}
          >
            {trendUp ? '↑ ' : '↓ '}
            {trend}
          </Text>
        </View>
      ) : (
        <View style={{ height: 18 }} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    paddingBottom: 16,
    minHeight: 130,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginRight: 6,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  valueText: {
    fontSize: 26,
    fontWeight: '800',
    marginVertical: 2,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
  },
});
