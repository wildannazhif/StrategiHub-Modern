'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { EChartWrapper } from '@/components/charts/EChartWrapper';
import { COLOR, MODA_DISPLAY_NAME, formatNumber, formatDecimal, formatPercent } from '@/lib/constants';
import { TrendingUp, Award, MapPin, BarChart3, Calendar } from 'lucide-react';

interface ForecastingWorkspaceProps {
  forecastData: any;
  benchmarkResults?: Record<string, any>;
  timeline2024?: any[];
  timeline2025?: any[];
  timeline?: any[];
  isDarkMode: boolean;
  isLoadingProvince?: boolean;
  provinceLoadError?: string | null;
  onRetryProvinceLoad?: () => void;
}

const ALL_PROVINCES = [
  'Bali', 'Bangka Belitung', 'Banten', 'Bengkulu', 'D.I Aceh', 'D.I. Yogyakarta', 'DKI Jakarta',
  'Gorontalo', 'Jambi', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur',
  'Kalimantan Barat', 'Kalimantan Selatan', 'Kalimantan Tengah', 'Kalimantan Timur', 'Kalimantan Utara',
  'Kepulauan Riau', 'Lampung', 'Maluku', 'Maluku Utara',
  'NTB', 'NTT', 'Papua', 'Papua Barat', 'Papua Barat Daya',
  'Papua Pegunungan', 'Papua Selatan', 'Papua Tengah', 'Riau',
  'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tengah', 'Sulawesi Tenggara', 'Sulawesi Utara',
  'Sumatera Barat', 'Sumatera Selatan', 'Sumatera Utara'
];

interface NataruSourceRow {
  date: string;
  [key: string]: unknown;
}

interface NataruChartRow {
  date_2026: string;
  date_2025: string;
  date_2024: string;
  tag: string;
  day_month: string;
  short_label: string;
  [key: string]: unknown;
}

const NATARU_COMPARISON_MODES = ['UDARA', 'KA', 'BUS', 'ASDP', 'LAUT'] as const;
const NATARU_COMPARISON_DATES = Array.from({ length: 21 }, (_, offset) => {
  const projectedDate = new Date(Date.UTC(2026, 11, 17 + offset));
  const historical2025Date = new Date(projectedDate);
  const historical2024Date = new Date(projectedDate);
  historical2025Date.setUTCFullYear(projectedDate.getUTCFullYear() - 1);
  historical2024Date.setUTCFullYear(projectedDate.getUTCFullYear() - 2);

  const deltaFromChristmas = offset - 8;
  const tag = deltaFromChristmas === 0
    ? 'H'
    : deltaFromChristmas < 0
      ? `H${deltaFromChristmas}`
      : `H+${deltaFromChristmas}`;
  const dayMonth = projectedDate.getUTCMonth() === 11
    ? `${projectedDate.getUTCDate()} Des`
    : `${projectedDate.getUTCDate()} Jan`;

  return {
    date2026: projectedDate.toISOString().slice(0, 10),
    date2025: historical2025Date.toISOString().slice(0, 10),
    date2024: historical2024Date.toISOString().slice(0, 10),
    tag,
    dayMonth,
  };
});

function readNataruValue(row: NataruSourceRow | undefined, primaryKey: string, fallbackKey?: string): number {
  const val = row?.[primaryKey] ?? (fallbackKey ? row?.[fallbackKey] : undefined);
  return Number(val) || 0;
}

function prevYearDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  return `${Number(dateStr.slice(0, 4)) - 1}${dateStr.slice(4)}`;
}

function buildNataruComparisonRows(
  timeline2024: NataruSourceRow[],
  timeline2025: NataruSourceRow[],
  timeline2026: NataruSourceRow[],
  forecastPoints: NataruSourceRow[],
): NataruChartRow[] {
  const actualByDate = new Map(
    [...timeline2024, ...timeline2025, ...timeline2026].map((row) => [row.date, row]),
  );
  const forecastByDate = new Map(forecastPoints.map((row) => [row.date, row]));

  return NATARU_COMPARISON_DATES.map(({ date2024, date2025, date2026, tag, dayMonth }) => {
    const actual2024 = actualByDate.get(date2024);
    const actual2025 = actualByDate.get(date2025);
    const projected2026 = forecastByDate.get(date2026);
    const row: NataruChartRow = {
      date_2024: date2024,
      date_2025: date2025,
      date_2026: date2026,
      tag,
      day_month: dayMonth,
      short_label: `${dayMonth} (${tag})`,
      pnp_2024: readNataruValue(actual2024, 'pbrg_TOTAL', 'TOTAL'),
      pnp_2025: readNataruValue(actual2025, 'pbrg_TOTAL', 'TOTAL'),
      pnp_2026_forecast: readNataruValue(projected2026, 'pbrg_TOTAL', 'TOTAL'),
      arm_2024: readNataruValue(actual2024, 'abrg_TOTAL', 'arm_TOTAL'),
      arm_2025: readNataruValue(actual2025, 'abrg_TOTAL', 'arm_TOTAL'),
      arm_2026_forecast: readNataruValue(projected2026, 'abrg_TOTAL', 'arm_TOTAL'),
    };

    NATARU_COMPARISON_MODES.forEach((mode) => {
      row[`${mode}_2024`] = readNataruValue(actual2024, `pbrg_${mode}`, mode);
      row[`arm_${mode}_2024`] = readNataruValue(actual2024, `abrg_${mode}`, `arm_${mode}`);
      row[`${mode}_2025`] = readNataruValue(actual2025, `pbrg_${mode}`, mode);
      row[`arm_${mode}_2025`] = readNataruValue(actual2025, `abrg_${mode}`, `arm_${mode}`);
      row[mode] = readNataruValue(projected2026, `pbrg_${mode}`, mode);
      row[`arm_${mode}`] = readNataruValue(projected2026, `abrg_${mode}`, `arm_${mode}`);
    });

    return row;
  });
}

