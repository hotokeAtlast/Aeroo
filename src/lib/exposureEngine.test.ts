import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateActivityExposure,
  calculateMemberSummary,
  findCleanestWindow,
  generateRoutineSwaps,
  applySwapToActivities,
  simulateIndoorHacksImpact,
  calculateCommunityImpact,
  formatHourLabel,
  type FamilyMember,
  type PlannedActivity,
  type IndoorHackDefinition,
} from './exposureEngine';

const sampleInversionCurve = [
  245, 250, 258, 262, 268, 275,
  282, 290, 278, 240, 195, 160,
  138, 122, 114, 118, 134, 188,
  248, 278, 292, 286, 270, 254,
];

const childMaya: FamilyMember = {
  id: 'maya',
  name: 'Maya',
  age: 8,
  roleLabel: 'Child',
  group: 'child',
  dailyBudgetUg: 220,
  notes: 'Sensitive pediatric lungs',
};

const sampleActivities: PlannedActivity[] = [
  {
    id: 'act-bus',
    memberId: 'maya',
    title: 'Morning School Bus',
    category: 'commute',
    startHour: 8,
    durationHours: 0.5,
    mode: 'enclosed-transit',
    mask: 'none',
    co2Kg: 0.35,
  },
  {
    id: 'act-school',
    memberId: 'maya',
    title: 'School Classrooms',
    category: 'school',
    startHour: 8.5,
    durationHours: 6,
    mode: 'indoor-classroom',
    mask: 'none',
    co2Kg: 0,
  },
  {
    id: 'act-pickup',
    memberId: 'maya',
    title: 'School Pickup & Gate Wait',
    category: 'school',
    startHour: 18,
    durationHours: 0.75,
    mode: 'outdoor-pickup',
    mask: 'none',
    co2Kg: 0.6,
  },
  {
    id: 'act-home',
    memberId: 'maya',
    title: 'Evening Study & Dinner',
    category: 'indoor-home',
    startHour: 19,
    durationHours: 3,
    mode: 'indoor-unfiltered',
    mask: 'none',
    co2Kg: 0,
  },
];

test('formatHourLabel formats whole and half hours cleanly', () => {
  assert.equal(formatHourLabel(0), '12:00 AM');
  assert.equal(formatHourLabel(8.5), '8:30 AM');
  assert.equal(formatHourLabel(12), '12:00 PM');
  assert.equal(formatHourLabel(16), '4:00 PM');
  assert.equal(formatHourLabel(18), '6:00 PM');
});

test('moving school pickup from 6 PM to 4 PM materially reduces child PM2.5 exposure budget', () => {
  const pickup6pm = sampleActivities[2];
  const pickup4pm: PlannedActivity = { ...pickup6pm, startHour: 16 };

  const res6pm = calculateActivityExposure(pickup6pm, childMaya, sampleInversionCurve);
  const res4pm = calculateActivityExposure(pickup4pm, childMaya, sampleInversionCurve);

  assert.ok(res6pm.doseUg > res4pm.doseUg, '6 PM pickup dose must exceed 4 PM pickup dose');
  const savedPct = res6pm.budgetPct - res4pm.budgetPct;
  assert.ok(savedPct >= 15, `Expected at least 15% budget saved, got ${savedPct.toFixed(1)}%`);
});

test('calculateMemberSummary aggregates cumulative exposure and classifies over-budget status', () => {
  const summary = calculateMemberSummary(childMaya, sampleActivities, sampleInversionCurve);
  assert.equal(summary.breakdown.length, 4);
  assert.ok(summary.usedPct > 100, `Expected Maya over budget before swaps, got ${summary.usedPct}%`);
  assert.equal(summary.status, 'over-budget');
  assert.ok(summary.highestImpactActivity !== null);
});

test('generateRoutineSwaps recommends time shift and applying swap lowers member total budget', () => {
  const swaps = generateRoutineSwaps(childMaya, sampleActivities, sampleInversionCurve);
  const timeSwap = swaps.find((s) => s.activityId === 'act-pickup' && s.swapType === 'time-shift');
  assert.ok(timeSwap, 'Should propose moving 6 PM school pickup to afternoon window');
  assert.equal(timeSwap.patch.startHour, 16);

  const before = calculateMemberSummary(childMaya, sampleActivities, sampleInversionCurve);
  const updatedActivities = applySwapToActivities(sampleActivities, timeSwap);
  const after = calculateMemberSummary(childMaya, updatedActivities, sampleInversionCurve);

  assert.ok(after.usedPct < before.usedPct, 'Applying swap must lower daily budget used %');
  assert.ok(before.usedPct - after.usedPct >= 15);
});

