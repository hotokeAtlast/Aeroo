import { useState, type FormEvent } from 'react';
import { ArrowRight, Pencil, Plus, RefreshCw, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  formatHourLabel,
  MASK_FACTORS,
  MODE_SPECS,
  type CityProfile,
  type FamilyMember,
  type MemberBudgetSummary,
  type PlannedActivity,
  type RoutineSwapRecommendation,
} from '../lib/exposureEngine';
import { ExposureTimelineChart } from './ExposureTimelineChart';
import { MemberAvatar } from './MemberAvatar';

interface IndiaSearchResult {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
}

interface DailyBudgetViewProps {
  member: FamilyMember;
  summary: MemberBudgetSummary;
  activities: PlannedActivity[];
  swaps: RoutineSwapRecommendation[];
  hourlyPm25: number[];
  hourlyPm10: number[];
  currentPm25: number;
  currentPm10: number;
  liveFetchedAt: string | null;
  cleanWindow: { startHour: number; avgPm25: number };
  city: CityProfile;
  cities: CityProfile[];
  onSelectCity: (cityId: string) => void;
  onAddIndianCity: (result: IndiaSearchResult) => void;
  smogMode: 'severe' | 'live';
  onChangeSmogMode: (mode: 'severe' | 'live') => void;
  liveFeedStatus: 'idle' | 'loading' | 'ready' | 'error';
  liveFeedError: string | null;
  onRefreshLive: () => void;
  onApplySwap: (swap: RoutineSwapRecommendation) => void;
  canUndoSwap: boolean;
  onUndoSwap: () => void;
  lastAppliedNotice: string | null;
  onOpenAddActivity: () => void;
  onEditActivity: (activity: PlannedActivity) => void;
  onDeleteActivity: (activityId: string) => void;
  onOpenCoach: () => void;
}

