'use client';

import React from 'react';
import { Users, Bus, Calendar, Flame, Activity } from 'lucide-react';
import { formatNumber, formatDecimal, formatPercent } from '@/lib/constants';
import { MetaKpis } from '@/types/mobility';

interface OverviewKpiCardsProps {
  meta: MetaKpis;
  metricsSummary?: Record<string, any>;
  metric?: 'pnp' | 'arm';
  direction?: 'brg' | 'dat' | 'tot';
}

export const OverviewKpiCards: React.FC<OverviewKpiCardsProps> = ({
  meta,
  metricsSummary,
  metric = 'pnp',
  direction = 'brg',
}) => {
  const isPnp = metric === 'pnp';
  const combo = `${metric}_${direction}`;
  const s = metricsSummary?.[combo];

  // Complementary opposing metric (e.g. if looking at pnp_brg, opp is arm_brg)
  const oppCombo = (isPnp ? 'arm_' : 'pnp_') + direction;
  const oppS = metricsSummary?.[oppCombo];

  const dirLabel = direction === 'brg' ? 'Berangkat' : direction === 'dat' ? 'Datang' : '2 Arah';
  const activeYtd = s?.ytd ?? (isPnp ? meta.total_passengers_ytd : meta.total_armada_ytd);
  const twoWayTotal = isPnp ? meta.total_passengers_ytd : meta.total_armada_ytd;
  const brgYtd = isPnp ? meta.total_pnp_brg_ytd : meta.total_arm_brg_ytd;
  const datYtd = isPnp ? meta.total_pnp_dat_ytd : meta.total_arm_dat_ytd;
  const sharePct = twoWayTotal > 0 ? (activeYtd / twoWayTotal) * 100 : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 transition-all">
      {/* 1. Primary Active Metric YTD */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap">
            {isPnp ? 'Total Penumpang' : 'Total Armada'}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 whitespace-nowrap shrink-0">
            {isPnp ? <Users className="w-3 h-3" /> : <Bus className="w-3 h-3" />}
            {dirLabel}
          </span>
        </div>
        <div className="text-lg sm:text-xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
          {formatNumber(activeYtd)}
        </div>
        <div
          className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap truncate"
          title={`Berangkat: ${formatNumber(brgYtd)} • Datang: ${formatNumber(datYtd)}`}
        >
          {direction === 'tot'
            ? `Brg ${formatDecimal(twoWayTotal > 0 ? (brgYtd / twoWayTotal) * 100 : 0, 1)}% • Dtg ${formatDecimal(twoWayTotal > 0 ? (datYtd / twoWayTotal) * 100 : 0, 1)}%`
            : `Porsi ${formatDecimal(sharePct, 1)}% dari total 2 arah`}
        </div>
      </div>

      {/* 2. Complementary Opposing Metric YTD */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap">
            {!isPnp ? 'Total Penumpang' : 'Total Armada'}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap shrink-0">
            {!isPnp ? <Users className="w-3 h-3" /> : <Bus className="w-3 h-3" />}
            {dirLabel}
          </span>
        </div>
        <div className="text-lg sm:text-xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
          {formatNumber(oppS?.ytd ?? (!isPnp ? meta.total_passengers_ytd : meta.total_armada_ytd))}
        </div>
        <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap truncate">
          Rerata: {formatNumber(oppS?.avg ?? Math.round((!isPnp ? meta.total_passengers_ytd : meta.total_armada_ytd) / meta.days_count))} {!isPnp ? 'pnp' : 'trip'}/hari
        </div>
      </div>

      {/* 3. Daily Average */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap">
            Rerata Harian
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 whitespace-nowrap shrink-0">
            <Activity className="w-3 h-3" />
            {isPnp ? 'Pnp' : 'Trip'}
          </span>
        </div>
        <div className="text-lg sm:text-xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
          {formatNumber(s?.avg ?? Math.round((isPnp ? meta.total_passengers_ytd : meta.total_armada_ytd) / meta.days_count))}
        </div>
        <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap truncate">
          Normal Feb: {formatNumber(s?.baseline_feb ?? meta.baseline_feb_avg)}/hari
        </div>
      </div>

      {/* 4. Peak Mudik */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap">
            Puncak Mudik
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 whitespace-nowrap shrink-0">
            <Flame className="w-3 h-3" />
            H-3 • 18 Mar
          </span>
        </div>
        <div className="text-lg sm:text-xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
          {formatNumber(s?.mudik_val ?? meta.peak_mudik_val)}
        </div>
        <div className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 font-semibold flex items-center justify-between gap-2 whitespace-nowrap">
          <span>vs Normal Feb</span>
          <span>{formatPercent(s?.mudik_surge_pct ?? meta.peak_mudik_surge_pct)}</span>
        </div>
      </div>

      {/* 5. All-Time Peak / Return Peak */}
      <div className="sm:col-span-2 lg:col-span-2 xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap">
            Puncak Balik
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 whitespace-nowrap shrink-0">
            <Calendar className="w-3 h-3" />
            H+3 • 24 Mar
          </span>
        </div>
        <div className="text-lg sm:text-xl font-bold font-mono tracking-tight text-rose-700 dark:text-rose-400">
          {formatNumber(s?.peak_val ?? meta.all_time_peak_val)}
        </div>
        <div className="mt-1 text-[11px] text-rose-600 dark:text-rose-400 font-semibold flex items-center justify-between gap-2 whitespace-nowrap">
          <span>vs Normal Feb</span>
          <span>{formatPercent(s?.peak_surge_pct ?? meta.all_time_peak_surge_pct)}</span>
        </div>
      </div>
    </div>
  );
};
