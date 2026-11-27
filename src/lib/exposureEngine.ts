export type ProfileGroup = 'child' | 'sensitive' | 'adult' | 'senior';

export type ActivityCategory =
  | 'commute'
  | 'school'
  | 'kitchen'
  | 'market'
  | 'indoor-home'
  | 'outdoor-play'
  | 'office';

export type EnvironmentMode =
  | 'open-commute'
  | 'enclosed-transit'
  | 'outdoor-pickup'
  | 'outdoor-active'
  | 'indoor-classroom'
  | 'indoor-unfiltered'
  | 'indoor-sealed'
  | 'indoor-filtered'
  | 'kitchen-gas-open'
  | 'kitchen-exhaust'
  | 'kitchen-electric';

export type MaskType = 'none' | 'surgical' | 'n95';

export interface FamilyMember {
  id: string;
  name: string;
  age: number;
  roleLabel: string;
  group: ProfileGroup;
  dailyBudgetUg: number;
  avatarUrl?: string;
  notes: string;
}

export interface PlannedActivity {
  id: string;
  memberId: string;
  title: string;
  category: ActivityCategory;
  startHour: number; // 0 to 23.5 in 0.5 increments
  durationHours: number; // 0.25 to 12
  mode: EnvironmentMode;
  mask: MaskType;
  co2Kg: number; // estimated direct trip/cooking emissions in kg CO2e
}

export interface ActivityExposureResult {
  activityId: string;
  ambientPm25: number;
  ambientPm10: number;
  effectivePm25: number;
  ventilationRateM3h: number;
  doseUg: number;
  budgetPct: number;
  cumulativePctAfter: number;
}

export type BudgetStatus = 'safe' | 'near-limit' | 'over-budget';

export interface MemberBudgetSummary {
  memberId: string;
  totalDoseUg: number;
  dailyBudgetUg: number;
  usedPct: number;
  remainingUg: number;
  status: BudgetStatus;
  statusLabel: string;
  totalCo2Kg: number;
  highestImpactActivity: ActivityExposureResult | null;
  breakdown: ActivityExposureResult[];
}

export interface RoutineSwapRecommendation {
  id: string;
  activityId: string;
  memberId: string;
  title: string;
  headline: string;
  explanation: string;
  swapType: 'time-shift' | 'mode-switch' | 'mask-add' | 'filtration' | 'clean-cooking';
  patch: Partial<Pick<PlannedActivity, 'startHour' | 'mode' | 'mask' | 'co2Kg'>>;
  savedDoseUg: number;
  savedBudgetPct: number;
  co2SavedKg: number;
}

export interface CityProfile {
  id: string;
  name: string;
  region: string; // Indian state or UT
  lat: number;
  lon: number;
  severeEpisodeCurve: number[]; // 24 hourly PM2.5 values in ug/m3
  severePm10Curve: number[]; // 24 hourly PM10 values in ug/m3
  inversionNote: string;
  localFuelContext: string;
}

export function isWithinIndiaBounds(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= 6.0 && lat <= 37.5 && lon >= 68.0 && lon <= 97.5;
}

export interface IndoorHackDefinition {
  id: string;
  title: string;
  category: 'indoor-air' | 'kitchen' | 'mobility' | 'building-seal';
  costEstimate: string;
  reductionSummary: string;
  scienceExplanation: string;
  targetModes: EnvironmentMode[];
  replacementMode: EnvironmentMode;
  co2DeltaPerActivityKg: number;
}

export interface HouseholdSimulationResult {
  baselineAvgPct: number;
  projectedAvgPct: number;
  savedAvgPct: number;
  totalDoseSavedUg: number;
  totalCo2SavedKg: number;
  memberComparisons: {
    memberId: string;
    name: string;
    baselinePct: number;
    projectedPct: number;
    savedPct: number;
  }[];
}

export interface CommunityScenarioInput {
  participatingFamilies: number;
  schoolPickupShiftedPct: number; // % shifting pickup from peak to clean window
  carpoolOrTransitPct: number; // % replacing solo winter car trips
  cleanCookingOrNoBurning: boolean;
  peakPm25: number;
  cleanWindowPm25: number;
}