test('findCleanestWindow identifies afternoon thermal-inversion break window', () => {
  const win = findCleanestWindow(sampleInversionCurve, 1, 11, 17);
  assert.ok(win.startHour >= 13 && win.startHour <= 15, `Expected afternoon dip, got ${win.startHour}`);
  assert.ok(win.avgPm25 < 130);
});

test('simulateIndoorHacksImpact reduces household exposure when HEPA hack is toggled', () => {
  const hacks: IndoorHackDefinition[] = [
    {
      id: 'cr-box',
      title: 'DIY Corsi-Rosenthal Box',
      category: 'indoor-air',
      costEstimate: '$40',
      reductionSummary: 'Cuts indoor infiltration 74%',
      scienceExplanation: 'MERV-13 filtration',
      targetModes: ['indoor-unfiltered'],
      replacementMode: 'indoor-filtered',
      co2DeltaPerActivityKg: 0.05,
    },
  ];
  const sim = simulateIndoorHacksImpact(
    [childMaya],
    sampleActivities,
    sampleInversionCurve,
    hacks,
    ['cr-box']
  );
  assert.ok(sim.projectedAvgPct < sim.baselineAvgPct);
  assert.ok(sim.savedAvgPct > 15);
});

test('simulateIndoorHacksImpact preserves baseline when no hacks are selected', () => {
  const sim = simulateIndoorHacksImpact(
    [childMaya],
    sampleActivities,
    sampleInversionCurve,
    [],
    []
  );

  assert.equal(sim.projectedAvgPct, sim.baselineAvgPct);
  assert.equal(sim.savedAvgPct, 0);
  assert.equal(sim.totalDoseSavedUg, 0);
  assert.equal(sim.totalCo2SavedKg, 0);
});

test('calculateCommunityImpact scales avoided child dose and weekly CO2 positively', () => {
  const small = calculateCommunityImpact({
    participatingFamilies: 20,
    schoolPickupShiftedPct: 80,
    carpoolOrTransitPct: 60,
    cleanCookingOrNoBurning: true,
    peakPm25: 260,
    cleanWindowPm25: 125,
  });
  const large = calculateCommunityImpact({
    participatingFamilies: 100,
    schoolPickupShiftedPct: 80,
    carpoolOrTransitPct: 60,
    cleanCookingOrNoBurning: true,
    peakPm25: 260,
    cleanWindowPm25: 125,
  });

  assert.ok(small.dailyChildDoseAvoidedMg > 0);
  assert.ok(large.dailyChildDoseAvoidedMg > small.dailyChildDoseAvoidedMg);
  assert.ok(large.weeklyCo2AvoidedKg > small.weeklyCo2AvoidedKg);
});

test('calculateActivityExposure computes ambientPm10 when hourly PM10 array is provided', () => {
  const samplePm10 = sampleInversionCurve.map((v) => Math.round(v * 1.6));
  const res = calculateActivityExposure(sampleActivities[2], childMaya, sampleInversionCurve, samplePm10);
  assert.ok(res.ambientPm10 > res.ambientPm25);
  assert.ok(res.ambientPm10 >= 380);
});

test('isWithinIndiaBounds accepts Indian cities and rejects non-India coordinates', async () => {
  const { isWithinIndiaBounds } = await import('./exposureEngine');
  assert.equal(isWithinIndiaBounds(28.6139, 77.209), true); // Delhi
  assert.equal(isWithinIndiaBounds(19.076, 72.8777), true); // Mumbai
  assert.equal(isWithinIndiaBounds(12.9716, 77.5946), true); // Bengaluru
  assert.equal(isWithinIndiaBounds(50.0647, 19.945), false); // Kraków
  assert.equal(isWithinIndiaBounds(40.7608, -111.891), false); // Salt Lake City
});
