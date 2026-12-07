'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Clock, Sun, Moon, Sunrise, Sparkles } from 'lucide-react';
import { useLocale } from '../../../i18n/LocaleProvider';

export interface HeatmapDayData {
  day: string;
  slots: {
    slotId: string;
    slotLabel: string;
    intensity: number;
    sessionCount: number;
  }[];
}

interface HourlyActivityHeatmapProps {
  data: HeatmapDayData[];
}

const SLOT_ICONS: Record<string, React.ReactNode> = {
  morning: <Sunrise className="w-3.5 h-3.5 text-amber-500" />,
  afternoon: <Sun className="w-3.5 h-3.5 text-orange-500" />,
  evening: <Moon className="w-3.5 h-3.5 text-indigo-400" />,
  night: <Moon className="w-3.5 h-3.5 text-purple-400" />,
};

export default function HourlyActivityHeatmap({ data }: HourlyActivityHeatmapProps) {
  const { t } = useLocale();
  if (!data || data.length === 0) {
    return null;
  }

  const slots = data[0].slots;
  let peakDay = '';
  let peakSlotLabel = '';
  let peakCount = 0;

  data.forEach((dayItem) => {
    dayItem.slots.forEach((slot) => {
      if (slot.sessionCount > peakCount) {
        peakCount = slot.sessionCount;
        peakDay = dayItem.day;
        peakSlotLabel = slot.slotLabel;
      }
    });
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="rounded-3xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#121212] p-6 sm:p-7 shadow-sm space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-sm">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white font-montserrat">
              {t('admin_stats.heatmap_title')}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t('admin_stats.heatmap_subtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
          <span>{t('admin_stats.heatmap_low')}</span>
          <div className="flex gap-1">
            <span className="w-3.5 h-3.5 rounded-md bg-teal-500/20 border border-teal-500/30" />
            <span className="w-3.5 h-3.5 rounded-md bg-teal-500/50 border border-teal-500/60" />
            <span className="w-3.5 h-3.5 rounded-md bg-teal-500 border border-teal-400" />
          </div>
          <span>{t('admin_stats.heatmap_high')}</span>
        </div>
      </div>

      {/* Heatmap Matrix Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[540px] space-y-2">
          {/* Header Row (Slots) */}
          <div className="grid grid-cols-5 gap-2 text-center text-xs font-bold text-gray-400 pb-1">
            <div className="text-left font-black text-gray-500 pl-2">
              {t('admin_stats.heatmap_days_col')}
            </div>
            {slots.map((s) => (
              <div key={s.slotId} className="flex items-center justify-center gap-1.5 line-clamp-1">
                {SLOT_ICONS[s.slotId]}
                <span>{s.slotLabel.split('(')[0]}</span>
              </div>
            ))}
          </div>

          {/* Day Rows */}
          {data.map((dayData) => (
            <div key={dayData.day} className="grid grid-cols-5 gap-2 items-center">
              <div className="text-xs font-bold text-gray-800 dark:text-gray-200 pl-2">
                {dayData.day}
              </div>
              {dayData.slots.map((slot) => {
                const intensity = slot.intensity;
                const bgStyle =
                  intensity >= 75
                    ? 'bg-teal-500 text-white font-black shadow-md shadow-teal-500/20'
                    : intensity >= 50
                      ? 'bg-teal-500/60 text-white dark:text-teal-100 font-bold'
                      : intensity >= 30
                        ? 'bg-teal-500/30 text-teal-800 dark:text-teal-300 font-semibold'
                        : 'bg-teal-500/10 text-gray-500 dark:text-gray-400';

                return (
                  <div
                    key={slot.slotId}
                    className={`p-3 rounded-2xl border border-teal-500/20 flex flex-col items-center justify-center text-xs transition-all hover:scale-[1.03] cursor-pointer ${bgStyle}`}
                    title={t('admin_stats.heatmap_sessions_title', {
                      day: dayData.day,
                      slot: slot.slotLabel,
                      count: slot.sessionCount,
                      intensity: slot.intensity,
                    })}
                  >
                    <span className="text-sm font-black">{slot.sessionCount}</span>
                    <span className="text-[10px] opacity-80">
                      {t('admin_stats.heatmap_session_unit')}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2.5 font-semibold">
        <Sparkles className="w-5 h-5 shrink-0 text-amber-500" />
        <span>
          {peakCount > 0
            ? t('admin_stats.heatmap_peak_some', {
                day: peakDay,
                slot: peakSlotLabel,
                count: peakCount,
              })
            : t('admin_stats.heatmap_peak_none')}
        </span>
      </div>
    </motion.div>
  );
}