export interface CommunityImpactResult {
  childrenProtected: number;
  dailyChildDoseAvoidedMg: number; // total milligrams of PM2.5 kept out of children's lungs daily
  avgChildBudgetSavedPct: number;
  weeklyCo2AvoidedKg: number;
  localPeakReductionEstimatePct: number;
}

export const MODE_SPECS: Record<
  EnvironmentMode,
  {
    label: string;
    shortLabel: string;
    outdoorFactor: number;
    indoorSourcePm25: number;
    exertionMultiplier: number;
    defaultCo2Kg: number;
  }
> = {
  'open-commute': {
    label: 'Open road / walk / two-wheeler',
    shortLabel: 'Open road',
    outdoorFactor: 1.25,
    indoorSourcePm25: 0,
    exertionMultiplier: 1.45,
    defaultCo2Kg: 0.9,
  },
  'enclosed-transit': {
    label: 'Metro / car (recirculated AC)',
    shortLabel: 'Metro / AC cab',
    outdoorFactor: 0.38,
    indoorSourcePm25: 0,
    exertionMultiplier: 1.0,
    defaultCo2Kg: 0.35,
  },
  'outdoor-pickup': {
    label: 'Outdoor curb / school gate / market',
    shortLabel: 'Outdoor curb',
    outdoorFactor: 1.12,
    indoorSourcePm25: 0,
    exertionMultiplier: 1.35,
    defaultCo2Kg: 0.4,
  },
  'outdoor-active': {
    label: 'Outdoor sports / brisk walk',
    shortLabel: 'Outdoor active',
    outdoorFactor: 1.05,
    indoorSourcePm25: 0,
    exertionMultiplier: 1.95,
    defaultCo2Kg: 0,
  },
  'indoor-classroom': {
    label: 'Classroom / office (closed windows)',
    shortLabel: 'Indoor room',
    outdoorFactor: 0.28,
    indoorSourcePm25: 0,
    exertionMultiplier: 0.9,
    defaultCo2Kg: 0,
  },
  'indoor-unfiltered': {
    label: 'Home indoor (no air filtration)',
    shortLabel: 'Home unfiltered',
    outdoorFactor: 0.38,
    indoorSourcePm25: 0,
    exertionMultiplier: 0.85,
    defaultCo2Kg: 0,
  },
  'indoor-sealed': {
    label: 'Home sealed drafts + wet-mopped',
    shortLabel: 'Draft-sealed',
    outdoorFactor: 0.23,
    indoorSourcePm25: 0,
    exertionMultiplier: 0.85,
    defaultCo2Kg: 0,
  },
  'indoor-filtered': {
    label: 'Home with HEPA / DIY CR Box',
    shortLabel: 'HEPA / CR Box',
    outdoorFactor: 0.1,
    indoorSourcePm25: 0,
    exertionMultiplier: 0.85,
    defaultCo2Kg: 0.05,
  },
  'kitchen-gas-open': {
    label: 'Gas / oil frying (no exhaust hood)',
    shortLabel: 'Gas, no hood',
    outdoorFactor: 0.35,
    indoorSourcePm25: 135,
    exertionMultiplier: 1.15,
    defaultCo2Kg: 0.65,
  },
  'kitchen-exhaust': {
    label: 'Gas stove with exhaust hood on',
    shortLabel: 'With exhaust hood',
    outdoorFactor: 0.3,
    indoorSourcePm25: 34,
    exertionMultiplier: 1.1,
    defaultCo2Kg: 0.45,
  },
  'kitchen-electric': {
    label: 'Induction / pressure / steaming',
    shortLabel: 'Induction / steam',
    outdoorFactor: 0.26,
    indoorSourcePm25: 8,
    exertionMultiplier: 1.05,
    defaultCo2Kg: 0.18,
  },
};

export const MASK_FACTORS: Record<MaskType, { label: string; factor: number }> = {
  none: { label: 'No mask', factor: 1.0 },
  surgical: { label: 'Surgical mask (45% cut)', factor: 0.55 },
  n95: { label: 'N95 / KN95 respirator (82% cut)', factor: 0.18 },
};

