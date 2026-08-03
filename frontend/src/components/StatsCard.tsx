interface StatsCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  trendUp?: boolean;
  color?: 'primary' | 'accent' | 'warning' | 'danger';
}

const colorMap = {
  primary: 'from-primary-500/20 to-primary-600/20 border-primary-500/20',
  accent: 'from-accent-500/20 to-accent-600/20 border-accent-500/20',
  warning: 'from-yellow-500/20 to-yellow-600/20 border-yellow-500/20',
  danger: 'from-red-500/20 to-red-600/20 border-red-500/20',
};

const iconColorMap = {
  primary: 'text-primary-400',
  accent: 'text-accent-400',
  warning: 'text-yellow-400',
  danger: 'text-red-400',
};

export default function StatsCard({ label, value, icon, trend, trendUp, color = 'primary' }: StatsCardProps) {
  return (
    <div className={`bg-gradient-to-br ${colorMap[color]} border rounded-2xl p-6 hover:scale-[1.02] transition-all duration-300`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-surface-400 text-sm font-medium">{label}</p>
          <p className="text-3xl font-bold text-white mt-2">{value}</p>
          {trend && (
            <p className={`text-sm mt-2 font-medium ${trendUp ? 'text-accent-400' : 'text-red-400'}`}>
              {trendUp ? '↑' : '↓'} {trend}
            </p>
          )}
        </div>
        <div className={`${iconColorMap[color]} opacity-80`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
