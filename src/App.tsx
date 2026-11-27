import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Home,
  Menu,
  MessageSquare,
  Plus,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import {
  applySwapToActivities,
  calculateMemberSummary,
  findCleanestWindow,
  generateRoutineSwaps,
  isWithinIndiaBounds,
  type CityProfile,
  type FamilyMember,
  type MemberBudgetSummary,
  type PlannedActivity,
  type RoutineSwapRecommendation,
} from './lib/exposureEngine';
import {
  CITY_PROFILES,
  INDOOR_HACKS_CATALOG,
  INITIAL_ACTIVITIES,
  INITIAL_FAMILY,
} from './lib/seedData';
import { ActivityModal } from './components/ActivityModal';
import { AddMemberModal } from './components/AddMemberModal';
import { CommunityPlaybookView } from './components/CommunityPlaybookView';
import { DailyBudgetView } from './components/DailyBudgetView';
import { IndoorHacksView } from './components/IndoorHacksView';
import { MemberAvatar } from './components/MemberAvatar';
import { SmogCoachView } from './components/SmogCoachView';

type ActiveTab = 'budget' | 'coach' | 'hacks' | 'community';

const STORAGE_KEY = 'aeroo_india_state_v2';
const LEGACY_STORAGE_KEYS = ['aeroo_state_v1', 'clearledger_state_v1'];

interface LiveAirSnapshot {
  hourlyPm25: number[];
  hourlyPm10: number[];
  currentPm25: number;
  currentPm10: number;
  fetchedAt: string;
}

interface PersistedState {
  cityId: string;
  customCities: CityProfile[];
  smogMode: 'severe' | 'live';
  members: FamilyMember[];
  activities: PlannedActivity[];
  selectedMemberId: string;
}