const BASE_VENTILATION_M3H: Record<ProfileGroup, number> = {
  child: 0.38,
  sensitive: 0.42,
  adult: 0.5,
  senior: 0.44,
};

export function getDailyBudgetForGroup(group: ProfileGroup): number {
  switch (group) {
    case 'child':
      return 220; // Pediatric protective winter-episode daily cap (ug inhaled PM2.5)
    case 'sensitive':
      return 190; // Asthma / respiratory sensitive protective daily cap
    case 'senior':
      return 235; // Older adult cardiovascular protective daily cap
    case 'adult':
    default:
      return 310; // Healthy adult winter-episode daily protective cap
  }
}

export function formatHourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const wholeHours = Math.floor(normalized);
  const mins = Math.round((normalized - wholeHours) * 60);
  const suffix = wholeHours >= 12 ? 'PM' : 'AM';
  const display12 = wholeHours % 12 === 0 ? 12 : wholeHours % 12;
  const minStr = mins === 0 ? '00' : String(mins).padStart(2, '0');
  return `${display12}:${minStr} ${suffix}`;
}

export function getAmbientPm25(
  hourlyPm25: number[],
  startHour: number,
  durationHours: number
): number {
  if (!hourlyPm25.length) return 0;
  const steps = Math.max(1, Math.round(durationHours * 4));
  const stepSize = durationHours / steps;
  let sum = 0;

  for (let i = 0; i < steps; i++) {
    const t = (((startHour + (i + 0.5) * stepSize) % 24) + 24) % 24;
    const lowerIdx = Math.floor(t) % 24;
    const upperIdx = (lowerIdx + 1) % 24;
    const frac = t - Math.floor(t);
    const lowerVal = hourlyPm25[lowerIdx] ?? hourlyPm25[0];
    const upperVal = hourlyPm25[upperIdx] ?? lowerVal;
    sum += lowerVal * (1 - frac) + upperVal * frac;
  }

  return Math.round((sum / steps) * 10) / 10;
}

export function calculateActivityExposure(
  activity: PlannedActivity,
  member: FamilyMember,
  hourlyPm25: number[],
  hourlyPm10?: number[]
): ActivityExposureResult {
  const ambientPm25 = getAmbientPm25(hourlyPm25, activity.startHour, activity.durationHours);
  const ambientPm10 =
    hourlyPm10 && hourlyPm10.length > 0
      ? getAmbientPm25(hourlyPm10, activity.startHour, activity.durationHours)
      : Math.round(ambientPm25 * 1.45 * 10) / 10;
  const modeSpec = MODE_SPECS[activity.mode];
  const maskFactor = MASK_FACTORS[activity.mask].factor;

  const rawMicroPm25 = ambientPm25 * modeSpec.outdoorFactor + modeSpec.indoorSourcePm25;
  const effectivePm25 = Math.round(rawMicroPm25 * maskFactor * 10) / 10;

  const baseVent = BASE_VENTILATION_M3H[member.group];
  const ventilationRateM3h = Math.round(baseVent * modeSpec.exertionMultiplier * 100) / 100;

  const doseUg = Math.round(effectivePm25 * ventilationRateM3h * activity.durationHours * 10) / 10;
  const budgetPct =
    member.dailyBudgetUg > 0
      ? Math.round((doseUg / member.dailyBudgetUg) * 1000) / 10
      : 0;

  return {
    activityId: activity.id,
    ambientPm25,
    ambientPm10,
    effectivePm25,
    ventilationRateM3h,
    doseUg,
    budgetPct,
    cumulativePctAfter: budgetPct,
  };
}

export function calculateMemberSummary(
  member: FamilyMember,
  allActivities: PlannedActivity[],
  hourlyPm25: number[],
  hourlyPm10?: number[]
): MemberBudgetSummary {
  const memberActivities = allActivities
    .filter((a) => a.memberId === member.id)
    .sort((a, b) => a.startHour - b.startHour);

  return calculateMemberSummaryFromActivities(member, memberActivities, hourlyPm25, hourlyPm10);
}

