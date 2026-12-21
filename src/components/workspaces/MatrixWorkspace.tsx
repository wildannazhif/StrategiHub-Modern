'use client';

import React, { useMemo } from 'react';
import { Table as TableIcon, MoveRight } from 'lucide-react';
import { DailyTimelineEntry, MetaKpis, MonthlySummaryEntry } from '@/types/mobility';
import { formatNumber, formatDecimal } from '@/lib/constants';

const MATRIX_MODES = ['UDARA', 'KA', 'BUS', 'ASDP', 'LAUT'] as const;
const SHORT_MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatShortIndoDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr || '-';
  const [y, m, d] = dateStr.split('-');
  const monthLabel = SHORT_MONTHS[parseInt(m, 10)] || m;
  return `${parseInt(d, 10)} ${monthLabel} ${y}`;
}

interface MatrixWorkspaceProps {
  meta: MetaKpis;
  monthly: MonthlySummaryEntry[];
  timeline?: DailyTimelineEntry[];
}

export const MatrixWorkspace: React.FC<MatrixWorkspaceProps> = ({ meta, monthly, timeline = [] }) => {
  // Compute YTD sums per moda from monthly_summary entries
  const modes = MATRIX_MODES;

  const modeTotals = useMemo(() => {
    return MATRIX_MODES.reduce((acc, m) => {
      let pnp_dat = 0;
      let pnp_brg = 0;
      let pnp_tot = 0;
      let arm_dat = 0;
      let arm_brg = 0;
      let arm_tot = 0;

      (monthly || []).forEach((mo: any) => {
        pnp_dat += Number(mo[`pdat_${m}`]) || 0;
        pnp_brg += Number(mo[`pbrg_${m}`]) || 0;
        pnp_tot += Number(mo[m]) || 0;
        arm_dat += Number(mo[`adat_${m}`]) || 0;
        arm_brg += Number(mo[`abrg_${m}`]) || 0;
        arm_tot += Number(mo[`arm_${m}`]) || 0;
      });

      let peakVal = 0;
      let peakDate = '';
      (timeline || []).forEach((row: any) => {
        const val = Number(row[m]) || 0;
        if (val > peakVal) {
          peakVal = val;
          peakDate = row.date || '';
        }
      });

      acc[m] = {
        pnp_dat,
        pnp_brg,
        pnp_tot,
        arm_dat,
        arm_brg,
        arm_tot,
        lf_dat: arm_dat ? pnp_dat / arm_dat : 0,
        lf_brg: arm_brg ? pnp_brg / arm_brg : 0,
        lf_tot: arm_tot ? pnp_tot / arm_tot : 0,
        peakVal,
        peakDate,
      };
      return acc;
    }, {} as Record<string, any>);
  }, [monthly, timeline]);

  // 13 Indicators Definition (100% legacy parity with real calculated sums)
  const indicators = [
    {
      id: 1,
      name: '1. Penumpang Datang (Kedatangan)',
      unit: 'orang',
      formula: '∑ P_datang',
      getValue: (m: string) => formatNumber(modeTotals[m]?.pnp_dat),
      getTotal: () => formatNumber(meta.total_pnp_dat_ytd),
    },
    {
      id: 2,
      name: '2. Penumpang Berangkat (Keberangkatan)',
      unit: 'orang',
      formula: '∑ P_berangkat',
      getValue: (m: string) => formatNumber(modeTotals[m]?.pnp_brg),
      getTotal: () => formatNumber(meta.total_pnp_brg_ytd),
    },
    {
      id: 3,
      name: '3. Total Penumpang Dua Arah',
      unit: 'orang',
      formula: '∑ (P_datang + P_berangkat)',
      getValue: (m: string) => formatNumber(modeTotals[m]?.pnp_tot),
      getTotal: () => formatNumber(meta.total_passengers_ytd),
      isBold: true,
      isRowHighlight: true,
    },
    {
      id: 4,
      name: '4. Armada Datang (Kedatangan)',
      unit: 'trip',
      formula: '∑ Trip_datang',
      getValue: (m: string) => formatNumber(modeTotals[m]?.arm_dat),
      getTotal: () => formatNumber(meta.total_arm_dat_ytd),
    },
    {
      id: 5,
      name: '5. Armada Berangkat (Keberangkatan)',
      unit: 'trip',
      formula: '∑ Trip_berangkat',
      getValue: (m: string) => formatNumber(modeTotals[m]?.arm_brg),
      getTotal: () => formatNumber(meta.total_arm_brg_ytd),
    },
    {
      id: 6,
      name: '6. Total Armada Beroperasi Dua Arah',
      unit: 'trip',
      formula: '∑ (Trip_datang + Trip_berangkat)',
      getValue: (m: string) => formatNumber(modeTotals[m]?.arm_tot),
      getTotal: () => formatNumber(meta.total_armada_ytd),
      isBold: true,
      isRowHighlight: true,
    },
    {
      id: 7,
      name: '7. Rasio Beban Datang (Load Factor Inbound)',
      unit: 'pnp/arm',
      formula: 'P_datang / Trip_datang',
      getValue: (m: string) => (modeTotals[m]?.arm_dat > 0 ? formatDecimal(modeTotals[m]?.lf_dat) : '-'),
      getTotal: () => formatDecimal(meta.total_pnp_dat_ytd / (meta.total_arm_dat_ytd || 1)),
    },
    {
      id: 8,
      name: '8. Rasio Beban Berangkat (Load Factor Outbound)',
      unit: 'pnp/arm',
      formula: 'P_berangkat / Trip_berangkat',
      getValue: (m: string) => formatDecimal(modeTotals[m]?.lf_brg),
      getTotal: () => formatDecimal(meta.total_pnp_brg_ytd / (meta.total_arm_brg_ytd || 1)),
    },
    {
      id: 9,
      name: '9. Rasio Beban Rata-Rata Total (Load Factor)',
      unit: 'pnp/arm',
      formula: 'Total Penumpang / Total Armada',
      getValue: (m: string) => formatDecimal(modeTotals[m]?.lf_tot),
      getTotal: () => formatDecimal(meta.total_passengers_ytd / (meta.total_armada_ytd || 1)),
      isHighlight: true,
    },
    {
      id: 10,
      name: '10. Pangsa Pasar Penumpang (Modal Split %)',
      unit: '%',
      formula: '(P_moda / Total_Nasional) × 100%',
      getValue: (m: string) => `${formatDecimal((modeTotals[m]?.pnp_tot / (meta.total_passengers_ytd || 1)) * 100, 1)}%`,
      getTotal: () => '100,0%',
      isBold: true,
    },
    {
      id: 11,
      name: '11. Pangsa Pasar Armada (%)',
      unit: '%',
      formula: '(Arm_moda / Total_Armada) × 100%',
      getValue: (m: string) => `${formatDecimal((modeTotals[m]?.arm_tot / (meta.total_armada_ytd || 1)) * 100, 1)}%`,
      getTotal: () => '100,0%',
    },
    {
      id: 12,
      name: '12. Volume Puncak Harian Tertinggi',
      unit: 'orang/hari',
      formula: 'max(P_harian_moda)',
      getValue: (m: string) => (modeTotals[m]?.peakVal > 0 ? formatNumber(modeTotals[m].peakVal) : '-'),
      getTotal: () => formatNumber(meta.all_time_peak_val),
    },
    {
      id: 13,
      name: '13. Tanggal Rekor Puncak Nasional',
      unit: 'tanggal',
      formula: 'arg max(P_harian)',
      getValue: (m: string) => (modeTotals[m]?.peakDate ? formatShortIndoDate(modeTotals[m].peakDate) : '-'),
      getTotal: () => `${formatShortIndoDate(meta.all_time_peak_date)} (H+3)`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TableIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Matriks Rekapitulasi 13 Indikator Utama Operasional Kemenhub
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Tabel komparasi matriks analitik lintas 5 moda transportasi dan agregat nasional (Periode: 1 Jan – 31 Okt 2026 • 304 Hari).
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 sm:hidden">
            <span>Geser tabel ke samping</span>
            <MoveRight className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
          </div>
        </div>
      </div>

      {/* MATRIX TABLE CONTAINER (Fits comfortably inside 1440px desktop with sidebar open) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-sm">
        <div className="overflow-x-auto w-full">
          <table className="w-full min-w-[860px] text-xs text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                <th className="py-2.5 px-3 font-bold min-w-[215px]">Indikator Kinerja</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[60px]">Satuan</th>
                <th className="py-2.5 px-2.5 font-semibold text-right min-w-[92px]">✈ Udara</th>
                <th className="py-2.5 px-2.5 font-semibold text-right min-w-[92px]">🚆 Kereta</th>
                <th className="py-2.5 px-2.5 font-semibold text-right min-w-[92px]">🚌 Bus</th>
                <th className="py-2.5 px-2.5 font-semibold text-right min-w-[92px]">⛴ ASDP</th>
                <th className="py-2.5 px-2.5 font-semibold text-right min-w-[92px]">🚢 Laut</th>
                <th className="py-2.5 px-3 font-bold text-right min-w-[115px] bg-slate-100/90 dark:bg-slate-800/90 text-slate-900 dark:text-white border-l-2 border-slate-200 dark:border-slate-700">
                  Total Nasional
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono">
              {indicators.map((ind) => (
                <tr
                  key={ind.id}
                  className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors ${
                    ind.isHighlight
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 font-bold'
                      : ind.isRowHighlight
                      ? 'bg-slate-50/80 dark:bg-slate-800/60 font-bold'
                      : ind.isBold
                      ? 'font-bold'
                      : ''
                  }`}
                >
                  <td className="py-2.5 px-3 font-sans font-medium text-slate-800 dark:text-slate-200">
                    <div className="font-semibold text-slate-900 dark:text-white">{ind.name}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">{ind.formula}</div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-sans text-slate-500 text-[11px] whitespace-nowrap">
                    {ind.unit}
                  </td>
                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {ind.getValue('UDARA')}
                  </td>
                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {ind.getValue('KA')}
                  </td>
                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {ind.getValue('BUS')}
                  </td>
                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {ind.getValue('ASDP')}
                  </td>
                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {ind.getValue('LAUT')}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap font-bold text-slate-900 dark:text-white bg-slate-50/80 dark:bg-slate-800/70 border-l-2 border-slate-200 dark:border-slate-700">
                    {ind.getTotal()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