export const ForecastingWorkspace: React.FC<ForecastingWorkspaceProps> = ({
  forecastData,
  timeline2024 = [],
  timeline2025 = [],
  timeline = [],
  isDarkMode,
  isLoadingProvince = false,
  provinceLoadError = null,
  onRetryProvinceLoad,
}) => {
  // State
  const [selectedProv, setSelectedProv] = useState<string>('ALL');
  const [selectedModa, setSelectedModa] = useState<string>('TOTAL');
  const [selectedMetric, setSelectedMetric] = useState<'pnp' | 'arm'>('pnp');
  const [horizonView, setHorizonView] = useState<'all_train_plus_forecast' | 'train_2026_plus_forecast' | 'forecast_only'>('all_train_plus_forecast');
  const [tableRange, setTableRange] = useState<'nataru' | 'q4' | 'all'>('nataru');
  const [showBenchmarkModal, setShowBenchmarkModal] = useState<boolean>(false);
  const [isNataruBarMinimized, setIsNataruBarMinimized] = useState<boolean>(false);

  const isAllProv = selectedProv === 'ALL';
  const provData = useMemo(() => {
    if (isAllProv) return null;
    return forecastData?.by_province?.[selectedProv] || null;
  }, [forecastData, selectedProv, isAllProv]);

  // Active modes in province
  const activeModes = useMemo(() => {
    if (isAllProv) return ['UDARA', 'KA', 'BUS', 'ASDP', 'LAUT'];
    return provData?.history_2026?.active_modes || ['UDARA', 'KA', 'BUS', 'ASDP', 'LAUT'];
  }, [isAllProv, provData]);

  const isOperating = selectedModa === 'TOTAL' || activeModes.includes(selectedModa);

  // Model Specs & Accuracy (Dynamically updates based on Province AND Moda)
  const championModel = useMemo(() => {
    if (isAllProv) {
      if (selectedModa !== 'TOTAL' && forecastData?.metrics?.[selectedModa]) {
        return forecastData.metrics[selectedModa];
      }
      return forecastData?.champion_model || {
        name: 'LightGBM Regressor (Machine Learning)',
        code: 'lightgbm',
        mape: 3.29,
        rmse: 59271,
        mae: 40241,
        wape: 3.24,
        dir_acc: 89.3,
      };
    }
    if (selectedModa !== 'TOTAL' && provData?.metrics?.[selectedModa]) {
      return provData.metrics[selectedModa];
    }
    return provData?.champion_model || forecastData?.champion_model;
  }, [isAllProv, provData, forecastData, selectedModa]);

  const benchmarkList = useMemo(() => {
    let list: any[] = [];
    if (isAllProv) {
      if (selectedModa !== 'TOTAL' && forecastData?.benchmarks_by_moda?.[selectedModa]) {
        list = forecastData.benchmarks_by_moda[selectedModa];
      } else {
        list = forecastData?.benchmarks || [];
      }
    } else {
      if (selectedModa !== 'TOTAL' && provData?.benchmarks_by_moda?.[selectedModa]) {
        list = provData.benchmarks_by_moda[selectedModa];
      } else {
        list = provData?.benchmarks || forecastData?.benchmarks || [];
      }
    }
    // Baris champion nasional disamakan ke champion_model backend
    // (bundle lama memuat MAPE 2,86 / RMSE 32.884 yang mustahil: RMSE < MAE).
    const champ = forecastData?.champion_model;
    const normalized = (list || []).map((b: any) =>
      isAllProv && champ && selectedModa === 'TOTAL' && b.model_code === champ.code
        ? { ...b, mape: champ.mape, rmse: champ.rmse, mae: champ.mae, wape: champ.wape, dir_acc: champ.dir_acc }
        : b
    );
    return normalized.slice(0, 5);
  }, [isAllProv, provData, forecastData, selectedModa]);

  // Historical lookup map (year-aware & strictly departing one-way)
  const natOneWayByDate = useMemo(() => {
    const map = new Map<string, NataruSourceRow>();
    [...(timeline2024 || []), ...(timeline2025 || []), ...(timeline || [])].forEach((r: any) => {
      if (r?.date) map.set(r.date, r);
    });
    return map;
  }, [timeline2024, timeline2025, timeline]);

  // 1. Train Series (Strictly focused on Penumpang Berangkat & Armada Berangkat)
  const { trainDates, trainValues, trainLabel } = useMemo(() => {
    const pKey = `pbrg_${selectedModa}`;
    const aKey = `abrg_${selectedModa}`;

    if (isAllProv) {
      if (horizonView === 'train_2026_plus_forecast') {
        const histPoints26 = (timeline || []).filter((d: any) => d.date <= '2026-10-31');
        const dates = histPoints26.map((d: any) => d.date);
        const values = histPoints26.map((d: any) => {
          if (!isOperating) return 0;
          return selectedMetric === 'pnp'
            ? (Number(d[pKey]) || Number(d[selectedModa]) || 0)
            : (Number(d[aKey]) || Number(d[`arm_${selectedModa}`]) || 0);
        });
        return {
          trainDates: dates,
          trainValues: values,
          trainLabel: selectedMetric === 'pnp'
            ? 'Data Latih Penumpang Berangkat 2026 (1 Jan – 31 Okt 2026 • 304H)'
            : 'Data Latih Armada Berangkat 2026 (1 Jan – 31 Okt 2026 • 304H)',
        };
      }

      // Default: Full continuous 2024–2026 (1.035 days)
      const allTrainPoints: any[] = [];
      (timeline2024 || []).forEach((d: any) => allTrainPoints.push(d));
      (timeline2025 || []).forEach((d: any) => allTrainPoints.push(d));
      (timeline || []).filter((d: any) => d.date <= '2026-10-31').forEach((d: any) => allTrainPoints.push(d));

      const dates = allTrainPoints.map((d: any) => d.date);
      const values = allTrainPoints.map((d: any) => {
        if (!isOperating) return 0;
        return selectedMetric === 'pnp'
          ? (Number(d[pKey]) || Number(d[selectedModa]) || 0)
          : (Number(d[aKey]) || Number(d[`arm_${selectedModa}`]) || 0);
      });

      return {
        trainDates: dates,
        trainValues: values,
        trainLabel: selectedMetric === 'pnp'
          ? 'Data Latih Penumpang Berangkat (1 Jan 2024 – 31 Okt 2026 • 1.035H)'
          : 'Data Latih Armada Berangkat (1 Jan 2024 – 31 Okt 2026 • 1.035H)',
      };
    }

    // Per-province (Strictly Penumpang Berangkat & Armada Berangkat)
    const h = provData?.history_2026;
    if (!h) return { trainDates: [], trainValues: [], trainLabel: 'Data Latih 2026' };

    const dates = h.dates || [];
    let values: number[] = [];
    if (!isOperating) {
      values = dates.map(() => 0);
    } else if (selectedMetric === 'pnp') {
      values = (h[pKey] || h[selectedModa] || []).map((v: any) => Number(v) || 0);
    } else {
      values = (h[aKey] || h[`arm_${selectedModa}`] || []).map((v: any) => Number(v) || 0);
    }
    return {
      trainDates: dates,
      trainValues: values,
      trainLabel: selectedMetric === 'pnp'
        ? `Data Latih Penumpang Berangkat 2026 (${selectedProv} • 304H)`
        : `Data Latih Armada Berangkat 2026 (${selectedProv} • 304H)`,
    };
  }, [isAllProv, provData, timeline2024, timeline2025, timeline, selectedMetric, selectedModa, isOperating, horizonView, selectedProv]);

  // 2. Future 100-Day Forecast Points (Strictly Penumpang Berangkat & Armada Berangkat)
  const futurePoints: any[] = useMemo(() => {
    if (isAllProv) {
      return forecastData?.scenarios?.moderat || [];
    }
    return provData?.scenarios?.moderat || [];
  }, [isAllProv, provData, forecastData]);

  const futureDates: string[] = useMemo(() => {
    return futurePoints.map((p: any) => p.date);
  }, [futurePoints]);

  const futureValues: number[] = useMemo(() => {
    if (!isOperating) return futureDates.map(() => 0);
    const pKey = `pbrg_${selectedModa}`;
    const aKey = `abrg_${selectedModa}`;
    return futurePoints.map((p: any) => {
      if (selectedMetric === 'pnp') {
        return Number(p[pKey]) || Number(p[selectedModa]) || 0;
      } else {
        return Number(p[aKey]) || Number(p[`arm_${selectedModa}`]) || 0;
      }
    });
  }, [futurePoints, futureDates, selectedMetric, selectedModa, isOperating]);

  // 3. Year-Aware & Directional-Strict Baseline Helpers (Penumpang & Armada Berangkat)
  const provHistIndexByDate = useMemo(() => {
    const map = new Map<string, number>();
    const dates: string[] = provData?.history_2026?.dates || [];
    dates.forEach((d, idx) => map.set(d, idx));
    return map;
  }, [provData]);

  const provShareByMode = useMemo(() => {
    const shares = {
      pnp: {} as Record<string, number>,
      arm: {} as Record<string, number>,
    };
    const h = provData?.history_2026;
    if (!h?.dates?.length) return shares;

    NATARU_COMPARISON_MODES.forEach((m) => {
      let provPnp = 0;
      let natPnp = 0;
      let provArm = 0;
      let natArm = 0;

      h.dates.forEach((d: string, i: number) => {
        const natRow = natOneWayByDate.get(d);
        if (!natRow) return;
        provPnp += Number(h[`pbrg_${m}`]?.[i] ?? 0) || 0;
        natPnp += Number(natRow[`pbrg_${m}`] ?? natRow[m]) || 0;
        provArm += Number(h[`abrg_${m}`]?.[i] ?? 0) || 0;
        natArm += Number(natRow[`abrg_${m}`] ?? natRow[`arm_${m}`]) || 0;
      });

      shares.pnp[m] = natPnp > 0 ? provPnp / natPnp : 0;
      shares.arm[m] = natArm > 0 ? provArm / natArm : 0;
    });

    return shares;
  }, [provData, natOneWayByDate]);

  const getHistBaseline = useCallback(
    (histDateStr: string, moda: string, metric: 'pnp' | 'arm'): number => {
      const natRow = natOneWayByDate.get(histDateStr);
      const readNat = (r: NataruSourceRow | undefined, m: string): number => {
        if (!r) return 0;
        const primary = metric === 'pnp' ? `pbrg_${m}` : `abrg_${m}`;
        const fallback = metric === 'pnp' ? m : `arm_${m}`;
        return Number(r[primary] ?? r[fallback]) || 0;
      };

      if (isAllProv) {
        return readNat(natRow, moda);
      }
      if (!provData) return 0;

      // Exact realisasi provinsi pada 1 Jan – 31 Okt 2026 (termasuk 1–6 Jan 2026)
      const h = provData.history_2026;
      const idx = provHistIndexByDate.get(histDateStr);
      if (h && idx !== undefined) {
        if (moda !== 'TOTAL' && !activeModes.includes(moda)) return 0;
        const key = metric === 'pnp' ? `pbrg_${moda}` : `abrg_${moda}`;
        return Number(h[key]?.[idx] ?? 0) || 0;
      }

      if (!natRow) return 0;
      if (moda === 'TOTAL') {
        return NATARU_COMPARISON_MODES.reduce((sum, m) => {
          if (!activeModes.includes(m)) return sum;
          return sum + Math.round(readNat(natRow, m) * (provShareByMode[metric][m] || 0));
        }, 0);
      }
      if (!activeModes.includes(moda)) return 0;
      return Math.round(readNat(natRow, moda) * (provShareByMode[metric][moda] || 0));
    },
    [isAllProv, provData, provHistIndexByDate, natOneWayByDate, activeModes, provShareByMode],
  );

  // 4. Summary KPI Cards
  const kpis = useMemo(() => {
    let fc18Tot = 0;
    let base25Tot = 0;
    let xmasVal = 0;
    let nyVal = 0;
    let xmas25 = 0;
    let ny25 = 0;
    let oppPeakVal = 0;

    futurePoints.forEach((p: any, idx: number) => {
      const d = p.date;
      const val = futureValues[idx] || 0;
      const val25 = !isOperating ? 0 : getHistBaseline(prevYearDate(d), selectedModa, selectedMetric);

      if (d >= '2026-12-18' && d <= '2027-01-04') {
        fc18Tot += val;
        base25Tot += val25;

        // Opposing metric for this specific moda
        const oppVal = !isOperating
          ? 0
          : selectedMetric === 'pnp'
          ? (Number(p[`abrg_${selectedModa}`] ?? p[`arm_${selectedModa}`]) || 0)
          : (Number(p[`pbrg_${selectedModa}`] ?? p[selectedModa]) || 0);
        if (oppVal > oppPeakVal) oppPeakVal = oppVal;
      }
      if (d === '2026-12-24') {
        xmasVal = val;
        xmas25 = val25;
      }
      if (d === '2027-01-03') {
        nyVal = val;
        ny25 = val25;
      }
    });

    const avg18 = Math.round(fc18Tot / 18);
    const yoyTot = base25Tot > 0 ? ((fc18Tot / base25Tot - 1) * 100) : 0;
    const yoyXmas = xmas25 > 0 ? ((xmasVal / xmas25 - 1) * 100) : 0;
    const yoyNy = ny25 > 0 ? ((nyVal / ny25 - 1) * 100) : 0;

    return {
      fc18Tot,
      avg18,
      yoyTot,
      xmasVal,
      xmas25,
      yoyXmas,
      nyVal,
      ny25,
      yoyNy,
      oppPeakVal,
    };
  }, [futurePoints, futureValues, isOperating, getHistBaseline, selectedMetric, selectedModa]);

  // 5. ECharts Configuration (Zero CI bounds, explicit Data Latih vs Hasil Forecasting)
  const chartOptions = useMemo(() => {
    const isDark = isDarkMode;
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const splitLineColor = isDark ? '#1e293b' : '#f1f5f9';

    // High-contrast, vivid colors tailored for BOTH Light and Dark backgrounds
    const TRAIN_COLORS: Record<string, string> = {
      TOTAL: isDark ? '#00f0ff' : '#1d4ed8', // Radiant Neon Cyan in Dark, Deep Sapphire Blue in Light
      UDARA: isDark ? '#38bdf8' : '#2563eb', // Vivid Blue
      KA: isDark ? '#fb923c' : '#c2410c',    // Deep Amber / Orange
      BUS: isDark ? '#34d399' : '#15803d',   // Deep Emerald Green
      ASDP: isDark ? '#c084fc' : '#7e22ce',  // Deep Violet / Purple
      LAUT: isDark ? '#22d3ee' : '#0e7490',  // Deep Cyan / Teal
    };

    const trainColor = TRAIN_COLORS[selectedModa] || (isDark ? '#00f0ff' : '#1d4ed8');
    const forecastColor = isDark ? '#facc15' : '#d97706'; // Vibrant Gold/Amber with high contrast on both
    const forecastPeakIndex = futureValues.reduce(
      (bestIndex, value, index) => bestIndex === -1 || value > futureValues[bestIndex] ? index : bestIndex,
      -1,
    );
    const forecastPeakDate = forecastPeakIndex >= 0 ? futureDates[forecastPeakIndex] : '';
    const forecastPeakValue = forecastPeakIndex >= 0 ? futureValues[forecastPeakIndex] : 0;
    const forecastPeakMarkPoint = {
      symbol: 'circle',
      symbolSize: 9,
      itemStyle: { color: '#f43f5e', borderColor: '#ffffff', borderWidth: 1 },
      label: {
        show: true,
        position: 'top',
        distance: 4,
        color: '#f43f5e',
        fontSize: 9,
        fontWeight: 'bold',
        formatter: 'Tertinggi',
      },
      data: forecastPeakDate && forecastPeakValue > 0
        ? [{ name: 'Proyeksi Tertinggi', coord: [forecastPeakDate, forecastPeakValue] }]
        : [],
    };


    let xAxisData: string[] = [];
    let series: any[] = [];

    if (horizonView !== 'forecast_only') {
      xAxisData = [...trainDates, ...futureDates];
      const lastTrainVal = trainValues.length > 0 ? trainValues[trainValues.length - 1] : 0;

      // Train line (solid, thick 3.5px with translucent area fill)
      const trainSeriesData = [...trainValues, ...futureDates.map(() => null)];

      // Forecast line (dashed, seamlessly joined from last train date)
      const forecastSeriesData = [
        ...trainValues.slice(0, Math.max(0, trainValues.length - 1)).map(() => null),
        lastTrainVal,
        ...futureValues,
      ];


      series = [
        {
          name: trainLabel,
          type: 'line',
          smooth: 0.15,
          showSymbol: false,
          data: trainSeriesData,
          color: trainColor,
          lineStyle: { width: 3.5, color: trainColor },
          itemStyle: { color: trainColor },
          areaStyle: {
            color: isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(37, 99, 235, 0.12)',
          },
        },
        {
          name: 'Data Hasil Forecasting (1 Nov 2026 – 8 Feb 2027)',
          type: 'line',
          smooth: 0.2,
          showSymbol: false,
          data: forecastSeriesData,
          color: forecastColor,
          lineStyle: { width: 3.8, color: forecastColor, type: 'dashed' },
          itemStyle: { color: forecastColor },
          areaStyle: {
            color: isDark ? 'rgba(245, 158, 11, 0.20)' : 'rgba(245, 158, 11, 0.12)',
          },
          markPoint: forecastPeakMarkPoint,
        },
      ];
    } else {
      // Forecast Only (100 Days Zoom-in)
      xAxisData = futureDates;

      series = [
        {
          name: 'Data Hasil Forecasting (1 Nov 2026 – 8 Feb 2027)',
          type: 'line',
          smooth: 0.2,
          showSymbol: false,
          data: futureValues,
          color: forecastColor,
          lineStyle: { width: 3.5, color: forecastColor },
          itemStyle: { color: forecastColor },
          areaStyle: {
            color: isDark ? 'rgba(250, 204, 21, 0.15)' : 'rgba(217, 119, 6, 0.08)',
          },
          markPoint: forecastPeakMarkPoint,
        },
      ];
    }

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDarkMode ? '#0f172a' : '#ffffff',
        borderColor: isDarkMode ? '#334155' : '#e2e8f0',
        textStyle: { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: 12 },
        formatter: (params: any[]) => {
          if (!params || !params.length) return '';
          const dateStr = params[0].axisValue;
          let shockTag = '';
          if (dateStr === '2024-12-24') shockTag = ' 🎄 Puncak Natal 2024';
          else if (dateStr === '2025-12-28') shockTag = ' 🌟 Puncak Nataru 2025';
          else if (dateStr === '2026-12-24') shockTag = ' 🔥 Puncak Mudik Natal 2026 (H-1)';
          else if (dateStr === '2027-01-03') shockTag = ' 🚀 Puncak Balik Tahun Baru 2027';

          let html = `<div class="font-bold text-xs pb-1 mb-1 border-b border-slate-200 dark:border-slate-700">${dateStr}${shockTag}</div>`;
          params.forEach((p) => {
            if (p.value !== null && p.value !== undefined) {
              html += `<div class="flex items-center justify-between gap-4 text-xs">
                <span class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>${p.seriesName}</span>
                <span class="font-bold font-mono">${formatNumber(p.value)} ${selectedMetric === 'pnp' ? 'orang' : 'trip armada'}</span>
              </div>`;
            }
          });
          return html;
        },
      },
      legend: {
        top: 0,
        right: 10,
        textStyle: { color: textColor, fontSize: 10 },
        icon: 'circle',
        itemGap: 14,
      },
      grid: {
        top: 32,
        left: '2%',
        right: '2%',
        bottom: xAxisData.length > 150 ? 60 : 45,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: xAxisData,
        axisLabel: {
          color: isDarkMode ? '#cbd5e1' : '#475569',
          fontSize: 10,
          rotate: xAxisData.length > 500 ? 0 : xAxisData.length > 50 ? 40 : 0,
          interval: xAxisData.length > 500 ? 60 : xAxisData.length > 150 ? 14 : xAxisData.length > 50 ? 7 : 2,
          showMaxLabel: true,
          showMinLabel: true,
          formatter: (val: string) => {
            if (!val) return '';
            if (xAxisData.length > 500) {
              return val.slice(0, 7);
            }
            return val.length >= 10 ? val.slice(5) : val;
          },
        },
        axisLine: { lineStyle: { color: isDarkMode ? '#334155' : '#cbd5e1' } },
        axisTick: { show: true },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: splitLineColor } },
        axisLabel: {
          color: textColor,
          fontSize: 10,
          formatter: (v: number) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`),
        },
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100, zoomOnMouseWheel: false },
        {
          type: 'slider',
          show: xAxisData.length > 150,
          bottom: 2,
          height: 18,
          borderColor: isDarkMode ? '#334155' : '#cbd5e1',
          fillerColor: isDarkMode ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.15)',
          handleStyle: { color: isDarkMode ? '#818cf8' : '#4f46e5' },
          textStyle: { color: textColor, fontSize: 9 },
        },
      ],
      series,
    };
  }, [horizonView, trainDates, trainValues, trainLabel, futureDates, futureValues, selectedModa, selectedMetric, isDarkMode]);

  // 6. Multimodal Comparison Rows (18 Days Nataru)
  const comparisonRows = useMemo(() => {
    const modes: Array<'UDARA' | 'KA' | 'BUS' | 'ASDP' | 'LAUT' | 'TOTAL'> = ['UDARA', 'KA', 'BUS', 'ASDP', 'LAUT', 'TOTAL'];

    let total2026Sum = 0;
    futurePoints.forEach((p: any) => {
      if (p.date >= '2026-12-18' && p.date <= '2027-01-04') {
        total2026Sum += selectedMetric === 'pnp'
          ? (Number(p.pbrg_TOTAL ?? p.TOTAL) || 0)
          : (Number(p.abrg_TOTAL ?? p.arm_TOTAL) || 0);
      }
    });

    return modes.map((m) => {
      const isModeOperating = m === 'TOTAL' || activeModes.includes(m);
      let fcSum = 0;
      let base25Sum = 0;

      futurePoints.forEach((p: any) => {
        if (p.date >= '2026-12-18' && p.date <= '2027-01-04') {
          const val = !isModeOperating
            ? 0
            : selectedMetric === 'pnp'
            ? (Number(p[`pbrg_${m}`] ?? p[m]) || 0)
            : (Number(p[`abrg_${m}`] ?? p[`arm_${m}`]) || 0);
          fcSum += val;

          base25Sum += isModeOperating
            ? getHistBaseline(prevYearDate(p.date), m, selectedMetric)
            : 0;
        }
      });

      const yoy = base25Sum > 0 ? ((fcSum / base25Sum - 1) * 100) : 0;
      const share = total2026Sum > 0 ? ((fcSum / total2026Sum) * 100) : 0;

      return {
        moda: m,
        isOperating: isModeOperating,
        fc2026: fcSum,
        base2025: base25Sum,
        diff: fcSum - base25Sum,
        yoy,
        share,
      };
    });
  }, [futurePoints, activeModes, selectedMetric, getHistBaseline]);

  // 7. 100-Day Daily Breakdown Table Rows
  const dailyRows = useMemo(() => {
    let list = futurePoints;
    if (tableRange === 'nataru') {
      list = futurePoints.filter((p: any) => p.date >= '2026-12-18' && p.date <= '2027-01-04');
    } else if (tableRange === 'q4') {
      list = futurePoints.filter((p: any) => p.date <= '2026-12-31');
    }
    return list;
  }, [futurePoints, tableRange]);

  // 8. Dedicated 21-Day Nataru Bar Chart Option (2024 vs 2025 vs Proyeksi 2026)
  const nataruComparisonRows = useMemo(
    () => buildNataruComparisonRows(timeline2024, timeline2025, timeline, futurePoints),
    [timeline2024, timeline2025, timeline, futurePoints],
  );

  const nataruBarChartOption = useMemo(() => {
    const rawList = nataruComparisonRows;

    const labels = rawList.map((r: any) => r.short_label || r.label || r.tag);
    const textColor = isDarkMode ? '#cbd5e1' : '#475569';
    const splitLineColor = isDarkMode ? '#1e293b' : '#f1f5f9';

    const val24 = rawList.map((r: any) => {
      if (!isOperating) return 0;
      return getHistBaseline(r.date_2024, selectedModa, selectedMetric);
    });

    const val25 = rawList.map((r: any) => {
      if (!isOperating) return 0;
      return getHistBaseline(r.date_2025, selectedModa, selectedMetric);
    });

    const val26 = rawList.map((r: any) => {
      if (!isOperating) return 0;
      if (selectedModa === 'TOTAL') {
        return selectedMetric === 'pnp' ? (r.pnp_2026_forecast || 0) : (r.arm_2026_forecast || 0);
      }
      return selectedMetric === 'pnp' ? (r[selectedModa] || 0) : (r[`arm_${selectedModa}`] || 0);
    });

    const series = [
      {
        name: 'Realisasi Nataru 2024',
        type: 'bar',
        data: val24,
        itemStyle: { color: isDarkMode ? '#64748b' : '#94a3b8', borderRadius: [3, 3, 0, 0] },
      },
      {
        name: 'Realisasi Nataru 2025',
        type: 'bar',
        data: val25,
        itemStyle: { color: isDarkMode ? '#f59e0b' : '#d97706', borderRadius: [3, 3, 0, 0] },
      },
      {
        name: 'Proyeksi Nataru 26/27 (Model Terbaik)',
        type: 'bar',
        data: val26,
        itemStyle: { color: isDarkMode ? '#818cf8' : '#4f46e5', borderRadius: [3, 3, 0, 0] },
        markPoint: {
          symbol: 'circle',
          symbolSize: 9,
          itemStyle: { color: '#f43f5e', borderColor: '#ffffff', borderWidth: 1 },
          label: {
            show: true,
            position: 'top',
            distance: 4,
            color: '#f43f5e',
            fontSize: 9,
            fontWeight: 'bold',
            formatter: 'Tertinggi',
          },
          data: [{ type: 'max', name: 'Proyeksi Tertinggi' }],
        },
      },
    ];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: isDarkMode ? '#0f172a' : '#ffffff',
        borderColor: isDarkMode ? '#334155' : '#e2e8f0',
        textStyle: { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: 12 },
        formatter: (params: any[]) => {
          if (!params || params.length === 0) return '';
          const idx = params[0].dataIndex;
          const r = rawList[idx];
          const md = r?.day_month || '';
          const tag = r?.tag || '';
          const d24 = r?.date_2024 || '';
          const d25 = r?.date_2025 || '';
          const d26 = r?.date_2026 || '';

          let html = `<div style="font-weight:700;font-size:12px;padding-bottom:5px;margin-bottom:6px;border-bottom:1px solid ${isDarkMode ? '#334155' : '#e2e8f0'}">
            📅 Tanggal: ${md} (${tag})
          </div>`;

          params.forEach((p: any) => {
            const dateStr = p.seriesName.includes('2024') ? d24 : p.seriesName.includes('2025') ? d25 : d26;
            html += `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;font-family:monospace;font-size:11px;padding:2px 0;">
              <span style="display:flex;align-items:center;gap:6px;">
                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${p.color};"></span>
                <span style="font-family:sans-serif;color:${isDarkMode ? '#cbd5e1' : '#475569'}">${p.seriesName} (${dateStr}):</span>
              </span>
              <strong style="color:${isDarkMode ? '#f8fafc' : '#0f172a'}">${formatNumber(p.value)} ${selectedMetric === 'pnp' ? 'orang' : 'trip'}</strong>
            </div>`;
          });
          return html;
        },
      },
      legend: {
        bottom: 0,
        textStyle: { color: textColor, fontSize: 11 },
        itemGap: 16,
      },
      grid: {
        top: 25,
        left: '2%',
        right: '2%',
        bottom: 50,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { color: textColor, fontSize: 10, rotate: 25 },
        axisLine: { lineStyle: { color: isDarkMode ? '#334155' : '#cbd5e1' } },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: splitLineColor } },
        axisLabel: {
          color: textColor,
          fontSize: 10,
          formatter: (v: number) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`),
        },
      },
      series,
    };
  }, [nataruComparisonRows, isDarkMode, isOperating, selectedModa, selectedMetric, getHistBaseline]);

  // 21-Day Comparison Summary Totals (Matching exact bar chart values)
  const nataru21Totals = useMemo(() => {
    if (!nataruBarChartOption) {
      return { tot24: 0, tot25: 0, tot26: 0, peak26: 0 };
    }
    const series = nataruBarChartOption.series || [];
    const s24: number[] = series.find((s: any) => s.name.includes('2024'))?.data || [];
    const s25: number[] = series.find((s: any) => s.name.includes('2025'))?.data || [];
    const s26: number[] = series.find((s: any) => s.name.includes('26/27') || s.name.includes('2026'))?.data || [];

    const tot24 = s24.reduce((acc: number, v: number) => acc + (Number(v) || 0), 0);
    const tot25 = s25.reduce((acc: number, v: number) => acc + (Number(v) || 0), 0);
    const tot26 = s26.reduce((acc: number, v: number) => acc + (Number(v) || 0), 0);
    const christmasEveIndex = NATARU_COMPARISON_DATES.findIndex(({ date2026 }) => date2026 === '2026-12-24');
    const peak26 = s26[christmasEveIndex] || 0;
    return { tot24, tot25, tot26, peak26 };
  }, [nataruBarChartOption]);

  return (
    <div className="space-y-6">
      {/* 1. HEADER & INTERACTIVE CONTROLS TOOLBAR */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Proyeksi Mobilitas Multimoda Q4 & Libur Nataru 26/27
              </h3>
            </div>
          </div>
        </div>

          {/* CONTROLS: PROVINCE, MODA, METRIC, HORIZON VIEW */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
          {/* DROPDOWN PROVINSI (38 PROVINSI LENGKAP) */}
          <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-500 font-semibold uppercase text-[10px]">Provinsi:</span>
          <select
            value={selectedProv}
            onChange={(e) => setSelectedProv(e.target.value)}
            className="min-w-[215px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
          >
            <option value="ALL">Seluruh Provinsi (Nasional)</option>
            {ALL_PROVINCES.filter((p) => p !== 'ALL').map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          </div>

          {/* DROPDOWN MODA (5 MODA) */}
          <div className="flex items-center gap-1.5">
          <span className="text-slate-500 font-semibold uppercase text-[10px]">Moda:</span>
          <select
            value={selectedModa}
            onChange={(e) => setSelectedModa(e.target.value as any)}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
          >
            <option value="TOTAL">Semua Moda (Total Multimoda)</option>
            {(['UDARA', 'KA', 'BUS', 'ASDP', 'LAUT'] as const).map((m) => (
              <option key={m} value={m}>
                {MODA_DISPLAY_NAME[m]}
              </option>
            ))}
          </select>
          </div>

          {/* METRIC TOGGLE: PENUMPANG BERANGKAT VS ARMADA BERANGKAT */}
          <div className="flex items-center rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
          <button
            onClick={() => setSelectedMetric('pnp')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
              selectedMetric === 'pnp'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <span>↗</span> Penumpang Berangkat
          </button>
          <button
            onClick={() => setSelectedMetric('arm')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
              selectedMetric === 'arm'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <span>🚌</span> Armada Berangkat
          </button>
          </div>
          </div>

          {/* FILTER HORIZON: TRAIN + FORECASTING VS FORECASTING SAJA */}
          <div className="flex flex-wrap items-center rounded-lg p-0.5 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 text-xs">
          {isAllProv ? (
          <>
            <button
              onClick={() => setHorizonView('all_train_plus_forecast')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                horizonView === 'all_train_plus_forecast'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-indigo-800 dark:text-indigo-300 hover:text-indigo-950 dark:hover:text-white'
              }`}
            >
              📊 Data Latih 2024–2026 + Proyeksi (1.035H + 100H)
            </button>
            <button
              onClick={() => setHorizonView('train_2026_plus_forecast')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                horizonView === 'train_2026_plus_forecast'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-indigo-800 dark:text-indigo-300 hover:text-indigo-950 dark:hover:text-white'
              }`}
            >
              📊 2026 + Proyeksi (304H + 100H)
            </button>
          </>
          ) : (
          <button
            onClick={() => setHorizonView('train_2026_plus_forecast')}
            className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
              horizonView !== 'forecast_only'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-indigo-800 dark:text-indigo-300 hover:text-indigo-950 dark:hover:text-white'
            }`}
          >
            📊 Data Latih 2026 + Proyeksi ({selectedProv} • 304H + 100H)
          </button>
          )}
          <button
          onClick={() => setHorizonView('forecast_only')}
          className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
            horizonView === 'forecast_only'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-indigo-800 dark:text-indigo-300 hover:text-indigo-950 dark:hover:text-white'
          }`}
          >
          📈 Proyeksi Saja (100H)
          </button>
          </div>
          </div>

          {/* COMPACT TRAIN - TEST - FORECASTING RANGE INFO */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500">
          <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
          <strong className="text-slate-700 dark:text-slate-300 font-sans">Data Latih:</strong>{' '}
          {isAllProv ? '1 Jan 2024 – 17 Des 2025 (Retrain s.d. 31 Okt 2026 • 1.035H)' : '1 Jan – 1 Sep 2026 (Retrain s.d. 31 Okt 2026 • 304H)'}
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden md:inline">•</span>
          <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
          <strong className="text-slate-700 dark:text-slate-300 font-sans">Data Uji:</strong>{' '}
          {isAllProv ? '18 Des 2025 – 4 Jan 2026 (18H Nataru)' : '2 Sep – 29 Sep 2026 (28H Holdout)'}
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden md:inline">•</span>
          <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />
          <strong className="text-slate-700 dark:text-slate-300 font-sans">Proyeksi:</strong> 1 Nov 2026 – 8 Feb 2027 (100H)
          </span>
          </div>
          </div>

      {!isAllProv && !provData && (
        provinceLoadError ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-800 dark:text-rose-200">
            <span>Gagal memuat data proyeksi untuk {selectedProv}: {provinceLoadError}</span>
            {onRetryProvinceLoad && (
              <button
                type="button"
                onClick={onRetryProvinceLoad}
                className="px-3 py-1.5 rounded-md font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors self-start sm:self-auto"
              >
                Muat Ulang Data Provinsi
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 text-xs text-indigo-800 dark:text-indigo-200">
            <span className="w-3.5 h-3.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin inline-block" />
            <span>
              {isLoadingProvince ? `Memuat data historis & proyeksi provinsi ${selectedProv}...` : `Menyiapkan data provinsi ${selectedProv}...`}
            </span>
          </div>
        )
      )}

      {/* 2. EXECUTIVE PROJECTIONS SUMMARY (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Volume Nataru */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
            <span>Proyeksi 18H {isAllProv ? '(Nasional)' : `(${selectedProv})`}</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 whitespace-nowrap shrink-0">
              18 Des – 4 Jan
            </span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight text-slate-900 dark:text-white mt-1">
            {formatNumber(kpis.fc18Tot)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-2">
            <span>Rerata: <strong className="text-slate-800 dark:text-slate-200">{formatNumber(kpis.avg18)}</strong>/hari</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">{formatPercent(kpis.yoyTot)} vs 2025</span>
          </div>
        </div>

        {/* Card 2: Puncak Mudik Natal */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
            <span>Puncak Mudik Natal (H-1)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
              Kamis, 24 Des
            </span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight text-amber-700 dark:text-amber-400 mt-1">
            {formatNumber(kpis.xmasVal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-2">
            <span>vs 2025: {formatNumber(kpis.xmas25)}</span>
            <span className="text-amber-600 dark:text-amber-400 font-bold whitespace-nowrap">{formatPercent(kpis.yoyXmas)} YoY</span>
          </div>
        </div>

        {/* Card 3: Puncak Balik Tahun Baru */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
            <span>Puncak Balik Tahun Baru</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 whitespace-nowrap shrink-0">
              Minggu, 3 Jan
            </span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight text-rose-700 dark:text-rose-400 mt-1">
            {formatNumber(kpis.nyVal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-2">
            <span>vs 2025: {formatNumber(kpis.ny25)}</span>
            <span className="text-rose-600 dark:text-rose-400 font-bold whitespace-nowrap">{formatPercent(kpis.yoyNy)} YoY</span>
          </div>
        </div>

        {/* Card 4: Kebutuhan Armada Puncak */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
            <span>{selectedMetric === 'pnp' ? 'Kebutuhan Armada Puncak' : 'Penumpang Hari Puncak'}</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0">
              Siaga Operasi
            </span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight text-slate-900 dark:text-white mt-1">
            {formatNumber(kpis.oppPeakVal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {selectedMetric === 'pnp'
              ? `Trip armada ${selectedModa === 'TOTAL' ? 'multimoda' : MODA_DISPLAY_NAME[selectedModa]} beroperasi`
              : `Total pergerakan ${selectedModa === 'TOTAL' ? 'multimoda' : MODA_DISPLAY_NAME[selectedModa]}`}
          </div>
        </div>
      </div>

      {/* 3. MAIN FORECASTING CHART CARD (ZERO CI BOUNDS) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              Kurva Mobilitas Harian &amp; Proyeksi Nataru 26/27 ({isAllProv ? 'Nasional' : selectedProv} • {selectedModa === 'TOTAL' ? 'Semua Moda' : MODA_DISPLAY_NAME[selectedModa]})
            </h4>
            {!isOperating && (
              <p className="text-xs text-amber-500 mt-0.5">
                ⚠️ Catatan: Moda ini tidak beroperasi di wilayah terpilih (nilai 0).
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Model: {championModel.name}
            </span>
          </div>
        </div>

        <EChartWrapper options={chartOptions} style={{ height: '400px', width: '100%' }} />
      </div>

      {/* 4. DEDICATED 21-DAY NATARU BAR CHART (2024 vs 2025 vs PROYEKSI 2026) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                Grafik Batang Komparasi Volume Harian Posko Nataru (21 Hari: 17 Des – 6 Jan)
              </h4>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan 3 tahun pada jendela posko penuh 21 hari (berbeda dengan evaluasi model 18 hari di kartu KPI atas) — {isAllProv ? 'Nasional' : selectedProv} • {selectedModa === 'TOTAL' ? 'Semua Moda' : MODA_DISPLAY_NAME[selectedModa]}.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsNataruBarMinimized(!isNataruBarMinimized)}
              className="text-xs px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium transition-colors whitespace-nowrap"
              title={isNataruBarMinimized ? 'Tampilkan Grafik Batang' : 'Minimize / Sembunyikan'}
            >
              {isNataruBarMinimized ? '▼ Tampilkan' : '▲ Minimize'}
            </button>
          </div>
        </div>

        {!isNataruBarMinimized && (
          <>
            {/* NATARU 3-YEAR 21-DAY TOTAL STRIP (No duplicate peak card) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 font-mono text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 font-sans text-[11px] block">Realisasi 2024/2025 (21H)</span>
                  <div className="font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5">
                    {formatNumber(nataru21Totals.tot24)}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 font-mono text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="text-amber-700 dark:text-amber-400 font-sans text-[11px] block font-semibold">Realisasi 2025/2026 (21H)</span>
                  <div className="font-bold text-amber-800 dark:text-amber-300 text-sm mt-0.5">
                    {formatNumber(nataru21Totals.tot25)}
                  </div>
                </div>
                {nataru21Totals.tot24 > 0 && (
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                    {formatPercent((nataru21Totals.tot25 / nataru21Totals.tot24 - 1) * 100)} YoY
                  </span>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 font-mono text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="text-indigo-600 dark:text-indigo-400 font-sans text-[11px] block font-semibold">Proyeksi 2026/2027 (21H)</span>
                  <div className="font-bold text-indigo-700 dark:text-indigo-300 text-sm mt-0.5">
                    {formatNumber(nataru21Totals.tot26)}
                  </div>
                </div>
                {nataru21Totals.tot25 > 0 && (
                  <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                    {formatPercent((nataru21Totals.tot26 / nataru21Totals.tot25 - 1) * 100)} YoY
                  </span>
                )}
              </div>
            </div>

            {nataruBarChartOption && (
              <div className="pt-2">
                <EChartWrapper options={nataruBarChartOption} style={{ height: '360px', width: '100%' }} />
              </div>
            )}
          </>
        )}
      </div>

      {/* 5. MODAL SHARE & 5-MODA COMPARISON TABLE (NATARU 18 DAYS) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              Tabel Komparasi Antarmoda Periode Nataru (18 Hari: 18 Des 2026 – 4 Jan 2027)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan akumulasi proyeksi 2026 terhadap realisasi tahun 2025 per moda transportasi ({isAllProv ? 'Nasional' : selectedProv}).
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2.5 py-1 rounded">
            {isAllProv ? 'Nasional' : selectedProv} • {selectedMetric === 'pnp' ? 'Penumpang' : 'Armada'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="py-2.5 font-semibold">Moda Transportasi</th>
                <th className="py-2.5 text-right font-semibold">Realisasi 2025</th>
                <th className="py-2.5 text-right font-semibold">Proyeksi 2026</th>
                <th className="py-2.5 text-right font-semibold">Selisih Vol</th>
                <th className="py-2.5 text-center font-semibold">Pertumbuhan YoY</th>
                <th className="py-2.5 text-right font-semibold">Pangsa (Share %)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {comparisonRows.map((row) => {
                const isTotal = row.moda === 'TOTAL';

                return (
                  <tr
                    key={row.moda}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      isTotal ? 'font-bold bg-slate-50/70 dark:bg-slate-800/50' : ''
                    }`}
                  >
                    <td className="py-2.5 font-sans font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: (COLOR as any)[row.moda] || '#0284c7' }}
                      />
                      <span>{MODA_DISPLAY_NAME[row.moda] || row.moda}</span>
                      {!row.isOperating && <span className="text-[10px] text-slate-400 font-normal italic">(Tidak Beroperasi)</span>}
                    </td>
                    <td className="py-2.5 text-right text-slate-500">
                      {row.isOperating ? formatNumber(row.base2025) : '-'}
                    </td>
                    <td className="py-2.5 text-right font-bold text-indigo-700 dark:text-indigo-400">
                      {row.isOperating ? formatNumber(row.fc2026) : '-'}
                    </td>
                    <td className="py-2.5 text-right text-slate-600 dark:text-slate-400">
                      {row.isOperating ? formatNumber(row.diff) : '-'}
                    </td>
                    <td className="py-2.5 text-center font-bold">
                      {row.isOperating ? (
                        <span className={row.yoy >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}>
                          {formatPercent(row.yoy)}
                        </span>
                      ) : '-'}
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-700 dark:text-slate-300">
                      {row.isOperating && !isTotal ? `${formatDecimal(row.share)}%` : isTotal ? '100%' : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. MODEL SPECIFICATION & TOP 5 BENCHMARK RANKING TABLE */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                Spesifikasi Model & Evaluasi Akurasi Pengujian (Top 5 Model Terbaik)
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
              <span>🏆</span> Model Terpilih: {championModel.name}
            </span>
            <button
              onClick={() => setShowBenchmarkModal(!showBenchmarkModal)}
              className="px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold text-xs hover:bg-indigo-100 transition-colors"
            >
              {showBenchmarkModal ? '✕ Tutup Tabel 5 Model' : '📊 Lihat Tabel 5 Model Terbaik'}
            </button>
          </div>
        </div>

        {/* COMPACT METHODOLOGY INFO (NO CARD, SMALL & CLEAN) */}
        <p className="text-xs text-slate-600 dark:text-slate-400 font-mono leading-relaxed pt-1">
          <strong className="text-indigo-600 dark:text-indigo-400 font-sans">Partisi & Fitur:</strong>{' '}
          {isAllProv
            ? 'Data Latih: 1 Jan 2024 – 17 Des 2025 • Data Uji: 18 Des 2025 – 4 Jan 2026 (18H Posko Nataru) • Retrain: 1.035H • Fitur: 13 Fitur Terstandarisasi (incl. Tanggal Merah SKB 3 Menteri).'
            : `Data Latih: 1 Jan – 1 Sep 2026 (244H) • Data Uji: 2 – 29 Sep 2026 (28H Holdout ${selectedProv}) • Retrain: 304H • Fitur: 13 Fitur Terstandarisasi (incl. Tanggal Merah).`}
        </p>

        {/* 3 Metric Cards: MAPE, RMSE, MAE */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 block">
              MAPE (Mean Absolute % Error)
            </span>
            <div className="text-2xl font-black font-mono tracking-tight text-emerald-700 dark:text-emerald-400 mt-1">
              {formatDecimal(championModel.mape, 2)}%
            </div>
          </div>

          <div className="p-3 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
            <span className="text-[11px] font-bold text-indigo-800 dark:text-indigo-300 block">
              RMSE (Root Mean Squared Error)
            </span>
            <div className="text-2xl font-black font-mono tracking-tight text-indigo-700 dark:text-indigo-400 mt-1">
              {formatNumber(championModel.rmse)} <span className="text-xs font-normal text-slate-500">{selectedMetric === 'pnp' ? 'pnp/hari' : 'trip/hari'}</span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block">
              MAE & Directional Accuracy
            </span>
            <div className="text-2xl font-black font-mono tracking-tight text-slate-900 dark:text-white mt-1">
              {formatNumber(championModel.mae)} <span className="text-xs font-normal text-slate-500">{selectedMetric === 'pnp' ? 'pnp' : 'trip'} ({formatDecimal(championModel.dir_acc ?? 89.3, 1)}%)</span>
            </div>
          </div>
        </div>

        {/* COLLAPSIBLE BENCHMARK TABLE */}
        {showBenchmarkModal && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-indigo-200 dark:border-indigo-800 space-y-3">
            <div className="flex items-center justify-between">
              <h5 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                Hasil Benchmark 5 Model Terbaik PUSDATIN Kemenhub ({isAllProv ? 'Nasional' : selectedProv} • {selectedModa === 'TOTAL' ? 'Total Multimoda' : MODA_DISPLAY_NAME[selectedModa]})
              </h5>
              <button
                onClick={() => setShowBenchmarkModal(false)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ✕ Tutup
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
              <table className="w-full text-xs text-left font-mono">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-2 px-3 text-center w-12">Rank</th>
                    <th className="py-2 px-3 font-sans">Model Peramalan</th>
                    <th className="py-2 px-3 text-right">MAPE (%)</th>
                    <th className="py-2 px-3 text-right">WAPE (%)</th>
                    <th className="py-2 px-3 text-right">RMSE</th>
                    <th className="py-2 px-3 text-right">MAE</th>
                    <th className="py-2 px-3 text-center">Akurasi Arah</th>
                    <th className="py-2 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {benchmarkList.map((b: any, idx: number) => {
                    const isChamp = championModel.code === b.model_code || championModel.name === b.model_name;
                    return (
                      <tr
                        key={b.model_code || idx}
                        className={
                          isChamp
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40 font-bold border-l-4 border-l-emerald-600'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="py-2 px-3 text-center">{idx + 1}</td>
                        <td className="py-2 px-3 font-sans font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {isChamp && <span>🏆</span>}
                          <span>{b.model_name}</span>
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          {formatDecimal(b.mape, 2)}%
                        </td>
                        <td className="py-2 px-3 text-right text-slate-500">{formatDecimal(b.wape, 2)}%</td>
                        <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">{formatNumber(b.rmse)}</td>
                        <td className="py-2 px-3 text-right text-slate-500">{formatNumber(b.mae)}</td>
                        <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-400">{formatDecimal(b.dir_acc, 1)}%</td>
                        <td className="py-2 px-3 text-center font-sans">
                          {isChamp ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                              Terpilih (Terbaik)
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[10px]">Kandidat Alternatif</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 6. DAILY PROJECTION TABLE (100 DAYS BREAKDOWN) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              Tabel Rincian Harian Hasil Peramalan ({isAllProv ? 'Nasional' : selectedProv} • {MODA_DISPLAY_NAME[selectedModa]})
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Deret proyeksi harian tersimulasi dengan identifikasi hari puncak operasional.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 mr-1">Filter Rentang:</span>
            {[
              { id: 'nataru', label: 'Libur Nataru (18H)' },
              { id: 'q4', label: 'Kuartal IV (Q4)' },
              { id: 'all', label: 'Seluruh Horizon (100H)' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTableRange(f.id as any)}
                className={`px-2.5 py-1 rounded-md font-medium border ${
                  tableRange === f.id
                    ? 'bg-indigo-600 text-white border-indigo-600 font-semibold shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
          <table className="w-full text-xs text-left font-mono">
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-2 px-3 font-semibold">Tanggal</th>
                <th className="py-2 px-3 font-semibold">Hari</th>
                <th className="py-2 px-3 text-right font-semibold">Hasil Proyeksi 2026</th>
                <th className="py-2 px-3 text-right font-semibold">Realisasi 2025</th>
                <th className="py-2 px-3 text-center font-semibold">Pertumbuhan YoY</th>
                <th className="py-2 px-3 text-center font-semibold">Status Operasional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyRows.map((r: any) => {
                const val = !isOperating
                  ? 0
                  : selectedMetric === 'pnp'
                  ? (Number(r[`pbrg_${selectedModa}`] ?? r[selectedModa]) || 0)
                  : (Number(r[`abrg_${selectedModa}`] ?? r[`arm_${selectedModa}`]) || 0);

                const val25 = !isOperating ? 0 : getHistBaseline(prevYearDate(r.date), selectedModa, selectedMetric);
                const yoy = val25 > 0 ? ((val / val25 - 1) * 100) : 0;

                const isWeekend = r.day_name === 'Sabtu' || r.day_name === 'Minggu';
                const isXmasPeak = r.date === '2026-12-24';
                const isNyPeak = r.date === '2027-01-03';

                const statusBadge = isXmasPeak ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    Puncak Mudik Natal (H-1)
                  </span>
                ) : isNyPeak ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                    Puncak Balik Tahun Baru
                  </span>
                ) : r.is_nataru ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                    Periode Siaga Nataru
                  </span>
                ) : isWeekend ? (
                  <span className="text-slate-400 text-[10px]">Libur Akhir Pekan</span>
                ) : (
                  <span className="text-slate-400 text-[10px]">Hari Kerja Normal</span>
                );

                return (
                  <tr
                    key={r.date}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      isXmasPeak || isNyPeak ? 'bg-indigo-50/40 dark:bg-indigo-950/20 font-bold' : ''
                    }`}
                  >
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{r.date}</td>
                    <td className={`py-2 px-3 font-sans ${isWeekend ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>
                      {r.day_name}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-indigo-700 dark:text-indigo-400">
                      {formatNumber(val)}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-500">
                      {val25 > 0 ? formatNumber(val25) : '-'}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">
                      {val25 > 0 ? (
                        <span className={yoy >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}>
                          {formatPercent(yoy)}
                        </span>
                      ) : '-'}
                    </td>
                    <td className="py-2 px-3 text-center font-sans">{statusBadge}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