function calculateMemberSummaryFromActivities(
  member: FamilyMember,
  memberActivities: PlannedActivity[],
  hourlyPm25: number[],
  hourlyPm10?: number[]
): MemberBudgetSummary {
  let cumulativePct = 0;
  let totalDoseUg = 0;
  let totalCo2Kg = 0;

  const breakdown = memberActivities.map((activity) => {
    const res = calculateActivityExposure(activity, member, hourlyPm25, hourlyPm10);
    totalDoseUg += res.doseUg;
    totalCo2Kg += activity.co2Kg;
    cumulativePct += res.budgetPct;
    return {
      ...res,
      cumulativePctAfter: Math.round(cumulativePct * 10) / 10,
    };
  });

  const roundedDose = Math.round(totalDoseUg * 10) / 10;
  const usedPct =
    member.dailyBudgetUg > 0
      ? Math.round((roundedDose / member.dailyBudgetUg) * 1000) / 10
      : 0;
  const remainingUg = Math.round((member.dailyBudgetUg - roundedDose) * 10) / 10;

  let status: BudgetStatus = 'safe';
  let statusLabel = 'Within budget';
  if (usedPct >= 100) {
    status = 'over-budget';
    statusLabel = 'Over budget';
  } else if (usedPct >= 75) {
    status = 'near-limit';
    statusLabel = 'Near limit';
  }

  let highestImpactActivity: ActivityExposureResult | null = null;
  for (const item of breakdown) {
    if (!highestImpactActivity || item.doseUg > highestImpactActivity.doseUg) {
      highestImpactActivity = item;
    }
  }

  return {
    memberId: member.id,
    totalDoseUg: roundedDose,
    dailyBudgetUg: member.dailyBudgetUg,
    usedPct,
    remainingUg,
    status,
    statusLabel,
    totalCo2Kg: Math.round(totalCo2Kg * 100) / 100,
    highestImpactActivity,
    breakdown,
  };
}

export function findCleanestWindow(
  hourlyPm25: number[],
  durationHours: number,
  minHour = 11,
  maxHour = 17
): { startHour: number; avgPm25: number } {
  let bestHour = minHour;
  let lowest = Infinity;

  for (let h = minHour; h <= maxHour; h += 1) {
    const avg = getAmbientPm25(hourlyPm25, h, durationHours);
    if (avg < lowest) {
      lowest = avg;
      bestHour = h;
    }
  }

  return { startHour: bestHour, avgPm25: lowest };
}

