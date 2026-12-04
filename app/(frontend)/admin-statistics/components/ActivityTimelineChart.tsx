'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Users, CheckCircle2, Calendar } from 'lucide-react';
import { useLocale } from '../../../i18n/LocaleProvider';

export interface TimelineDataPoint {
  date: string;
  label: string;
  activeUsers: number;
  completedSteps: number;
  errorRate: number;
  avgScore: number;
}

interface ActivityTimelineChartProps {
  data: TimelineDataPoint[];
}

export default function ActivityTimelineChart({ data }: ActivityTimelineChartProps) {
  const { t } = useLocale();
  const [metricMode, setMetricMode] = useState<'activity' | 'accuracy'>('activity');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return null;
  }

  const width = 800;
  const height = 240;
  const paddingX = 40;
  const paddingY = 30;

  // Compute values for selected metric
  const values = data.map((d) => (metricMode === 'activity' ? d.activeUsers : d.avgScore));
  const maxVal = Math.max(...values, metricMode === 'activity' ? 10 : 100);
  const minVal = metricMode === 'activity' ? 0 : Math.min(...values, 50);
  const valRange = Math.max(1, maxVal - minVal);

  const getX = (idx: number) =>
    paddingX + (idx / Math.max(1, data.length - 1)) * (width - 2 * paddingX);
  const getY = (val: number) =>
    height - paddingY - ((val - minVal) / valRange) * (height - 2 * paddingY);

  const points = data.map((d, idx) => ({
    x: getX(idx),
    y: getY(metricMode === 'activity' ? d.activeUsers : d.avgScore),
    data: d,
  }));

  // Build SVG smooth Bezier curve path
  let pathD = '';
  if (points.length > 0) {
    pathD = `M ${points[0].x},${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      pathD += ` C ${cpX},${p0.y} ${cpX},${p1.y} ${p1.x},${p1.y}`;
    }
  }

  const areaD = `${pathD} L ${points[points.length - 1].x},${height - paddingY} L ${points[0].x},${height - paddingY} Z`;
  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-3xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#121212] p-6 sm:p-7 shadow-sm space-y-6"
    >
      {/* Header & Metric Toggle Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20 shadow-sm">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white font-montserrat">
              {t('admin_stats.timeline_title')}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t('admin_stats.timeline_subtitle')}
            </p>
          </div>
        </div>

        <div className="flex items-center p-1 rounded-2xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMetricMode('activity')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              metricMode === 'activity'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('admin_stats.timeline_activity_btn')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('accuracy')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              metricMode === 'accuracy'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t('admin_stats.timeline_accuracy_btn')}</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG Trend Area Chart */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-[300px] overflow-visible"
        >
          <defs>
            <linearGradient id="activityGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="accuracyGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = paddingY + ratio * (height - 2 * paddingY);
            return (
              <line
                key={idx}
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                stroke="currentColor"
                className="text-gray-100 dark:text-white/5"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            );
          })}

          {/* Fill Area Under Curve */}
          <path
            d={areaD}
            fill={metricMode === 'activity' ? 'url(#activityGradient)' : 'url(#accuracyGradient)'}
          />

          {/* Curve Stroke Line */}
          <path
            d={pathD}
            fill="none"
            stroke={metricMode === 'activity' ? '#14b8a6' : '#6366f1'}
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Interactive Data Points */}
          {points.map((p, idx) => {
            const isHovered = hoveredIndex === idx;
            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 6 : 4}
                  fill={isHovered ? '#ffffff' : metricMode === 'activity' ? '#14b8a6' : '#6366f1'}
                  stroke={metricMode === 'activity' ? '#14b8a6' : '#6366f1'}
                  strokeWidth={isHovered ? 3 : 2}
                  className="transition-all"
                />
                <rect x={p.x - 15} y={0} width={30} height={height} fill="transparent" />
              </g>
            );
          })}

          {/* Hover Vertical Guide Line */}
          {hoveredPoint && (
            <line
              x1={hoveredPoint.x}
              y1={paddingY}
              x2={hoveredPoint.x}
              y2={height - paddingY}
              stroke={metricMode === 'activity' ? '#14b8a6' : '#6366f1'}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          )}
        </svg>

        {/* Floating Tooltip Card */}
        {hoveredPoint && (
          <div
            className="absolute z-20 pointer-events-none p-3.5 rounded-2xl bg-gray-900/95 dark:bg-gray-800/95 text-white border border-gray-700 shadow-2xl backdrop-blur-md text-xs space-y-1.5 transition-all"
            style={{
              left: `${Math.min(75, Math.max(10, (hoveredPoint.x / width) * 100))}%`,
              top: '10px',
              transform: 'translateX(-50%)',
            }}
          >
            <div className="flex items-center gap-2 font-black text-gray-200 border-b border-gray-700/80 pb-1">
              <Calendar className="w-3.5 h-3.5 text-teal-400" />
              <span>{hoveredPoint.data.label}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">{t('admin_stats.timeline_tooltip_active')}</span>
                <span className="font-black text-teal-400">
                  {hoveredPoint.data.activeUsers} {t('admin_stats.timeline_tooltip_users_unit')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">{t('admin_stats.timeline_tooltip_steps')}</span>
                <span className="font-bold text-white">
                  {hoveredPoint.data.completedSteps} {t('admin_stats.timeline_tooltip_pcs_unit')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">{t('admin_stats.timeline_tooltip_accuracy')}</span>
                <span className="font-black text-indigo-400">{hoveredPoint.data.avgScore}%</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">
                  {t('admin_stats.timeline_tooltip_error_rate')}
                </span>
                <span className="font-bold text-rose-400">{hoveredPoint.data.errorRate}%</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Summary Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-gray-100 dark:border-white/5">
        <div className="p-3 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
            {t('admin_stats.timeline_most_active_day')}
          </span>
          <span className="text-sm font-black text-gray-900 dark:text-white mt-0.5 block">
            {data.reduce((max, d) => (d.activeUsers > max.activeUsers ? d : max), data[0]).label}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
            {t('admin_stats.timeline_highest_accuracy')}
          </span>
          <span className="text-sm font-black text-emerald-500 mt-0.5 block">
            {t('admin_stats.timeline_avg_suffix', {
              score: Math.max(...data.map((d) => d.avgScore)),
            })}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
            {t('admin_stats.timeline_avg_daily_sol')}
          </span>
          <span className="text-sm font-black text-teal-600 dark:text-teal-400 mt-0.5 block">
            {t('admin_stats.timeline_steps_per_day', {
              count: Math.round(data.reduce((sum, d) => sum + d.completedSteps, 0) / data.length),
            })}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
            {t('admin_stats.timeline_stability_index')}
          </span>
          <span className="text-sm font-black text-indigo-500 mt-0.5 block">
            {(() => {
              const activeDays = data.filter((d) => d.completedSteps > 0);
              if (activeDays.length === 0) return t('admin_stats.timeline_no_activity');
              const meanScore =
                activeDays.reduce((sum, d) => sum + d.avgScore, 0) / activeDays.length;
              const variance =
                activeDays.reduce((sum, d) => sum + Math.pow(d.avgScore - meanScore, 2), 0) /
                activeDays.length;
              const stabilityPct = Math.max(0, Math.min(100, 100 - Math.sqrt(variance)));
              return t('admin_stats.timeline_steady_pace', { pct: stabilityPct.toFixed(1) });
            })()}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