function loadInitialState(): PersistedState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      LEGACY_STORAGE_KEYS.map((k) => window.localStorage.getItem(k)).find(Boolean);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.members) &&
        parsed.members.length > 0 &&
        Array.isArray(parsed.activities)
      ) {
        const customCities = Array.isArray(parsed.customCities)
          ? parsed.customCities.filter((c) => isWithinIndiaBounds(c.lat, c.lon))
          : [];
        const allValidIds = new Set([...CITY_PROFILES, ...customCities].map((c) => c.id));
        const validCityId =
          parsed.cityId && allValidIds.has(parsed.cityId)
            ? parsed.cityId
            : CITY_PROFILES[0].id;

        return {
          cityId: validCityId,
          customCities,
          smogMode: parsed.smogMode === 'severe' ? 'severe' : 'live',
          members: parsed.members,
          activities: parsed.activities,
          selectedMemberId: parsed.selectedMemberId || parsed.members[0].id,
        };
      }
    }
  } catch {
    // Fallback to clean India seed state
  }

  return {
    cityId: CITY_PROFILES[0].id,
    customCities: [],
    smogMode: 'live',
    members: INITIAL_FAMILY,
    activities: INITIAL_ACTIVITIES,
    selectedMemberId: INITIAL_FAMILY[0].id,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('budget');
  const [customCities, setCustomCities] = useState<CityProfile[]>(initial.customCities);
  const [cityId, setCityId] = useState<string>(initial.cityId);
  const [smogMode, setSmogMode] = useState<'severe' | 'live'>(initial.smogMode);
  const [members, setMembers] = useState<FamilyMember[]>(initial.members);
  const [activities, setActivities] = useState<PlannedActivity[]>(initial.activities);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(initial.selectedMemberId);

  const [previousActivities, setPreviousActivities] = useState<PlannedActivity[] | null>(null);
  const [lastAppliedNotice, setLastAppliedNotice] = useState<string | null>(null);

  const [liveByCity, setLiveByCity] = useState<Record<string, LiveAirSnapshot>>({});
  const [liveFeedStatus, setLiveFeedStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [liveFeedError, setLiveFeedError] = useState<string | null>(null);

  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<PlannedActivity | null>(null);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [aiBrief, setAiBrief] = useState<{
    headline: string;
    routineSwaps: { memberName: string; action: string; budgetImpact: string; whyItWorks: string }[];
    indoorHacks: { title: string; estimatedCost: string; directImpact: string; howToDoIt: string }[];
    sustainableAlternatives: { title: string; emissionsImpact: string; personalBenefit: string }[];
  } | null>(null);

  const allCities = useMemo(
    () => [...CITY_PROFILES, ...customCities],
    [customCities]
  );

  const activeCity =
    allCities.find((c) => c.id === cityId) ?? CITY_PROFILES[0];

  const selectedMember =
    members.find((m) => m.id === selectedMemberId) ?? members[0];

  // Persist household ledger changes to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        cityId: activeCity.id,
        customCities,
        smogMode,
        members,
        activities,
        selectedMemberId: selectedMember.id,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [activeCity.id, customCities, smogMode, members, activities, selectedMember.id]);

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

  const hourlyPm25 = liveSnapshot
    ? liveSnapshot.hourlyPm25
    : activeCity.severeEpisodeCurve;

  const hourlyPm10 = liveSnapshot
    ? liveSnapshot.hourlyPm10
    : activeCity.severePm10Curve;

  const currentIstHour = useMemo(() => {
    const nowUtcMs = Date.now();
    const istDate = new Date(nowUtcMs + 5.5 * 60 * 60 * 1000);
    return istDate.getUTCHours();
  }, []);

  const currentPm25 = liveSnapshot
    ? liveSnapshot.currentPm25
    : hourlyPm25[currentIstHour] ?? hourlyPm25[18] ?? 0;

  const currentPm10 = liveSnapshot
    ? liveSnapshot.currentPm10
    : hourlyPm10[currentIstHour] ?? hourlyPm10[18] ?? 0;

  const cleanWindow = useMemo(
    () => findCleanestWindow(hourlyPm25, 1, 11, 16),
    [hourlyPm25]
  );

  const summariesByMember = useMemo(() => {
    const map: Record<string, MemberBudgetSummary> = {};
    for (const member of members) {
      map[member.id] = calculateMemberSummary(member, activities, hourlyPm25, hourlyPm10);
    }
    return map;
  }, [members, activities, hourlyPm25, hourlyPm10]);

  const selectedSummary = summariesByMember[selectedMember.id];

  const selectedMemberActivities = useMemo(
    () => activities.filter((a) => a.memberId === selectedMember.id),
    [activities, selectedMember.id]
  );

  const selectedSwaps = useMemo(
    () => generateRoutineSwaps(selectedMember, activities, hourlyPm25),
    [selectedMember, activities, hourlyPm25]
  );

  const handleAddIndianCity = (found: {
    id: string;
    name: string;
    region: string;
    lat: number;
    lon: number;
  }) => {
    if (!isWithinIndiaBounds(found.lat, found.lon)) return;

    const existing = allCities.find(
      (c) =>
        c.id === found.id ||
        (c.name.toLowerCase() === found.name.toLowerCase() &&
          c.region.toLowerCase() === found.region.toLowerCase())
    );

    if (existing) {
      setCityId(existing.id);
      setSmogMode('live');
      setLastAppliedNotice(null);
      return;
    }

    const refCurve = CITY_PROFILES[0].severeEpisodeCurve.map((v) => Math.round(v * 0.72));
    const newCity: CityProfile = {
      id: found.id,
      name: found.name,
      region: found.region,
      lat: found.lat,
      lon: found.lon,
      severeEpisodeCurve: refCurve,
      severePm10Curve: refCurve.map((v) => Math.round(v * 1.6)),
      inversionNote:
        'Cool winter evenings and mornings trap road dust (PM10) and combustion smoke (PM2.5) close to the surface; afternoon sunlight opens the cleanest window.',
      localFuelContext: `Urban commuter traffic, local construction dust (PM10), and evening heating in ${found.name}, ${found.region}.`,
    };

    setCustomCities((prev) => [...prev, newCity]);
    setCityId(newCity.id);
    setSmogMode('live');
    setLastAppliedNotice(null);
  };

  const handleApplySwap = (swap: RoutineSwapRecommendation) => {
    setPreviousActivities(activities);
    setActivities((prev) => applySwapToActivities(prev, swap));
    setLastAppliedNotice(
      `Applied: ${swap.title} — saved ${swap.savedBudgetPct}% (${swap.savedDoseUg} µg) of ${selectedMember.name}'s daily budget.`
    );
  };

  const handleUndoSwap = () => {
    if (!previousActivities) return;
    setActivities(previousActivities);
    setPreviousActivities(null);
    setLastAppliedNotice('Restored previous schedule.');
  };

  const handleSaveActivity = (activity: PlannedActivity) => {
    setLastAppliedNotice(null);
    setActivities((prev) => {
      const exists = prev.some((a) => a.id === activity.id);
      if (exists) {
        return prev.map((a) => (a.id === activity.id ? activity : a));
      }
      return [...prev, activity];
    });
  };

  const handleDeleteActivity = (activityId: string) => {
    setLastAppliedNotice(null);
    setActivities((prev) => prev.filter((a) => a.id !== activityId));
  };

  const handleAddMember = (member: FamilyMember) => {
    setMembers((prev) => [...prev, member]);
    setSelectedMemberId(member.id);
    setActiveTab('budget');
  };

  const handleApplyHacksToSchedule = (activeHackIds: string[]) => {
    const selectedHacks = INDOOR_HACKS_CATALOG.filter((h) => activeHackIds.includes(h.id));
    setPreviousActivities(activities);
    setActivities((prev) =>
      prev.map((act) => {
        let updated = { ...act };
        for (const hack of selectedHacks) {
          if (hack.targetModes.includes(updated.mode)) {
            updated = {
              ...updated,
              mode: hack.replacementMode,
              co2Kg: Math.max(0, Math.round((updated.co2Kg + hack.co2DeltaPerActivityKg) * 100) / 100),
            };
          }
        }
        return updated;
      })
    );
  };

  const handleResetDemo = () => {
    setCityId(CITY_PROFILES[0].id);
    setCustomCities([]);
    setSmogMode('live');
    setMembers(INITIAL_FAMILY);
    setActivities(INITIAL_ACTIVITIES);
    setSelectedMemberId(INITIAL_FAMILY[0].id);
    setPreviousActivities(null);
    setLastAppliedNotice(null);
    setAiBrief(null);
  };

  const navItems: { id: ActiveTab; label: string; icon: typeof Activity }[] = [
    { id: 'budget', label: 'Daily Budget', icon: Activity },
    { id: 'coach', label: 'AI Smog Coach', icon: MessageSquare },
    { id: 'hacks', label: 'Indoor Hacks', icon: Home },
    { id: 'community', label: 'Community Impact', icon: Users },
  ];

  const activeNavLabel =
    navItems.find((n) => n.id === activeTab)?.label ?? 'Daily Budget';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
          Aeroo
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Workspace sections" className="p-3 space-y-1 border-b border-slate-200">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Household Members Roster */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="flex items-center justify-between px-2 mb-2">
          <h2 className="text-xs font-semibold text-slate-500">
            Household Budgets
          </h2>
          <button
            type="button"
            onClick={() => setIsAddMemberOpen(true)}
            aria-label="Add family member"
            className="text-xs font-medium text-teal-800 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        <ul className="space-y-1">
          {members.map((member) => {
            const sum = summariesByMember[member.id];
            const isSelected = member.id === selectedMember.id;
            const pctColor =
              sum?.status === 'over-budget'
                ? 'text-red-700'
                : sum?.status === 'near-limit'
                  ? 'text-amber-700'
                  : 'text-emerald-700';

            return (
              <li key={member.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMemberId(member.id);
                    setLastAppliedNotice(null);
                    setActiveTab('budget');
                    setMobileMenuOpen(false);
                  }}
                  aria-current={isSelected && activeTab === 'budget' ? 'true' : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                    isSelected
                      ? 'bg-teal-50/70 border border-teal-200'
                      : 'border border-transparent hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar name={member.name} avatarUrl={member.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {member.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {sum?.statusLabel ?? 'Within budget'}
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${pctColor}`}>
                    {Math.round(sum?.usedPct ?? 0)}%
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Quiet Footer Action */}
      <div className="p-3 border-t border-slate-200 shrink-0">
        <button
          type="button"
          onClick={handleResetDemo}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Sample Household
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-bold font-display text-slate-900 whitespace-nowrap">
                Aeroo
              </span>
              <span className="hidden sm:inline lg:hidden text-slate-300" aria-hidden="true">/</span>
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">{activeNavLabel}</span>
              {activeTab === 'budget' && (
                <>
                  <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
                  <span className="hidden sm:inline font-medium text-slate-900 truncate">
                    {selectedMember.name}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {activeTab === 'budget' ? (
              <button
                type="button"
                onClick={() => {
                  setEditingActivity(null);
                  setIsActivityModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Activity
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('budget')}
                className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Back to Daily Budget
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1220px] w-full mx-auto">
          {activeTab === 'budget' && (
            <DailyBudgetView
              member={selectedMember}
              summary={selectedSummary}
              activities={selectedMemberActivities}
              swaps={selectedSwaps}
              hourlyPm25={hourlyPm25}
              hourlyPm10={hourlyPm10}
              currentPm25={currentPm25}
              currentPm10={currentPm10}
              liveFetchedAt={liveSnapshot?.fetchedAt ?? null}
              cleanWindow={cleanWindow}
              city={activeCity}
              cities={allCities}
              onSelectCity={(id) => {
                setCityId(id);
                setLastAppliedNotice(null);
              }}
              onAddIndianCity={handleAddIndianCity}
              smogMode={smogMode}
              onChangeSmogMode={(m) => {
                setSmogMode(m);
                setLastAppliedNotice(null);
              }}
              liveFeedStatus={liveFeedStatus}
              liveFeedError={liveFeedError}
              onRefreshLive={() => fetchLiveAirQuality(activeCity, true)}
              onApplySwap={handleApplySwap}
              canUndoSwap={previousActivities !== null}
              onUndoSwap={handleUndoSwap}
              lastAppliedNotice={lastAppliedNotice}
              onOpenAddActivity={() => {
                setEditingActivity(null);
                setIsActivityModalOpen(true);
              }}
              onEditActivity={(act) => {
                setEditingActivity(act);
                setIsActivityModalOpen(true);
              }}
              onDeleteActivity={handleDeleteActivity}
              onOpenCoach={() => setActiveTab('coach')}
            />
          )}

          {activeTab === 'coach' && (
            <SmogCoachView
              city={activeCity}
              smogMode={smogMode}
              hourlyPm25={hourlyPm25}
              hourlyPm10={hourlyPm10}
              currentPm25={currentPm25}
              currentPm10={currentPm10}
              cleanWindow={cleanWindow}
              members={members}
              selectedMember={selectedMember}
              summariesByMember={summariesByMember}
              activities={activities}
              brief={aiBrief}
              onBriefGenerated={setAiBrief}
            />
          )}

          {activeTab === 'hacks' && (
            <IndoorHacksView
              hacks={INDOOR_HACKS_CATALOG}
              members={members}
              activities={activities}
              hourlyPm25={hourlyPm25}
              onApplyHacksToSchedule={handleApplyHacksToSchedule}
            />
          )}

          {activeTab === 'community' && (
            <CommunityPlaybookView
              city={activeCity}
              hourlyPm25={hourlyPm25}
              cleanWindow={cleanWindow}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <ActivityModal
        isOpen={isActivityModalOpen}
        onClose={() => {
          setIsActivityModalOpen(false);
          setEditingActivity(null);
        }}
        onSave={handleSaveActivity}
        member={selectedMember}
        hourlyPm25={hourlyPm25}
        editingActivity={editingActivity}
      />

      <AddMemberModal
        isOpen={isAddMemberOpen}
        onClose={() => setIsAddMemberOpen(false)}
        onAdd={handleAddMember}
      />
    </div>
  );
}