export function generateRoutineSwaps(
  member: FamilyMember,
  allActivities: PlannedActivity[],
  hourlyPm25: number[]
): RoutineSwapRecommendation[] {
  const memberActivities = allActivities
    .filter((a) => a.memberId === member.id)
    .sort((a, b) => a.startHour - b.startHour);

  const swaps: RoutineSwapRecommendation[] = [];

  for (const activity of memberActivities) {
    const current = calculateActivityExposure(activity, member, hourlyPm25);

    // 1. Time-shift opportunity for outdoor pickup, market, or outdoor play during inversion peaks
    if (
      activity.mode === 'outdoor-pickup' ||
      activity.mode === 'outdoor-active' ||
      activity.category === 'market'
    ) {
      const candidateHour = activity.startHour >= 17 || activity.startHour <= 9 ? 16 : 14;
      if (Math.abs(candidateHour - activity.startHour) >= 1) {
        const shifted = calculateActivityExposure(
          { ...activity, startHour: candidateHour },
          member,
          hourlyPm25
        );
        const savedDose = Math.round((current.doseUg - shifted.doseUg) * 10) / 10;
        const savedPct = Math.round((current.budgetPct - shifted.budgetPct) * 10) / 10;

        if (savedPct >= 5) {
          swaps.push({
            id: `swap-time-${activity.id}`,
            activityId: activity.id,
            memberId: member.id,
            title: `Move ${activity.title} to ${formatHourLabel(candidateHour)}`,
            headline: `Moving ${activity.title} from ${formatHourLabel(activity.startHour)} to ${formatHourLabel(candidateHour)} saves ${savedPct}% of ${member.name}'s budget`,
            explanation: `Winter thermal inversion traps emissions after 5:00 PM (${Math.round(current.ambientPm25)} µg/m³ vs ${Math.round(shifted.ambientPm25)} µg/m³ during the afternoon mixing window).`,
            swapType: 'time-shift',
            patch: { startHour: candidateHour },
            savedDoseUg: savedDose,
            savedBudgetPct: savedPct,
            co2SavedKg: 0,
          });
        }
      }
    }

    // 2. Kitchen clean-cooking swap
    if (activity.mode === 'kitchen-gas-open') {
      const alt = calculateActivityExposure(
        { ...activity, mode: 'kitchen-electric', co2Kg: 0.18 },
        member,
        hourlyPm25
      );
      const savedDose = Math.round((current.doseUg - alt.doseUg) * 10) / 10;
      const savedPct = Math.round((current.budgetPct - alt.budgetPct) * 10) / 10;
      if (savedPct >= 5) {
        swaps.push({
          id: `swap-kitchen-${activity.id}`,
          activityId: activity.id,
          memberId: member.id,
          title: `Switch ${activity.title} to induction / exhaust`,
          headline: `Switching ${activity.title} off unvented gas frying saves ${savedPct}% (${savedDose} µg)`,
          explanation: `Unvented oil frying on gas spikes indoor PM2.5 by +135 µg/m³. Switching to induction/steaming or a vented exhaust hood cuts indoor particles and saves ${(Math.max(0, activity.co2Kg - 0.18)).toFixed(2)} kg CO₂.`,
          swapType: 'clean-cooking',
          patch: { mode: 'kitchen-electric', co2Kg: 0.18 },
          savedDoseUg: savedDose,
          savedBudgetPct: savedPct,
          co2SavedKg: Math.round(Math.max(0, activity.co2Kg - 0.18) * 100) / 100,
        });
      }
    }

    // 3. Open commute -> Metro / Enclosed Transit
    if (activity.mode === 'open-commute') {
      const alt = calculateActivityExposure(
        { ...activity, mode: 'enclosed-transit', co2Kg: 0.35 },
        member,
        hourlyPm25
      );
      const savedDose = Math.round((current.doseUg - alt.doseUg) * 10) / 10;
      const savedPct = Math.round((current.budgetPct - alt.budgetPct) * 10) / 10;
      if (savedPct >= 5) {
        swaps.push({
          id: `swap-transit-${activity.id}`,
          activityId: activity.id,
          memberId: member.id,
          title: `Take metro / enclosed transit for ${activity.title}`,
          headline: `Switching ${activity.title} from open traffic to metro/recirculated cabin saves ${savedPct}%`,
          explanation: `Roadside exhaust concentrations run 25% above city averages while open travel increases breathing rate. Enclosed metro transit cuts inhaled dose by ${savedDose} µg and reduces tailpipe CO₂.`,
          swapType: 'mode-switch',
          patch: { mode: 'enclosed-transit', co2Kg: 0.35 },
          savedDoseUg: savedDose,
          savedBudgetPct: savedPct,
          co2SavedKg: Math.round(Math.max(0, activity.co2Kg - 0.35) * 100) / 100,
        });
      }
    }

    // 4. Unfiltered home evening -> DIY Corsi-Rosenthal Box / HEPA
    if (activity.mode === 'indoor-unfiltered') {
      const alt = calculateActivityExposure(
        { ...activity, mode: 'indoor-filtered' },
        member,
        hourlyPm25
      );
      const savedDose = Math.round((current.doseUg - alt.doseUg) * 10) / 10;
      const savedPct = Math.round((current.budgetPct - alt.budgetPct) * 10) / 10;
      if (savedPct >= 5) {
        swaps.push({
          id: `swap-filter-${activity.id}`,
          activityId: activity.id,
          memberId: member.id,
          title: `Run HEPA / DIY Corsi-Rosenthal box during ${activity.title}`,
          headline: `Filtering indoor air during ${activity.title} saves ${savedPct}% (${savedDose} µg)`,
          explanation: `Outdoor winter smog infiltrates closed rooms at ~38% of outdoor PM2.5. Running a HEPA unit or a ₹2,800 DIY fan + MERV-13 filter cuts indoor infiltration to ~10%.`,
          swapType: 'filtration',
          patch: { mode: 'indoor-filtered' },
          savedDoseUg: savedDose,
          savedBudgetPct: savedPct,
          co2SavedKg: 0,
        });
      }
    }

    // 5. High-exposure outdoor activity without N95 mask
    if (
      activity.mask === 'none' &&
      (activity.mode === 'outdoor-pickup' ||
        activity.mode === 'open-commute' ||
        activity.mode === 'outdoor-active') &&
      current.budgetPct >= 14
    ) {
      const alt = calculateActivityExposure(
        { ...activity, mask: 'n95' },
        member,
        hourlyPm25
      );
      const savedDose = Math.round((current.doseUg - alt.doseUg) * 10) / 10;
      const savedPct = Math.round((current.budgetPct - alt.budgetPct) * 10) / 10;
      if (savedPct >= 8) {
        swaps.push({
          id: `swap-mask-${activity.id}`,
          activityId: activity.id,
          memberId: member.id,
          title: `Wear fitted N95/KN95 for ${activity.title}`,
          headline: `Adding a fitted N95 mask during ${activity.title} saves ${savedPct}% (${savedDose} µg)`,
          explanation: `A well-sealed N95/KN95 respirator blocks ~82% of real-world PM2.5 fine particulates when schedules cannot be moved out of peak smog hours.`,
          swapType: 'mask-add',
          patch: { mask: 'n95' },
          savedDoseUg: savedDose,
          savedBudgetPct: savedPct,
          co2SavedKg: 0,
        });
      }
    }
  }

  const priorityWeight: Record<RoutineSwapRecommendation['swapType'], number> = {
    'time-shift': 2,
    'clean-cooking': 2,
    'mode-switch': 2,
    filtration: 1,
    'mask-add': 0,
  };

  return swaps
    .sort((a, b) => {
      const pDiff = priorityWeight[b.swapType] - priorityWeight[a.swapType];
      if (pDiff !== 0) return pDiff;
      return b.savedBudgetPct - a.savedBudgetPct;
    })
    .slice(0, 5);
}

