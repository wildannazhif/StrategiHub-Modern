'use client';

import React from 'react';
import { Users, Bus, ArrowUpRight, ArrowDownRight, RefreshCw, SlidersHorizontal } from 'lucide-react';

export type MobilityMetric = 'pnp' | 'arm';
export type MobilityDirection = 'brg' | 'dat' | 'tot';

interface GlobalFilterBarProps {
  metric: MobilityMetric;
  direction: MobilityDirection;
  onChangeMetric: (m: MobilityMetric) => void;
  onChangeDirection: (d: MobilityDirection) => void;
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  metric,
  direction,
  onChangeMetric,
  onChangeDirection,
}) => {
  const isDefault = metric === 'pnp' && direction === 'brg';

  const resetToDefault = () => {
    onChangeMetric('pnp');
    onChangeDirection('brg');
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 shadow-sm transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Filter Data</span>
          </div>

          {/* GROUP 1: METRIK (PENUMPANG VS ARMADA) */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
              Metrik:
            </span>
            <div className="flex items-center rounded-xl p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              <button
                type="button"
                id="filter-btn-pnp"
                onClick={() => onChangeMetric('pnp')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  metric === 'pnp'
                    ? 'bg-sky-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Penumpang</span>
              </button>
              <button
                type="button"
                id="filter-btn-arm"
                onClick={() => onChangeMetric('arm')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  metric === 'arm'
                    ? 'bg-sky-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Bus className="w-3.5 h-3.5" />
                <span>Armada</span>
              </button>
            </div>
          </div>

          {/* GROUP 2: ARAH MOBILITAS (BERANGKAT VS DATANG VS TOTAL) */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
              Arah:
            </span>
            <div className="flex items-center rounded-xl p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              <button
                type="button"
                id="filter-btn-brg"
                onClick={() => onChangeDirection('brg')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-all ${
                  direction === 'brg'
                    ? 'bg-sky-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Berangkat</span>
              </button>
              <button
                type="button"
                id="filter-btn-dat"
                onClick={() => onChangeDirection('dat')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-all ${
                  direction === 'dat'
                    ? 'bg-sky-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>Datang</span>
              </button>
              <button
                type="button"
                id="filter-btn-tot"
                onClick={() => onChangeDirection('tot')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-all ${
                  direction === 'tot'
                    ? 'bg-sky-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Total Dua Arah</span>
              </button>
            </div>
          </div>
        </div>

        {!isDefault && (
          <button
            type="button"
            onClick={resetToDefault}
            className="inline-flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 font-medium transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
};
