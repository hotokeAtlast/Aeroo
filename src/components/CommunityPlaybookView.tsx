import { useState } from 'react';
import { Check, Copy, FileText } from 'lucide-react';
import {
  calculateCommunityImpact,
  formatHourLabel,
  type CityProfile,
} from '../lib/exposureEngine';

interface CommunityPlaybookViewProps {
  city: CityProfile;
  hourlyPm25: number[];
  cleanWindow: { startHour: number; avgPm25: number };
}

export function CommunityPlaybookView({
  city,
  hourlyPm25,
  cleanWindow,
}: CommunityPlaybookViewProps) {
  const [participatingFamilies, setParticipatingFamilies] = useState(45);
  const [schoolPickupShiftedPct, setSchoolPickupShiftedPct] = useState(75);
  const [carpoolOrTransitPct, setCarpoolOrTransitPct] = useState(60);
  const [cleanCookingOrNoBurning, setCleanCookingOrNoBurning] = useState(true);

  const [audience, setAudience] = useState('School Parent Group');
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const peakPm25 = Math.max(...hourlyPm25, 100);
  const impact = calculateCommunityImpact({
    participatingFamilies,
    schoolPickupShiftedPct,
    carpoolOrTransitPct,
    cleanCookingOrNoBurning,
    peakPm25,
    cleanWindowPm25: cleanWindow.avgPm25,
  });

  const cleanWindowLabel = `${formatHourLabel(cleanWindow.startHour)}–${formatHourLabel(
    Math.min(23, cleanWindow.startHour + 3)
  )}`;

  const handleDraftNotice = async () => {
    setDraftLoading(true);
    setDraftError(null);
    setCopied(false);
    try {
      const res = await fetch('/api/assistant/community-notice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cityName: city.name,
          audience,
          familiesCount: participatingFamilies,
          impactSummary: impact,
          cleanWindowLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to draft neighborhood advisory.');
      }
      setDraftNotice(data.notice);
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'Unable to reach AI drafting service.');
    } finally {
      setDraftLoading(false);
    }
  };

  const handleCopyNotice = async () => {
    if (!draftNotice) return;
    try {
      await navigator.clipboard.writeText(draftNotice);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored safely
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-5 border-b border-slate-200">
          <h1 className="text-xl font-semibold text-slate-900">
            Community &amp; School Collective Impact
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            When schools, apartment complexes, and carpool groups coordinate around {city.name}&apos;s afternoon clean window ({cleanWindowLabel}), individual budget savings compound into neighborhood-wide emission cuts.
          </p>
        </div>

        {/* Collective Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 font-mono tabular-nums">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">Children Protected</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              {impact.childrenProtected}
            </div>
            <div className="text-xs font-sans text-slate-500 mt-0.5">
              Avg -{impact.avgChildBudgetSavedPct}% daily budget
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">Child PM2.5 Avoided</div>
            <div className="text-2xl font-semibold text-teal-800 mt-1">
              {impact.dailyChildDoseAvoidedMg} <span className="text-xs font-normal text-slate-500">mg/day</span>
            </div>
            <div className="text-xs font-sans text-slate-500 mt-0.5">
              Kept out of developing lungs
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">Weekly CO₂ Avoided</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              {impact.weeklyCo2AvoidedKg} <span className="text-xs font-normal text-slate-500">kg</span>
            </div>
            <div className="text-xs font-sans text-slate-500 mt-0.5">
              Transit + cleaner fuel shift
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-sans text-slate-500">School-Gate Peak Cut</div>
            <div className="text-2xl font-semibold text-teal-800 mt-1">
              -{impact.localPeakReductionEstimatePct}%
            </div>
            <div className="text-xs font-sans text-slate-500 mt-0.5">
              Est. local curb plume drop
            </div>
          </div>
        </div>

        {/* Interactive Controls + AI Notice Drafter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 pt-6 border-t border-slate-200 items-stretch">
          <div className="lg:col-span-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Model Your Neighborhood Pledge
            </h2>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="community-families" className="font-medium text-slate-700">
                  Participating Families
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {participatingFamilies} families
                </span>
              </div>
              <input
                id="community-families"
                type="range"
                min={10}
                max={250}
                step={5}
                value={participatingFamilies}
                onChange={(e) => setParticipatingFamilies(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="community-pickup" className="font-medium text-slate-700">
                  Families Shifting School Pickup to Clean Window ({cleanWindowLabel})
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {schoolPickupShiftedPct}%
                </span>
              </div>
              <input
                id="community-pickup"
                type="range"
                min={10}
                max={100}
                step={5}
                value={schoolPickupShiftedPct}
                onChange={(e) => setSchoolPickupShiftedPct(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="community-carpool" className="font-medium text-slate-700">
                  Solo Car Commutes Replaced by Carpool / Metro
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {carpoolOrTransitPct}%
                </span>
              </div>
              <input
                id="community-carpool"
                type="range"
                min={0}
                max={100}
                step={5}
                value={carpoolOrTransitPct}
                onChange={(e) => setCarpoolOrTransitPct(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <label className="flex items-start gap-3 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={cleanCookingOrNoBurning}
                onChange={(e) => setCleanCookingOrNoBurning(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="font-medium text-slate-900">Zero Evening Biomass &amp; Leaf Burning Pledge</strong> — Coordinate building staff and households to avoid open winter trash/leaf fires and shift evening cooking to electric or vented hoods.
              </span>
            </label>
          </div>

          {/* Shareable Advisory Generator */}
          <div className="lg:col-span-6 lg:border-l lg:border-slate-200 lg:pl-6 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Shareable Community Advisory
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Draft a ready-to-send bulletin with today&apos;s clean window and your group&apos;s calculated exposure savings.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <label htmlFor="notice-audience" className="sr-only">
                  Target audience
                </label>
                <select
                  id="notice-audience"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="flex-1 min-w-[180px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  <option value="School Parent Group">School Parent Group</option>
                  <option value="Apartment / RWA Bulletin">Apartment / RWA Bulletin</option>
                  <option value="Neighborhood Carpool Chat">Neighborhood Carpool Chat</option>
                </select>
                <button
                  type="button"
                  onClick={handleDraftNotice}
                  disabled={draftLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  {draftLoading ? 'Drafting...' : 'Draft with AI'}
                </button>
              </div>

              {draftError && (
                <div role="alert" className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {draftError}
                </div>
              )}

              {draftNotice ? (
                <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    {draftNotice}
                  </p>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={handleCopyNotice}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy Notice'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 p-4 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 leading-relaxed">
                  Local context ({city.name}): {city.localFuelContext} Click &ldquo;Draft with AI&rdquo; to generate a concise message tailored for your {audience.toLowerCase()}.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
