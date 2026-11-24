import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CourseLessonDto } from '@/types';

export type ScheduleViewMode = 'DAY' | 'WEEK' | 'MONTH';

interface MobileScheduleViewProps {
  role: 'STUDENT' | 'LECTURER';
  lessons: CourseLessonDto[];
  selectedSemester?: string;
  onLessonPress: (lesson: CourseLessonDto) => void;
}

const SHORT_WEEKDAYS = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];
const MON_FIRST_LABELS = ['Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7', 'CN'];

function toLocalISO(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toLocalISO(d);
}

function getMondayISO(iso: string): string {
  const d = parseISO(iso);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toLocalISO(d);
}

function getISOWeekNumber(iso: string): number {
  const d = parseISO(iso);
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function formatDayPill(iso: string, includeYear = false): string {
  const d = parseISO(iso);
  const wd = SHORT_WEEKDAYS[d.getDay()];
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return includeYear ? `${wd}, ${dd}/${mm}/${d.getFullYear()}` : `${wd}, ${dd}/${mm}`;
}

function shiftLabelOf(lesson: CourseLessonDto): string {
  if (lesson.shift === 'SANG' || lesson.startPeriod <= 6) return 'Ca Sáng';
  if (lesson.shift === 'CHIEU' || lesson.startPeriod <= 12) return 'Ca Chiều';
  return 'Ca Tối';
}

export function MobileScheduleView({
  role,
  lessons,
  selectedSemester,
  onLessonPress,
}: MobileScheduleViewProps) {
  const todayISO = useMemo(() => toLocalISO(new Date()), []);
  const [viewMode, setViewMode] = useState<ScheduleViewMode>('WEEK');
  const [selectedDateISO, setSelectedDateISO] = useState<string>(todayISO);
  const [weekDayFilter, setWeekDayFilter] = useState<string | null>(null);

  const scopedLessons = useMemo(() => {
    return (lessons || []).filter((l) => {
      if (
        selectedSemester &&
        selectedSemester !== 'Tất cả' &&
        selectedSemester !== 'ALL' &&
        l.semesterName &&
        l.semesterName !== selectedSemester
      ) {
        return false;
      }
      return true;
    });
  }, [lessons, selectedSemester]);

  const lessonsByDate = useMemo(() => {
    const map = new Map<string, CourseLessonDto[]>();
    scopedLessons.forEach((l) => {
      const list = map.get(l.lessonDate) || [];
      list.push(l);
      map.set(l.lessonDate, list);
    });
    map.forEach((list) => list.sort((a, b) => a.startPeriod - b.startPeriod));
    return map;
  }, [scopedLessons]);

  const mondayISO = useMemo(() => getMondayISO(selectedDateISO), [selectedDateISO]);

  const weekStripDays = useMemo(() => {
    return MON_FIRST_LABELS.map((label, idx) => {
      const dateISO = addDays(mondayISO, idx);
      const dayLessons = lessonsByDate.get(dateISO) || [];
      return {
        label,
        dateISO,
        dayNum: dateISO.slice(8, 10),
        hasLessons: dayLessons.length > 0,
        isToday: dateISO === todayISO,
        isWeekend: idx >= 5,
      };
    });
  }, [mondayISO, lessonsByDate, todayISO]);

  const monthCursor = useMemo(() => {
    const d = parseISO(selectedDateISO);
    return { year: d.getFullYear(), month: d.getMonth() }; // 0-indexed month
  }, [selectedDateISO]);

  const monthCalendarCells = useMemo(() => {
    const { year, month } = monthCursor;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const cells: Array<{ dateISO: string | null; dayNum: number | null; hasLessons: boolean }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateISO: null, dayNum: null, hasLessons: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        dateISO: iso,
        dayNum: day,
        hasLessons: (lessonsByDate.get(iso) || []).length > 0,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateISO: null, dayNum: null, hasLessons: false });
    }
    return cells;
  }, [monthCursor, lessonsByDate]);

  // Grouped dates to render below controls
  const groupedDateSections = useMemo(() => {
    if (viewMode === 'DAY') {
      const items = lessonsByDate.get(selectedDateISO) || [];
      return items.length > 0 ? [{ dateISO: selectedDateISO, items }] : [];
    }

    if (viewMode === 'WEEK') {
      const targets = weekDayFilter
        ? [weekDayFilter]
        : weekStripDays.map((d) => d.dateISO);
      return targets
        .map((dateISO) => ({
          dateISO,
          items: lessonsByDate.get(dateISO) || [],
        }))
        .filter((g) => g.items.length > 0);
    }

    // MONTH view: display dates in the current month starting from selectedDateISO (Image 4 style)
    const monthPrefix = `${monthCursor.year}-${String(monthCursor.month + 1).padStart(2, '0')}-`;
    const allDatesInMonth = Array.from(lessonsByDate.keys())
      .filter((d) => d.startsWith(monthPrefix))
      .sort();
    const fromSelected = allDatesInMonth.filter((d) => d >= selectedDateISO);
    const finalDates = fromSelected.length > 0 ? fromSelected : allDatesInMonth;

    return finalDates.map((dateISO) => ({
      dateISO,
      items: lessonsByDate.get(dateISO) || [],
    }));
  }, [viewMode, selectedDateISO, lessonsByDate, weekDayFilter, weekStripDays, monthCursor]);

  const nearestLessonDate = useMemo(() => {
    if (scopedLessons.length === 0) return null;
    const sorted = [...scopedLessons].sort((a, b) => a.lessonDate.localeCompare(b.lessonDate));
    const upcoming = sorted.find((l) => l.lessonDate >= todayISO);
    return upcoming ? upcoming.lessonDate : sorted[sorted.length - 1].lessonDate;
  }, [scopedLessons, todayISO]);

  const handleStep = (direction: -1 | 1) => {
    if (viewMode === 'DAY') {
      setSelectedDateISO((prev) => addDays(prev, direction));
    } else if (viewMode === 'WEEK') {
      setWeekDayFilter(null);
      setSelectedDateISO((prev) => addDays(prev, direction * 7));
    } else {
      const d = parseISO(selectedDateISO);
      d.setDate(1);
      d.setMonth(d.getMonth() + direction);
      setSelectedDateISO(toLocalISO(d));
    }
  };

  const getLessonStyle = (lesson: CourseLessonDto) => {
    const hasOpenQr = lesson.sessionStatus === 'ACTIVE' || lesson.sessionStatus === 'REOPENED';

    if (role === 'STUDENT') {
      if (hasOpenQr) {
        return {
          accentColor: '#10b981',
          badgeBg: '#dcfce7',
          badgeTextColor: '#15803d',
          statusText: 'Đang mở QR',
        };
      }
      if (lesson.myAttendanceStatus === 'VERIFIED') {
        return {
          accentColor: '#10b981',
          badgeBg: '#d1fae5',
          badgeTextColor: '#065f46',
          statusText: 'Có mặt',
        };
      }
      if (lesson.myAttendanceStatus === 'LATE') {
        return {
          accentColor: '#f59e0b',
          badgeBg: '#fef3c7',
          badgeTextColor: '#92400e',
          statusText: 'Đi trễ',
        };
      }
      if (lesson.myAttendanceStatus === 'EXCUSED') {
        return {
          accentColor: '#0055c9',
          badgeBg: '#e5eeff',
          badgeTextColor: '#0055c9',
          statusText: 'Có phép',
        };
      }
      if (lesson.myAttendanceStatus === 'ABSENT') {
        return {
          accentColor: '#ef4444',
          badgeBg: '#fee2e2',
          badgeTextColor: '#b91c1c',
          statusText: 'Vắng mặt',
        };
      }
      if (lesson.status === 'MISSED') {
        return {
          accentColor: '#94a3b8',
          badgeBg: '#f1f5f9',
          badgeTextColor: '#475569',
          statusText: 'Không điểm danh',
        };
      }
      return {
        accentColor: '#0055c9',
        badgeBg: '#e5eeff',
        badgeTextColor: '#0055c9',
        statusText: lesson.status === 'IN_PROGRESS' ? 'Đang diễn ra' : 'Sắp học',
      };
    }

    // LECTURER visual
    if (hasOpenQr) {
      return {
        accentColor: '#10b981',
        badgeBg: '#10b981',
        badgeTextColor: '#ffffff',
        statusText: lesson.sessionStatus === 'REOPENED' ? 'Đang gia hạn QR' : 'Đang chiếu QR',
      };
    }
    if (lesson.canCreateQr) {
      return {
        accentColor: '#10b981',
        badgeBg: '#dcfce7',
        badgeTextColor: '#047857',
        statusText: 'Nhấn tạo QR ngay',
      };
    }
    if (lesson.sessionId) {
      return {
        accentColor: '#0055c9',
        badgeBg: lesson.canReopen ? '#fef3c7' : '#e5eeff',
        badgeTextColor: lesson.canReopen ? '#92400e' : '#0055c9',
        statusText: lesson.canReopen ? 'Có thể gia hạn' : 'Đã điểm danh',
      };
    }
    if (lesson.status === 'MISSED') {
      return {
        accentColor: '#94a3b8',
        badgeBg: '#f1f5f9',
        badgeTextColor: '#475569',
        statusText: 'Bỏ trống',
      };
    }
    return {
      accentColor: '#0055c9',
      badgeBg: '#e5eeff',
      badgeTextColor: '#0055c9',
      statusText: lesson.status === 'IN_PROGRESS' ? 'Đang trong tiết' : 'Sắp diễn ra',
    };
  };

  const renderLessonCard = (lesson: CourseLessonDto) => {
    const visual = getLessonStyle(lesson);
    return (
      <TouchableOpacity
        key={lesson.id}
        activeOpacity={0.78}
        onPress={() => onLessonPress(lesson)}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 18,
          marginBottom: 10,
          flexDirection: 'row',
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: '#e2e8f0',
          shadowColor: '#022448',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        {/* Left Vertical Accent Bar matching Images 2, 3, 4 */}
        <View style={{ width: 5, backgroundColor: visual.accentColor }} />

        <View className="flex-1 p-3.5">
          {/* Top Badge Row */}
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <View className="flex-row items-center bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100 mr-2">
                <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5" />
                <Text className="text-[11px] font-bold text-emerald-700">
                  {role === 'LECTURER' ? 'Lịch dạy' : 'Lịch học'} • Buổi {lesson.lessonOrder}
                </Text>
              </View>
              <Text className="text-[11px] font-semibold text-figma-muted">
                {shiftLabelOf(lesson)}
              </Text>
            </View>

            <View
              style={{
                backgroundColor: visual.badgeBg,
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: visual.badgeTextColor, fontSize: 10, fontWeight: '700' }}>
                {visual.statusText}
              </Text>
            </View>
          </View>

          {/* Subject & Course Code Title */}
          <Text className="text-sm font-extrabold text-figma-navy mb-2" numberOfLines={2}>
            {lesson.courseCode ? `${lesson.courseCode} - ` : ''}
            {lesson.subjectName || lesson.courseName}
          </Text>

          {/* Aligned Key-Value Rows matching Images 2, 3, 4 */}
          <View className="space-y-1">
            <View className="flex-row items-center">
              <Text className="w-24 text-xs text-figma-muted">Tiết:</Text>
              <Text className="flex-1 text-xs font-bold text-figma-navy">
                {lesson.startPeriod} - {lesson.endPeriod}{' '}
                <Text className="font-medium text-figma-subtext">
                  ({lesson.startTime} - {lesson.endTime})
                </Text>
              </Text>
            </View>

            <View className="flex-row items-center">
              <Text className="w-24 text-xs text-figma-muted">Lớp học:</Text>
              <Text className="flex-1 text-xs font-semibold text-figma-navy" numberOfLines={1}>
                {lesson.courseName}
              </Text>
            </View>

            {role === 'STUDENT' ? (
              <View className="flex-row items-center">
                <Text className="w-24 text-xs text-figma-muted">Giảng viên:</Text>
                <Text className="flex-1 text-xs font-semibold text-figma-navy" numberOfLines={1}>
                  {lesson.lecturerName || 'Giảng viên IUH'}
                </Text>
              </View>
            ) : (
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center flex-1">
                  <Text className="w-24 text-xs text-figma-muted">Điểm danh:</Text>
                  <Text className="flex-1 text-xs font-bold text-[#0055c9]">
                    {lesson.sessionId
                      ? `${lesson.attendanceCount ?? 0}/${lesson.enrolledCount ?? 0} SV`
                      : `Sĩ số ${lesson.enrolledCount ?? 0} SV • Chưa tạo QR`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color="#94a3b8" />
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View className="mb-5">
      {/* Header Label */}
      <View className="flex-row items-center justify-between mb-2.5">
        <Text className="text-base font-bold text-figma-navy">
          {role === 'STUDENT' ? 'Lịch học của bạn' : 'Lịch giảng dạy'}
        </Text>
        <TouchableOpacity
          onPress={() => {
            setWeekDayFilter(null);
            setSelectedDateISO(todayISO);
          }}
          className="px-2.5 py-1 rounded-full bg-iuh-50 border border-iuh-200"
        >
          <Text className="text-[11px] font-bold text-[#0055c9]">Hôm nay</Text>
        </TouchableOpacity>
      </View>

      {/* Top Navigation & Segmented Switcher Bar (Images 2, 3, 4) */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center flex-1 mr-2">
          <TouchableOpacity
            onPress={() => handleStep(-1)}
            className="w-7 h-7 rounded-lg bg-white border border-gray-200 items-center justify-center mr-1.5"
          >
            <Ionicons name="chevron-back" size={15} color="#022448" />
          </TouchableOpacity>

          <Text className="text-xs font-extrabold text-figma-navy" numberOfLines={1}>
            {viewMode === 'DAY'
              ? formatDayPill(selectedDateISO, true)
              : viewMode === 'WEEK'
              ? `${parseISO(mondayISO).getFullYear()} • Tuần ${getISOWeekNumber(mondayISO)}`
              : `tháng ${monthCursor.month + 1}, ${monthCursor.year}`}
          </Text>

          <TouchableOpacity
            onPress={() => handleStep(1)}
            className="w-7 h-7 rounded-lg bg-white border border-gray-200 items-center justify-center ml-1.5"
          >
            <Ionicons name="chevron-forward" size={15} color="#022448" />
          </TouchableOpacity>
        </View>

        {/* Segmented Tabs: Ngày | Tuần | Tháng */}
        <View className="flex-row bg-white rounded-xl p-1 border border-gray-200 shadow-xs">
          {(
            [
              { key: 'DAY', label: 'Ngày' },
              { key: 'WEEK', label: 'Tuần' },
              { key: 'MONTH', label: 'Tháng' },
            ] as const
          ).map((tab) => {
            const active = viewMode === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => {
                  setViewMode(tab.key);
                  setWeekDayFilter(null);
                }}
                style={{
                  backgroundColor: active ? '#022448' : 'transparent',
                  paddingHorizontal: 11,
                  paddingVertical: 5,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: active ? '#ffffff' : '#64748b',
                  }}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* WEEK STRIP (Image 3) */}
      {viewMode === 'WEEK' && (
        <View className="flex-row justify-between mb-3.5">
          {weekStripDays.map((day) => {
            const isSelected = weekDayFilter
              ? weekDayFilter === day.dateISO
              : day.dateISO === selectedDateISO;
            return (
              <TouchableOpacity
                key={day.dateISO}
                onPress={() => {
                  setWeekDayFilter((prev) => (prev === day.dateISO ? null : day.dateISO));
                  setSelectedDateISO(day.dateISO);
                }}
                style={{
                  flex: 1,
                  marginHorizontal: 2,
                  paddingVertical: 8,
                  borderRadius: 14,
                  alignItems: 'center',
                  backgroundColor: isSelected ? '#022448' : '#ffffff',
                  borderWidth: 1,
                  borderColor: isSelected ? '#022448' : day.isToday ? '#0055c9' : '#e2e8f0',
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '700',
                    color: isSelected
                      ? 'rgba(255,255,255,0.85)'
                      : day.isWeekend
                      ? '#dc2626'
                      : '#64748b',
                  }}
                >
                  {day.label}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '800',
                    marginTop: 2,
                    color: isSelected ? '#ffffff' : '#022448',
                  }}
                >
                  {day.dayNum}
                </Text>
                <View
                  style={{
                    width: 14,
                    height: 3,
                    borderRadius: 2,
                    marginTop: 4,
                    backgroundColor: day.hasLessons
                      ? isSelected
                        ? '#34d399'
                        : '#f97316'
                      : 'transparent',
                  }}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* MONTH CALENDAR GRID (Image 4) */}
      {viewMode === 'MONTH' && (
        <View className="bg-white rounded-2xl p-3 border border-gray-200 mb-4 shadow-xs">
          {/* Weekday Headers */}
          <View className="flex-row mb-2">
            {MON_FIRST_LABELS.map((wd, idx) => (
              <View key={wd} style={{ width: '14.285%', alignItems: 'center' }}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: idx >= 5 ? '#dc2626' : '#475569',
                  }}
                >
                  {wd}
                </Text>
              </View>
            ))}
          </View>

          {/* Days Matrix */}
          <View className="flex-row flex-wrap">
            {monthCalendarCells.map((cell, idx) => {
              if (!cell.dateISO || !cell.dayNum) {
                return <View key={`empty-${idx}`} style={{ width: '14.285%', height: 40 }} />;
              }
              const isSelected = cell.dateISO === selectedDateISO;
              const isToday = cell.dateISO === todayISO;
              return (
                <TouchableOpacity
                  key={cell.dateISO}
                  onPress={() => setSelectedDateISO(cell.dateISO!)}
                  style={{
                    width: '14.285%',
                    height: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 32,
                      height: 34,
                      borderRadius: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? '#022448' : isToday ? '#e5eeff' : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected || isToday ? '800' : '600',
                        color: isSelected ? '#ffffff' : isToday ? '#0055c9' : '#022448',
                      }}
                    >
                      {cell.dayNum}
                    </Text>
                    {cell.hasLessons && (
                      <View
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 2.5,
                          marginTop: 1,
                          backgroundColor: isSelected ? '#34d399' : '#f97316',
                        }}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* SCHEDULE SECTIONS LIST */}
      {groupedDateSections.length === 0 ? (
        <View className="bg-white rounded-2xl p-5 border border-gray-200 items-center">
          <Ionicons name="calendar-outline" size={28} color="#94a3b8" />
          <Text className="text-xs font-bold text-figma-navy mt-2">
            Không có lịch học trong khoảng thời gian này
          </Text>
          {nearestLessonDate && (
            <TouchableOpacity
              onPress={() => {
                setWeekDayFilter(null);
                setSelectedDateISO(nearestLessonDate);
              }}
              className="mt-2.5 px-3 py-1.5 rounded-xl bg-iuh-50 border border-iuh-200"
            >
              <Text className="text-[11px] font-bold text-[#0055c9]">
                Đi tới ngày có lịch gần nhất ({formatDayPill(nearestLessonDate, true)})
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        groupedDateSections.map((group) => (
          <View key={group.dateISO} className="mb-2">
            {viewMode !== 'DAY' && (
              <View className="flex-row items-center mb-2">
                <View className="bg-[#022448] px-3 py-1 rounded-full">
                  <Text className="text-[11px] font-extrabold text-white">
                    {formatDayPill(group.dateISO)}
                  </Text>
                </View>
                <View className="flex-1 h-[1px] bg-gray-200 ml-2" />
              </View>
            )}
            {group.items.map(renderLessonCard)}
          </View>
        ))
      )}
    </View>
  );
}
