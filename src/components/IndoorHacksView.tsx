import { useState } from 'react';
import { Check } from 'lucide-react';
import {
  simulateIndoorHacksImpact,
  type FamilyMember,
  type IndoorHackDefinition,
  type PlannedActivity,
} from '../lib/exposureEngine';

interface IndoorHacksViewProps {
  hacks: IndoorHackDefinition[];
  members: FamilyMember[];
  activities: PlannedActivity[];
  hourlyPm25: number[];
  onApplyHacksToSchedule: (activeHackIds: string[]) => void;
}

type FilterCategory = 'all' | IndoorHackDefinition['category'];

const FILTER_TABS: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: 'All Hacks' },
  { id: 'indoor-air', label: 'Indoor Filtration' },
  { id: 'kitchen', label: 'Clean Kitchen' },
  { id: 'building-seal', label: 'Home Sealing' },
  { id: 'mobility', label: 'Low-Emission Transit' },
];

export function IndoorHacksView({
  hacks,
  members,
  activities,
  hourlyPm25,
  onApplyHacksToSchedule,
}: IndoorHacksViewProps) {
  const [selectedHackIds, setSelectedHackIds] = useState<string[]>([
    'hack-cr-box',
    'hack-clean-cooking',
  ]);
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const toggleHack = (id: string) => {
    setAppliedBanner(null);
    setSelectedHackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const simulation = simulateIndoorHacksImpact(
    members,
    activities,
    hourlyPm25,
    hacks,
    selectedHackIds
  );

  const visibleHacks =
    filter === 'all' ? hacks : hacks.filter((h) => h.category === filter);

  const handleApplyAll = () => {
    if (selectedHackIds.length === 0) return;
    onApplyHacksToSchedule(selectedHackIds);
    setAppliedBanner(
      `Applied ${selectedHackIds.length} upgrade${selectedHackIds.length > 1 ? 's' : ''} directly to your household's daily schedule.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Household Simulation Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Indoor Air Hacks &amp; Low-Emission Simulator
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Toggle practical home upgrades to preview their exact impact on every family member&apos;s PM2.5 budget and carbon emissions before applying them.
            </p>
          </div>

          <button
            type="button"
            onClick={handleApplyAll}
            disabled={selectedHackIds.length === 0 || simulation.totalDoseSavedUg === 0}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            Apply Selected to Schedule
          </button>
        </div>

        {appliedBanner && (
          <div className="mt-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900">
            {appliedBanner}
          </div>
        )}

        {/* 4-column metric strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 font-mono tabular-nums">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">Current Avg Budget</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              {simulation.baselineAvgPct}%
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">Projected Avg Budget</div>
            <div className="text-2xl font-semibold text-teal-800 mt-1">
              {simulation.projectedAvgPct}%
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">PM2.5 Dose Avoided</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              -{simulation.totalDoseSavedUg} <span className="text-xs font-normal text-slate-500">µg/day</span>
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">Daily CO₂ Reduced</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              -{simulation.totalCo2SavedKg.toFixed(2)} <span className="text-xs font-normal text-slate-500">kg</span>
            </div>
          </div>
        </div>

        {/* Per-member breakdown table */}
        <div className="mt-5 pt-5 border-t border-slate-200">
          <h2 className="text-xs font-semibold text-slate-600 mb-3">
            Per-Member Projected Impact
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {simulation.memberComparisons.map((mc) => (
              <div
                key={mc.memberId}
                className="flex items-center justify-between px-3.5 py-2.5 border border-slate-200 rounded-lg text-xs"
              >
                <span className="font-medium text-slate-900">{mc.name}</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {mc.baselinePct}% →{' '}
                  <strong className="text-teal-800">{mc.projectedPct}%</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Filter Bar + Hack Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter hacks by category">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {selectedHackIds.length} of {hacks.length} selected
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleHacks.map((hack) => {
            const isSelected = selectedHackIds.includes(hack.id);
            return (
              <div
                key={hack.id}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-colors ${
                  isSelected ? 'border-teal-700 bg-teal-50/20' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500 font-mono">
                        {hack.costEstimate} · <span className="text-teal-800 font-medium">{hack.reductionSummary}</span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 mt-1">
                        {hack.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleHack(hack.id)}
                      aria-pressed={isSelected}
                      aria-label={`${isSelected ? 'Remove' : 'Simulate'} ${hack.title}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? 'Simulating' : 'Simulate'}
                    </button>
                  </div>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                    {hack.scienceExplanation}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