export function applySwapToActivities(
  activities: PlannedActivity[],
  swap: RoutineSwapRecommendation
): PlannedActivity[] {
  return activities.map((activity) =>
    activity.id === swap.activityId
      ? {
          ...activity,
          ...swap.patch,
        }
      : activity
  );
}

export function simulateIndoorHacksImpact(
  members: FamilyMember[],
  activities: PlannedActivity[],
  hourlyPm25: number[],
  hacks: IndoorHackDefinition[],
  activeHackIds: string[]
): HouseholdSimulationResult {
  const selectedHacks = hacks.filter((h) => activeHackIds.includes(h.id));

  const projectedActivities = activities.map((act) => {
    let next = { ...act };
    for (const hack of selectedHacks) {
      if (hack.targetModes.includes(next.mode)) {
        next = {
          ...next,
          mode: hack.replacementMode,
          co2Kg: Math.max(0, Math.round((next.co2Kg + hack.co2DeltaPerActivityKg) * 100) / 100),
        };
      }
    }
    return next;
  });

  const projectedByActivity = new Map<PlannedActivity, PlannedActivity>();
  activities.forEach((activity, index) => {
    projectedByActivity.set(activity, projectedActivities[index]);
  });
  const activitiesByMember = new Map<string, PlannedActivity[]>();
  for (const activity of activities) {
    const memberActivities = activitiesByMember.get(activity.memberId);
    if (memberActivities) {
      memberActivities.push(activity);
    } else {
      activitiesByMember.set(activity.memberId, [activity]);
    }
  }

  let baselineSum = 0;
  let projectedSum = 0;
  let totalDoseSavedUg = 0;
  let totalCo2SavedKg = 0;

  const memberComparisons = members.map((member) => {
    const memberActivities = (activitiesByMember.get(member.id) ?? [])
      .slice()
      .sort((a, b) => a.startHour - b.startHour);
    const projectedMemberActivities = memberActivities.map(
      (activity) => projectedByActivity.get(activity) ?? activity
    );
    const base = calculateMemberSummaryFromActivities(member, memberActivities, hourlyPm25);
    const proj = calculateMemberSummaryFromActivities(
      member,
      projectedMemberActivities,
      hourlyPm25
    );
    baselineSum += base.usedPct;
    projectedSum += proj.usedPct;
    totalDoseSavedUg += Math.max(0, base.totalDoseUg - proj.totalDoseUg);
    totalCo2SavedKg += Math.max(0, base.totalCo2Kg - proj.totalCo2Kg);

    return {
      memberId: member.id,
      name: member.name,
      baselinePct: base.usedPct,
      projectedPct: proj.usedPct,
      savedPct: Math.round(Math.max(0, base.usedPct - proj.usedPct) * 10) / 10,
    };
  });

  const count = Math.max(1, members.length);
  const baselineAvgPct = Math.round((baselineSum / count) * 10) / 10;
  const projectedAvgPct = Math.round((projectedSum / count) * 10) / 10;

  return {
    baselineAvgPct,
    projectedAvgPct,
    savedAvgPct: Math.round(Math.max(0, baselineAvgPct - projectedAvgPct) * 10) / 10,
    totalDoseSavedUg: Math.round(totalDoseSavedUg * 10) / 10,
    totalCo2SavedKg: Math.round(totalCo2SavedKg * 100) / 100,
    memberComparisons,
  };
}

