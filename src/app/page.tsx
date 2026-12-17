'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from '@/components/layout/Header';
import { Sidebar, TabId } from '@/components/layout/Sidebar';
import { OverviewKpiCards } from '@/components/kpi/OverviewKpiCards';
import { TimelineWorkspace } from '@/components/workspaces/TimelineWorkspace';
import { LebaranWorkspace } from '@/components/workspaces/LebaranWorkspace';
import { LoadFactorWorkspace } from '@/components/workspaces/LoadFactorWorkspace';
import { TopHubsWorkspace } from '@/components/workspaces/TopHubsWorkspace';
import { MatrixWorkspace } from '@/components/workspaces/MatrixWorkspace';
import { SpatialMapWorkspace } from '@/components/workspaces/SpatialMapWorkspace';
import { ForecastingWorkspace } from '@/components/workspaces/ForecastingWorkspace';
import { ForecastingLebaranWorkspace } from '@/components/workspaces/ForecastingLebaranWorkspace';
import { ForecastingTollGateWorkspace } from '@/components/workspaces/ForecastingTollGateWorkspace';
import { SimulatorWorkspace } from '@/components/workspaces/SimulatorWorkspace';
import { ODMapWorkspace, ODSankeyWorkspace } from '@/components/workspaces/ODWorkspaces';
import { GlossaryWorkspace } from '@/components/workspaces/GlossaryWorkspace';
import { GlobalFilterBar, MobilityMetric, MobilityDirection } from '@/components/dashboard/GlobalFilterBar';
import { MobilityDataBundle } from '@/types/mobility';
import { TollGateForecastData } from '@/types/tollGateForecast';
import { getBasePath } from '@/lib/constants';

// Versi file data di public/data. Naikkan setiap kali file data berubah,
// agar browser mengambil versi baru; selama versi sama, file dilayani dari cache.
const DATA_VERSION = '2026-12-17.2';