export function DailyBudgetView({
  member,
  summary,
  activities,
  swaps,
  hourlyPm25,
  hourlyPm10,
  currentPm25,
  currentPm10,
  liveFetchedAt,
  cleanWindow,
  city,
  cities,
  onSelectCity,
  onAddIndianCity,
  smogMode,
  onChangeSmogMode,
  liveFeedStatus,
  liveFeedError,
  onRefreshLive,
  onApplySwap,
  canUndoSwap,
  onUndoSwap,
  lastAppliedNotice,
  onOpenAddActivity,
  onEditActivity,
  onDeleteActivity,
  onOpenCoach,
}: DailyBudgetViewProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<IndiaSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);

  const peakPm25 = Math.max(...hourlyPm25, 0);
  const peakPm10 = Math.max(...hourlyPm10, 0);
  const breakdownMap = new Map(summary.breakdown.map((b) => [b.activityId, b]));
  const topSwap = swaps[0] ?? null;

  const highestAct = summary.highestImpactActivity
    ? activities.find((a) => a.id === summary.highestImpactActivity?.activityId)
    : null;
  const highestExp = summary.highestImpactActivity;

  const statusColorClass =
    summary.status === 'over-budget'
      ? 'text-red-700'
      : summary.status === 'near-limit'
        ? 'text-amber-700'
        : 'text-emerald-700';

  const barScaleMax = Math.max(100, summary.usedPct);

  const handleIndiaSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchMessage('Enter at least 2 letters of an Indian city or town.');
      setSearchResults([]);
      return;
    }

    setSearchLoading(true);
    setSearchMessage(null);
    try {
      const res = await fetch(`/api/india-cities?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not search Indian cities.');
      }
      const list = (data.cities ?? []) as IndiaSearchResult[];
      setSearchResults(list);
      if (list.length === 0) {
        setSearchMessage(`No Indian city matched "${q}". Only locations within India are supported.`);
      }
    } catch (err) {
      setSearchMessage(err instanceof Error ? err.message : 'Unable to search Indian cities.');
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Context Strip: India-Only Location + Live PM2.5 & PM10 + Peak/Clean Summary */}
      <section
        aria-label="India location and live PM2.5 PM10 conditions"
        className="bg-white border border-slate-200 rounded-xl px-5 py-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="city-selector" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                City (India)
              </label>
              <select
                id="city-selector"
                value={city.id}
                onChange={(e) => onSelectCity(e.target.value)}
                className="px-3 py-1.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}, {c.region}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setSearchMessage(null);
              }}
              aria-expanded={searchOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-slate-500" />
              Find Indian City
            </button>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Air quality data mode">
              <button
                type="button"
                onClick={() => onChangeSmogMode('live')}
                aria-pressed={smogMode === 'live'}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  smogMode === 'live'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live PM2.5 &amp; PM10
              </button>
              <button
                type="button"
                onClick={() => onChangeSmogMode('severe')}
                aria-pressed={smogMode === 'severe'}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  smogMode === 'severe'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Severe Smog Sim
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            {smogMode === 'live' && (
              <button
                type="button"
                onClick={onRefreshLive}
                disabled={liveFeedStatus === 'loading'}
                aria-label="Refresh live PM2.5 and PM10 readings"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${liveFeedStatus === 'loading' ? 'animate-spin' : ''}`} />
                {liveFeedStatus === 'loading' ? 'Updating...' : 'Refresh'}
              </button>
            )}
          </div>
        </div>

        {/* Live PM2.5 & PM10 Telemetry Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-x-5 gap-y-1.5 text-xs text-slate-600 font-mono tabular-nums">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-1">
            <span>
              {smogMode === 'live' ? 'Live Now' : 'Episode Now'}{' '}
              <strong className="text-slate-900">PM2.5 {Math.round(currentPm25)} µg/m³</strong>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">·</span>
            <span>
              <strong className="text-amber-800">PM10 {Math.round(currentPm10)} µg/m³</strong>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">/</span>
            <span>
              24h Peak{' '}
              <strong className="text-slate-900">
                {Math.round(peakPm25)} / {Math.round(peakPm10)} µg/m³
              </strong>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">/</span>
            <span>
              Cleanest{' '}
              <strong className="text-teal-800">
                {formatHourLabel(cleanWindow.startHour)} ({Math.round(cleanWindow.avgPm25)} µg/m³)
              </strong>
            </span>
          </div>

          <div className="font-sans text-xs text-slate-500">
            {smogMode === 'live' && liveFeedError ? (
              <span className="text-amber-700">{liveFeedError}</span>
            ) : smogMode === 'live' && liveFetchedAt ? (
              <span>Open-Meteo live · IST</span>
            ) : (
              <span>Peak winter inversion stress test</span>
            )}
          </div>
        </div>

        {/* Inline India-Only City Search Drawer */}
        {searchOpen && (
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <form onSubmit={handleIndiaSearch} className="flex flex-wrap items-center gap-2">
              <label htmlFor="india-city-search" className="sr-only">
                Search any city or town in India
              </label>
              <input
                id="india-city-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any city or town in India (e.g., Varanasi, Surat, Ludhiana, Kochi)..."
                className="flex-1 min-w-[220px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              <button
                type="submit"
                disabled={searchLoading}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {searchLoading ? 'Searching...' : 'Search India'}
              </button>
            </form>

            {searchMessage && (
              <p role="status" className="text-xs text-slate-600">
                {searchMessage}
              </p>
            )}

            {searchResults.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onAddIndianCity(item);
                      setSearchOpen(false);
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:border-teal-700 hover:bg-teal-50/40 transition-colors"
                  >
                    {item.name}, {item.region}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Primary Focal Anchor: Selected Member's Daily PM2.5 Exposure Budget */}
      <section
        aria-label={`${member.name}'s daily exposure budget`}
        className="bg-white border border-slate-200 rounded-xl p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="flex items-start gap-4">
            <MemberAvatar name={member.name} avatarUrl={member.avatarUrl} size="lg" />
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  {member.name}&apos;s Exposure Budget
                </h1>
                <span className="text-xs text-slate-500">
                  {member.roleLabel} · Age {member.age}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl">{member.notes}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x sm:divide-slate-200 lg:text-right font-mono tabular-nums shrink-0 pt-2 sm:pt-0 border-t border-slate-100 sm:border-t-0">
            <div className="sm:pr-5">
              <div className="text-xs font-sans text-slate-500">Daily Budget Used</div>
              <div className={`text-3xl font-semibold tracking-tight mt-0.5 ${statusColorClass}`}>
                {summary.usedPct}%
              </div>
              <div className={`text-xs font-sans font-medium mt-0.5 ${statusColorClass}`}>
                {summary.statusLabel}
              </div>
            </div>

            <div className="sm:px-5">
              <div className="text-xs font-sans text-slate-500">Inhaled PM2.5 Dose</div>
              <div className="text-xl font-semibold text-slate-900 mt-1">
                {summary.totalDoseUg} <span className="text-xs font-normal text-slate-500">/ {summary.dailyBudgetUg} µg</span>
              </div>
              <div className="text-xs font-sans text-slate-500 mt-0.5">
                {summary.remainingUg >= 0
                  ? `${summary.remainingUg} µg remaining today`
                  : `${Math.abs(summary.remainingUg)} µg over protective cap`}
              </div>
            </div>

            <div className="sm:pl-5">
              <div className="text-xs font-sans text-slate-500">Routine Emissions</div>
              <div className="text-xl font-semibold text-slate-900 mt-1">
                {summary.totalCo2Kg.toFixed(2)} <span className="text-xs font-normal text-slate-500">kg CO₂</span>
              </div>
              <div className="text-xs font-sans text-slate-500 mt-0.5">
                {activities.length} planned blocks
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Daily Budget Ledger Bar with 100% Threshold Marker */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2 font-mono tabular-nums">
            <span>0%</span>
            <span>Protective daily cap (100% = {summary.dailyBudgetUg} µg)</span>
            <span>{Math.round(barScaleMax)}%</span>
          </div>

          <div className="relative h-5 bg-slate-100 rounded-md overflow-hidden flex border border-slate-200">
            {summary.breakdown.map((item) => {
              const act = activities.find((a) => a.id === item.activityId);
              const widthPct = Math.max(1.5, (item.budgetPct / barScaleMax) * 100);
              const segColor =
                item.budgetPct >= 35
                  ? 'bg-red-700'
                  : item.budgetPct >= 20
                    ? 'bg-amber-600'
                    : 'bg-teal-700';

              return (
                <div
                  key={item.activityId}
                  style={{ width: `${widthPct}%` }}
                  title={`${act?.title ?? 'Activity'}: ${item.budgetPct}% (${item.doseUg} µg)`}
                  className={`${segColor} h-full border-r border-white/70 last:border-r-0 transition-opacity hover:opacity-90`}
                />
              );
            })}

            {barScaleMax > 100 && (
              <div
                aria-hidden="true"
                style={{ left: `${(100 / barScaleMax) * 100}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-slate-900"
              />
            )}
          </div>
        </div>

        {/* Concrete Actionable Coach Callout */}
        <div className="mt-5 pt-5 border-t border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            {lastAppliedNotice && (
              <p className="text-xs font-medium text-teal-800">{lastAppliedNotice}</p>
            )}
            {highestAct && highestExp && topSwap ? (
              <p className="text-sm text-slate-800 leading-relaxed">
                By <strong className="font-semibold text-slate-900">{highestAct.title}</strong> ({formatHourLabel(highestAct.startHour)}), {member.name}&apos;s budget reaches{' '}
                <strong className="font-mono tabular-nums text-slate-900">{highestExp.cumulativePctAfter}%</strong> used ({highestExp.budgetPct}% from this block alone).{' '}
                <strong className="font-semibold text-teal-800">{topSwap.headline}.</strong>
              </p>
            ) : (
              <p className="text-sm text-slate-700 leading-relaxed">
                {member.name}&apos;s planned schedule stays at{' '}
                <strong className="font-mono tabular-nums text-slate-900">{summary.usedPct}%</strong> of today&apos;s protective PM2.5 budget in {city.name} (live PM10 {Math.round(currentPm10)} µg/m³). Ask the AI Smog Coach for room-by-room indoor air tips or low-emission routines.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {canUndoSwap && (
              <button
                type="button"
                onClick={onUndoSwap}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Undo swap
              </button>
            )}
            {topSwap ? (
              <button
                type="button"
                onClick={() => onApplySwap(topSwap)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                Apply Top Swap (-{topSwap.savedBudgetPct}%)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCoach}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                Open AI Smog Coach
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2-Column Balanced Row: 24h Inversion Chart + Concrete Routine Swaps */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 flex flex-col">
          <ExposureTimelineChart
            hourlyPm25={hourlyPm25}
            hourlyPm10={hourlyPm10}
            activities={activities}
            breakdown={summary.breakdown}
            cleanWindowStart={cleanWindow.startHour}
            memberName={member.name}
          />
        </div>

        <section
          aria-label="Concrete routine swaps"
          className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  High-Impact Routine Swaps
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  One-click schedule adjustments calculated from {city.name}&apos;s hourly curve
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                {swaps.length} available
              </span>
            </div>

            {swaps.length === 0 ? (
              <div className="py-10 text-center border-t border-slate-100">
                <p className="text-sm font-medium text-slate-800">
                  Schedule optimized for today&apos;s air quality
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  No major unmitigated PM2.5 spikes remain for {member.name}. Switch to &ldquo;Severe Smog Sim&rdquo; to stress-test peak winter inversion days.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 border-t border-slate-200">
                {swaps.slice(0, 3).map((swap) => (
                  <li key={swap.id} className="py-3.5 first:pt-3.5 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900">
                          {swap.title}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {swap.explanation}
                        </p>
                        <div className="mt-2 text-xs font-mono tabular-nums text-teal-800 font-medium">
                          Saves {swap.savedBudgetPct}% ({swap.savedDoseUg} µg)
                          {swap.co2SavedKg > 0 && (
                            <span className="text-slate-500 font-normal">
                              {' '}· Cuts {swap.co2SavedKg.toFixed(2)} kg CO₂
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onApplySwap(swap)}
                        aria-label={`Apply swap: ${swap.title}`}
                        className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
                      >
                        Apply Swap
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 text-xs text-slate-500">
            {city.inversionNote}
          </div>
        </section>
      </div>

      {/* Daily Activity Exposure Ledger Table */}
      <section
        aria-label={`${member.name}'s daily activity schedule`}
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Daily Activity Exposure Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every planned location and commute converted into ambient PM2.5 / PM10, inhaled dose, and budget share
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddActivity}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Activity
          </button>
        </div>

        {activities.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No activities logged for {member.name} yet
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Add commutes, school pickups, cooking sessions, or errands to calculate {member.name}&apos;s personal PM2.5 budget and discover low-exposure swaps.
            </p>
            <button
              type="button"
              onClick={onOpenAddActivity}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Activity
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3 whitespace-nowrap">Time</th>
                  <th className="py-3 px-3 whitespace-nowrap">Activity</th>
                  <th className="py-3 px-3 whitespace-nowrap">Environment &amp; Protection</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Ambient PM2.5 / PM10</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Inhaled Dose</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Budget Share</th>
                  <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {activities
                  .slice()
                  .sort((a, b) => a.startHour - b.startHour)
                  .map((act) => {
                    const exp = breakdownMap.get(act.id);
                    const pct = exp?.budgetPct ?? 0;
                    const shareColor =
                      pct >= 35
                        ? 'text-red-700 font-semibold'
                        : pct >= 20
                          ? 'text-amber-700 font-semibold'
                          : 'text-slate-900 font-medium';

                    return (
                      <tr key={act.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          <div>{formatHourLabel(act.startHour)}</div>
                          <div className="text-slate-400">{act.durationHours}h</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-slate-900">{act.title}</div>
                          <div className="text-xs text-slate-500 capitalize">
                            {act.category.replace('-', ' ')}
                            {act.co2Kg > 0 && ` · ${act.co2Kg.toFixed(2)} kg CO₂`}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-600">
                          <div>{MODE_SPECS[act.mode].shortLabel}</div>
                          <div className="text-slate-400">{MASK_FACTORS[act.mask].label}</div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <div className="text-slate-900">{Math.round(exp?.ambientPm25 ?? 0)} µg/m³</div>
                          <div className="text-amber-800/90">PM10 {Math.round(exp?.ambientPm10 ?? 0)}</div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                          {exp?.doseUg ?? 0} µg
                        </td>
                        <td className={`py-3.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap ${shareColor}`}>
                          <div>{pct}%</div>
                          <div className="text-slate-400 font-normal">
                            cum. {exp?.cumulativePctAfter ?? pct}%
                          </div>
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditActivity(act)}
                              aria-label={`Edit ${act.title}`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteActivity(act.id)}
                              aria-label={`Delete ${act.title}`}
                              className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