export function calculateCommunityImpact(input: CommunityScenarioInput): CommunityImpactResult {
  const families = Math.max(1, input.participatingFamilies);
  const childrenProtected = Math.round(families * 1.4);

  // Per-child pickup dose saved by shifting 45 min curb exposure from peak PM2.5 to clean window
  const pmDelta = Math.max(0, input.peakPm25 - input.cleanWindowPm25);
  const perChildDoseSavedUg = pmDelta * 1.12 * 0.51 * 0.75; // ug saved per shifted child
  const shiftedChildren = childrenProtected * (input.schoolPickupShiftedPct / 100);
  const dailyChildDoseAvoidedMg =
    Math.round(((shiftedChildren * perChildDoseSavedUg) / 1000) * 10) / 10;

  const avgChildBudgetSavedPct =
    Math.round(((perChildDoseSavedUg / getDailyBudgetForGroup('child')) * 100 * (input.schoolPickupShiftedPct / 100)) * 10) / 10;

  // Weekly CO2 avoided: carpool/transit saves ~2.4 kg CO2/day per participating family (5 weekdays),
  // clean cooking & stopping waste/leaf burning saves ~1.8 kg CO2/day per family (7 days)
  const transitFamilies = families * (input.carpoolOrTransitPct / 100);
  const weeklyTransitCo2 = transitFamilies * 2.4 * 5;
  const weeklyCleanFuelCo2 = input.cleanCookingOrNoBurning ? families * 1.8 * 7 : 0;
  const weeklyCo2AvoidedKg = Math.round(weeklyTransitCo2 + weeklyCleanFuelCo2);

  // Neighborhood micro-plume peak reduction estimate (hyper-local school gate + street level)
  const idlingCut = (input.carpoolOrTransitPct / 100) * 9.5;
  const burningCut = input.cleanCookingOrNoBurning ? 6.5 : 0;
  const scaleFactor = Math.min(1, families / 120);
  const localPeakReductionEstimatePct =
    Math.round((idlingCut + burningCut) * (0.35 + 0.65 * scaleFactor) * 10) / 10;

  return {
    childrenProtected,
    dailyChildDoseAvoidedMg,
    avgChildBudgetSavedPct,
    weeklyCo2AvoidedKg,
    localPeakReductionEstimatePct,
  };
}