export default function Home() {
  const [data, setData] = useState<MobilityDataBundle | null>(null);
  const [benchmarkResults, setBenchmarkResults] = useState<Record<string, any>>({});
  const [tollGateData, setTollGateData] = useState<TollGateForecastData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [provinceLoading, setProvinceLoading] = useState<{ nataru: boolean; lebaran: boolean }>({
    nataru: false,
    lebaran: false,
  });
  const [provinceError, setProvinceError] = useState<{ nataru: string | null; lebaran: string | null }>({
    nataru: null,
    lebaran: null,
  });
  const [activeTab, setActiveTab] = useState<TabId>('timeline');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true); // Default to Dark Mode matching user preference

  // Master Filter State (Default: Penumpang Berangkat)
  const [globalMetric, setGlobalMetric] = useState<MobilityMetric>('pnp');
  const [globalDirection, setGlobalDirection] = useState<MobilityDirection>('brg');

  // Responsive sidebar & Theme initialization
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsSidebarOpen(window.innerWidth >= 1024);
    }
    const saved = localStorage.getItem('sh_theme');
    if (saved) {
      setIsDarkMode(saved === 'dark');
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setIsDarkMode(true);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      setLoading(true);
      setBundleError(null);
      try {
        const base = getBasePath();
        const [bundleRes, benchRes, tollRes] = await Promise.all([
          fetch(`${base}/data/mobility_data_bundle.json?v=${DATA_VERSION}`, { signal: controller.signal }),
          fetch(`${base}/data/benchmark_forecast_results.json?v=${DATA_VERSION}`, { signal: controller.signal }),
          fetch(`${base}/data/toll_gate_forecast.json?v=${DATA_VERSION}`, { signal: controller.signal }),
        ]);

        if (!bundleRes.ok) {
          throw new Error(`HTTP ${bundleRes.status} saat memuat bundle data utama`);
        }

        const bundleJson = await bundleRes.json();
        if (controller.signal.aborted) return;
        setData(bundleJson);

        if (benchRes.ok) {
          const benchJson = await benchRes.json();
          if (!controller.signal.aborted) setBenchmarkResults(benchJson);
        }

        if (tollRes.ok) {
          const tollJson: TollGateForecastData = await tollRes.json();
          if (!controller.signal.aborted) setTollGateData(tollJson);
        }
      } catch (err: any) {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        console.error('Failed to load mobility data bundle:', err);
        setBundleError(err instanceof Error ? err.message : 'Gagal memuat data dashboard.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadData();
    return () => controller.abort();
  }, [reloadNonce]);

  // Lazy-load blob by_province forecast (masing-masing >9 MB) hanya saat
  // tab forecast-nya dibuka; tidak ikut diunduh pada loading awal.
  const provinceFetchRef = useRef<{ nataru: boolean; lebaran: boolean }>({ nataru: false, lebaran: false });

  const loadProvinceSplit = useCallback((kind: 'nataru' | 'lebaran') => {
    if (provinceFetchRef.current[kind]) return;
    provinceFetchRef.current[kind] = true;
    setProvinceLoading((prev) => ({ ...prev, [kind]: true }));
    setProvinceError((prev) => ({ ...prev, [kind]: null }));

    const base = getBasePath();
    const fileName = kind === 'nataru'
      ? 'forecast_nataru_by_province.json'
      : 'forecast_lebaran_by_province.json';

    fetch(`${base}/data/${fileName}?v=${DATA_VERSION}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((byProvince) => {
        setData((prev) => {
          if (!prev) return prev;
          if (kind === 'nataru') {
            return { ...prev, forecast_nataru: { ...prev.forecast_nataru, by_province: byProvince } };
          }
          return {
            ...prev,
            forecast_lebaran: { ...(prev as any).forecast_lebaran, by_province: byProvince },
          } as MobilityDataBundle;
        });
      })
      .catch((err) => {
        provinceFetchRef.current[kind] = false;
        const msg = err instanceof Error ? err.message : 'Gagal mengambil data provinsi';
        setProvinceError((prev) => ({ ...prev, [kind]: msg }));
        console.error(`Failed to load ${fileName}:`, err);
      })
      .finally(() => {
        setProvinceLoading((prev) => ({ ...prev, [kind]: false }));
      });
  }, []);

  useEffect(() => {
    if (!data) return;

    if (activeTab === 'forecasting' && !data.forecast_nataru.by_province && !provinceError.nataru) {
      loadProvinceSplit('nataru');
    }

    if (
      activeTab === 'forecasting_lebaran' &&
      !(data as any).forecast_lebaran?.by_province &&
      !provinceError.lebaran
    ) {
      loadProvinceSplit('lebaran');
    }
  }, [activeTab, data, loadProvinceSplit, provinceError.nataru, provinceError.lebaran]);

  // Sync theme class on <html>
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Reset scroll ke atas setiap ganti tab agar tidak mendarat di tengah konten
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  const toggleTheme = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sh_theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      return next;
    });
  };

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-800 dark:text-slate-200">
        <div className="w-12 h-12 rounded-xl bg-sky-900 text-white flex items-center justify-center font-bold text-lg mb-4 animate-pulse">
          SH
        </div>
        <h2 className="text-base font-bold tracking-tight">Memuat StrategiHub Analytics 2026...</h2>
        <p className="text-xs text-slate-400 mt-1 font-mono">Verifikasi 235.219 Baris Bersih &amp; Model Peramalan</p>
      </div>
    );
  }

  if (!data || bundleError) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-800 dark:text-slate-200">
        <div className="max-w-md w-full rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-sm">
          <div className="w-10 h-10 mx-auto rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
            !
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Data Dashboard Gagal Dimuat
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {bundleError || 'Berkas mobility_data_bundle.json tidak tersedia.'}
          </p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white transition-colors"
          >
            Coba Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  const tabTitles: Record<TabId, string> = {
    timeline: 'Kronologi Harian',
    lebaran: 'Lebaran 2026',
    loadfactor: 'Load Factor',
    tophubs: 'Top 30 Simpul',
    matrix: 'Matriks Kinerja',
    spatial: 'Peta Spasial',
    od_map: 'Peta Rute OD',
    sankey: 'Diagram Sankey',
    forecasting_lebaran: 'Proyeksi Lebaran 2027',
    forecasting: 'Proyeksi Nataru 26/27',
    forecasting_toll: 'Proyeksi Gerbang Tol 2027',
    simulator: 'Rekomendasi Armada',
    glossary: 'Data & Rumus',
  };

  return (
    <div className="h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors overflow-hidden">
      {/* HEADER (Fixed top, highest z-index) */}
      <Header
        meta={data.meta}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={toggleSidebar}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
        activeTabTitle={tabTitles[activeTab]}
      />

      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* SIDEBAR (Independent scroll, never clashes with header) */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            if (window.innerWidth < 1024) {
              setIsSidebarOpen(false);
            }
          }}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        {/* MAIN WORKSPACE CONTENT (Independent scroll container) */}
        <main ref={mainRef} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 min-h-0">
          {/* OVERVIEW KPI + FILTER GLOBAL: hanya di tab yang benar-benar memakai
              filter Penumpang/Armada & Berangkat/Datang. Di tab proyeksi, OD,
              Sankey, dan Data & Rumus strip ini tidak relevan dan hanya
              mendorong konten utama ke bawah. */}
          {(['timeline', 'lebaran', 'loadfactor', 'tophubs', 'spatial'] as TabId[]).includes(activeTab) && (
            <>
              <OverviewKpiCards
                meta={data.meta}
                metricsSummary={data.metrics_summary}
                metric={globalMetric}
                direction={globalDirection}
              />
              <GlobalFilterBar
                metric={globalMetric}
                direction={globalDirection}
                onChangeMetric={setGlobalMetric}
                onChangeDirection={setGlobalDirection}
              />
            </>
          )}

          {/* ACTIVE TAB CONTENT */}
          <div className="transition-all duration-150">
            {activeTab === 'timeline' && (
              <TimelineWorkspace
                timeline={data.daily_timeline}
                monthly={data.monthly_summary}
                dow={data.dow_summary}
                provinceGrowthData={data.province_monthly_data}
                isDarkMode={isDarkMode}
                globalMetric={globalMetric}
                globalDirection={globalDirection}
              />
            )}

            {activeTab === 'lebaran' && (
              <LebaranWorkspace
                lebaranDaily={data.lebaran_daily}
                surgeSummary={data.surge_summary}
                monthlySummary={data.monthly_summary}
                dailyTimeline={data.daily_timeline}
                metricsSummary={data.metrics_summary}
                isDarkMode={isDarkMode}
                globalMetric={globalMetric}
                globalDirection={globalDirection}
              />
            )}

            {activeTab === 'loadfactor' && (
              <LoadFactorWorkspace
                loadFactorStats={data.load_factor_stats}
                monthlySummary={data.monthly_summary}
                lebaranDaily={data.lebaran_daily}
                isDarkMode={isDarkMode}
                globalMetric={globalMetric}
                globalDirection={globalDirection}
              />
            )}

            {activeTab === 'tophubs' && (
              <TopHubsWorkspace
                topHubsPeak={data.top_hubs_peak}
                topHubsYtd={data.top_hubs_ytd}
                globalMetric={globalMetric}
                globalDirection={globalDirection}
              />
            )}

            {activeTab === 'matrix' && (
              <MatrixWorkspace
                meta={data.meta}
                monthly={data.monthly_summary}
                timeline={data.daily_timeline}
              />
            )}

            {activeTab === 'spatial' && (
              <SpatialMapWorkspace
                nodes={data.spatial_nodes}
                isDarkMode={isDarkMode}
                globalMetric={globalMetric}
                globalDirection={globalDirection}
              />
            )}

            {activeTab === 'forecasting_lebaran' && (
              <ForecastingLebaranWorkspace
                forecastData={(data as any).forecast_lebaran}
                timeline2024={(data as any).timeline_2024 || []}
                timeline2025={data.timeline_2025}
                timeline={data.daily_timeline}
                isDarkMode={isDarkMode}
                isLoadingProvince={provinceLoading.lebaran}
                provinceLoadError={provinceError.lebaran}
                onRetryProvinceLoad={() => loadProvinceSplit('lebaran')}
              />
            )}

            {activeTab === 'forecasting' && (
              <ForecastingWorkspace
                forecastData={data.forecast_nataru}
                benchmarkResults={benchmarkResults}
                timeline2024={(data as any).timeline_2024 || []}
                timeline2025={data.timeline_2025}
                timeline={data.daily_timeline}
                isDarkMode={isDarkMode}
                isLoadingProvince={provinceLoading.nataru}
                provinceLoadError={provinceError.nataru}
                onRetryProvinceLoad={() => loadProvinceSplit('nataru')}
              />
            )}

            {activeTab === 'forecasting_toll' && tollGateData && (
              <ForecastingTollGateWorkspace
                forecastData={tollGateData}
                isDarkMode={isDarkMode}
              />
            )}

            {activeTab === 'forecasting_toll' && !tollGateData && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                Data proyeksi gerbang tol tidak dapat dimuat.
              </div>
            )}

            {activeTab === 'simulator' && (
              <SimulatorWorkspace
                simpulList={data.simpul_recommendations}
              />
            )}

            {activeTab === 'od_map' && <ODMapWorkspace isDarkMode={isDarkMode} />}

            {activeTab === 'sankey' && <ODSankeyWorkspace isDarkMode={isDarkMode} />}

            {activeTab === 'glossary' && <GlossaryWorkspace />}
          </div>
        </main>
      </div>
    </div>
  );
}
