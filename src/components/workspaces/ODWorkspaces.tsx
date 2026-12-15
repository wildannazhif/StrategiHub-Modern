'use client';

import React, { useState, useEffect, useRef } from 'react';
import { getBasePath } from '@/lib/constants';
import { SankeyWorkspace } from '@/components/workspaces/SankeyWorkspace';

interface ODWorkspaceProps {
  isDarkMode?: boolean;
}

export const ODMapWorkspace: React.FC<ODWorkspaceProps> = ({ isDarkMode = false }) => {
  const [iframeHeight, setIframeHeight] = useState<number>(1050);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const basePath = getBasePath();

  // src iframe berubah saat tema berganti, jadi tampilkan lagi indikator muat
  useEffect(() => {
    setIsLoading(true);
  }, [isDarkMode]);

  useEffect(() => {
    const handleMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === 'map_resize' && typeof e.data.height === 'number') {
        setIframeHeight(Math.max(950, e.data.height + 20));
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, []);

  // Sync theme
  useEffect(() => {
    if (iframeRef.current) {
      iframeRef.current.contentWindow?.postMessage({ type: 'theme_change', isDark: isDarkMode }, '*');
      try {
        iframeRef.current.contentDocument?.documentElement.classList.toggle('dark', isDarkMode);
      } catch (e) {}
    }
  }, [isDarkMode]);

  const handleLoad = () => {
    setIsLoading(false);
    if (iframeRef.current) {
      iframeRef.current.contentWindow?.postMessage({ type: 'theme_change', isDark: isDarkMode }, '*');
      try {
        iframeRef.current.contentDocument?.documentElement.classList.toggle('dark', isDarkMode);
      } catch (e) {}
    }
  };

  return (
    <div className="space-y-4">
      {/* MAP IFRAME CONTAINER (Seamless, zero redundant double headers, 100% theme synchronized) */}
      <div className="relative isolate z-0 w-full overflow-hidden bg-transparent">
        {isLoading && (
          <div
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-950"
            style={{ height: `${iframeHeight}px` }}
          >
            <div className="w-10 h-10 rounded-full border-[3px] border-slate-300 dark:border-slate-700 border-t-teal-500 animate-spin" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Memuat peta rute OD…</p>
          </div>
        )}
        <iframe
          ref={iframeRef}
          src={`${basePath}/peta_rute_od_echarts.html?dark=${isDarkMode ? '1' : '0'}`}
          onLoad={handleLoad}
          style={{ height: `${iframeHeight}px` }}
          className="w-full border-none transition-all duration-150 bg-transparent"
          title="Peta Rute OD Udara"
          scrolling="no"
        />
      </div>
    </div>
  );
};

// Seamless Native React Sankey Workspace (Zero iframe, 100% theme harmony, executive modern UI)
export const ODSankeyWorkspace: React.FC<ODWorkspaceProps> = ({ isDarkMode = false }) => {
  return <SankeyWorkspace isDarkMode={isDarkMode} />;
};
