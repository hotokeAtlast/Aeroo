import { useCallback, useEffect, useState } from 'react';
import type { CityProfile } from '../lib/exposureEngine';

export interface LiveAirSnapshot {
  hourlyPm25: number[];
  hourlyPm10: number[];
  currentPm25: number;
  currentPm10: number;
  fetchedAt: string;
}

/** Fetches and caches live PM2.5 + PM10 data per city from the /api/air-quality endpoint. */
export function useLiveAirQuality(
  smogMode: 'severe' | 'live',
  activeCity: CityProfile
) {
  const [liveByCity, setLiveByCity] = useState<Record<string, LiveAirSnapshot>>({});
  const [liveFeedStatus, setLiveFeedStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [liveFeedError, setLiveFeedError] = useState<string | null>(null);

  const fetchLiveAirQuality = useCallback(
    async (targetCity: CityProfile, forceRefresh = false) => {
      if (!forceRefresh && liveByCity[targetCity.id]) {
        setLiveFeedStatus('ready');
        setLiveFeedError(null);
        return;
      }

      setLiveFeedStatus('loading');
      setLiveFeedError(null);
      try {
        const res = await fetch(
          `/api/air-quality?lat=${encodeURIComponent(targetCity.lat)}&lon=${encodeURIComponent(targetCity.lon)}`
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Live feed unavailable');
        }
        const snapshot: LiveAirSnapshot = {
          hourlyPm25: data.hourlyPm25 as number[],
          hourlyPm10: data.hourlyPm10 as number[],
          currentPm25: Number(data.currentPm25),
          currentPm10: Number(data.currentPm10),
          fetchedAt: String(data.fetchedAt ?? new Date().toISOString()),
        };
        setLiveByCity((prev) => ({ ...prev, [targetCity.id]: snapshot }));
        setLiveFeedStatus('ready');
      } catch {
        setLiveFeedStatus('error');
        setLiveFeedError('Live feed temporarily offline — showing reference curve');
      }
    },
    [liveByCity]
  );

  // Fetch real live PM2.5 + PM10 whenever in live mode or city changes
  useEffect(() => {
    if (smogMode !== 'live') {
      setLiveFeedStatus('idle');
      setLiveFeedError(null);
      return;
    }
    fetchLiveAirQuality(activeCity, false);
  }, [smogMode, activeCity, fetchLiveAirQuality]);

  const liveSnapshot = smogMode === 'live' ? liveByCity[activeCity.id] : undefined;

  return {
    liveSnapshot,
    liveFeedStatus,
    liveFeedError,
    fetchLiveAirQuality,
  };
}
