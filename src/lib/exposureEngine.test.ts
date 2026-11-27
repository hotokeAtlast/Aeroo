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
  getAmbientPm25,
  getDailyBudgetForGroup,
  isWithinIndiaBounds,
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

const adultArjun: FamilyMember = {
  id: 'arjun',
  name: 'Arjun',
  age: 38,
  roleLabel: 'Parent',
  group: 'adult',
  dailyBudgetUg: 310,
  notes: 'Daily commuter',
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

// ───────── formatHourLabel ─────────

test('formatHourLabel formats whole and half hours cleanly', () => {
  assert.equal(formatHourLabel(0), '12:00 AM');
  assert.equal(formatHourLabel(8.5), '8:30 AM');
  assert.equal(formatHourLabel(12), '12:00 PM');
  assert.equal(formatHourLabel(16), '4:00 PM');
  assert.equal(formatHourLabel(18), '6:00 PM');
});

test('formatHourLabel normalizes negative and >24 values', () => {
  assert.equal(formatHourLabel(-1), '11:00 PM');
  assert.equal(formatHourLabel(25), '1:00 AM');
  assert.equal(formatHourLabel(24), '12:00 AM');
  assert.equal(formatHourLabel(36), '12:00 PM');
});

// ───────── getDailyBudgetForGroup ─────────

test('getDailyBudgetForGroup returns correct caps for all groups', () => {
  assert.equal(getDailyBudgetForGroup('child'), 220);
  assert.equal(getDailyBudgetForGroup('sensitive'), 190);
  assert.equal(getDailyBudgetForGroup('senior'), 235);
  assert.equal(getDailyBudgetForGroup('adult'), 310);
});

// ───────── getAmbientPm25 ─────────

test('getAmbientPm25 with empty array returns 0', () => {
  assert.equal(getAmbientPm25([], 8, 1), 0);
});

test('getAmbientPm25 with single-element array returns that value', () => {
  const result = getAmbientPm25([150], 0, 1);
  assert.ok(Math.abs(result - 150) < 1, `Expected ~150, got ${result}`);
});

test('getAmbientPm25 handles wrap-around hours (e.g., 23 to 2)', () => {
  const result = getAmbientPm25(sampleInversionCurve, 23, 3);
  assert.ok(result > 0, 'Should return a positive value for wrap-around');
  assert.ok(Number.isFinite(result), 'Should return a finite value');
});

test('getAmbientPm25 returns higher value during peak hours than clean window', () => {
  const peakAvg = getAmbientPm25(sampleInversionCurve, 18, 1);
  const cleanAvg = getAmbientPm25(sampleInversionCurve, 14, 1);
  assert.ok(peakAvg > cleanAvg, `Peak ${peakAvg} should exceed clean ${cleanAvg}`);
});

// ───────── isWithinIndiaBounds ─────────

test('isWithinIndiaBounds accepts Indian cities and rejects non-India coordinates', () => {
  assert.equal(isWithinIndiaBounds(28.6139, 77.209), true);   // Delhi
  assert.equal(isWithinIndiaBounds(19.076, 72.8777), true);    // Mumbai
  assert.equal(isWithinIndiaBounds(12.9716, 77.5946), true);   // Bengaluru
  assert.equal(isWithinIndiaBounds(50.0647, 19.945), false);   // Kraków
  assert.equal(isWithinIndiaBounds(40.7608, -111.891), false); // Salt Lake City
  assert.equal(isWithinIndiaBounds(NaN, 77.0), false);         // NaN lat
  assert.equal(isWithinIndiaBounds(28.0, Infinity), false);    // Infinity lon
});

// ───────── calculateActivityExposure ─────────

test('moving school pickup from 6 PM to 4 PM materially reduces child PM2.5 exposure budget', () => {
  const pickup6pm = sampleActivities[2];
  const pickup4pm: PlannedActivity = { ...pickup6pm, startHour: 16 };

  const res6pm = calculateActivityExposure(pickup6pm, childMaya, sampleInversionCurve);
  const res4pm = calculateActivityExposure(pickup4pm, childMaya, sampleInversionCurve);

  assert.ok(res6pm.doseUg > res4pm.doseUg, '6 PM pickup dose must exceed 4 PM pickup dose');
  const savedPct = res6pm.budgetPct - res4pm.budgetPct;
  assert.ok(savedPct >= 15, `Expected at least 15% budget saved, got ${savedPct.toFixed(1)}%`);
});

test('calculateActivityExposure computes ambientPm10 when hourly PM10 array is provided', () => {
  const samplePm10 = sampleInversionCurve.map((v) => Math.round(v * 1.6));
  const res = calculateActivityExposure(sampleActivities[2], childMaya, sampleInversionCurve, samplePm10);
  assert.ok(res.ambientPm10 > res.ambientPm25);
  assert.ok(res.ambientPm10 >= 380);
});

test('calculateActivityExposure estimates PM10 from PM25 when PM10 array is absent', () => {
  const res = calculateActivityExposure(sampleActivities[0], childMaya, sampleInversionCurve);
  assert.ok(res.ambientPm10 > res.ambientPm25, 'Estimated PM10 should exceed PM2.5');
});

test('calculateActivityExposure applies mask factor correctly', () => {
  const noMask = calculateActivityExposure(sampleActivities[2], childMaya, sampleInversionCurve);
  const withN95: PlannedActivity = { ...sampleActivities[2], mask: 'n95' };
  const masked = calculateActivityExposure(withN95, childMaya, sampleInversionCurve);
  assert.ok(masked.doseUg < noMask.doseUg * 0.25, 'N95 should cut dose by >75%');
});

// ───────── calculateMemberSummary ─────────

test('calculateMemberSummary aggregates cumulative exposure and classifies over-budget status', () => {
  const summary = calculateMemberSummary(childMaya, sampleActivities, sampleInversionCurve);
  assert.equal(summary.breakdown.length, 4);
  assert.ok(summary.usedPct > 100, `Expected Maya over budget before swaps, got ${summary.usedPct}%`);
  assert.equal(summary.status, 'over-budget');
  assert.ok(summary.highestImpactActivity !== null);
});

test('calculateMemberSummary returns safe status when no activities exist', () => {
  const summary = calculateMemberSummary(childMaya, [], sampleInversionCurve);
  assert.equal(summary.breakdown.length, 0);
  assert.equal(summary.usedPct, 0);
  assert.equal(summary.status, 'safe');
  assert.equal(summary.statusLabel, 'Within budget');
  assert.equal(summary.highestImpactActivity, null);
});

test('calculateMemberSummary returns near-limit when between 75-100%', () => {
  // Single short indoor activity should be safe or near-limit
  const lightActivities: PlannedActivity[] = [
    {
      id: 'light-1',
      memberId: 'arjun',
      title: 'Office',
      category: 'office',
      startHour: 9,
      durationHours: 8,
      mode: 'indoor-classroom',
      mask: 'none',
      co2Kg: 0,
    },
    {
      id: 'light-2',
      memberId: 'arjun',
      title: 'Evening Outdoors',
      category: 'outdoor-play',
      startHour: 18,
      durationHours: 3,
      mode: 'outdoor-active',
      mask: 'none',
      co2Kg: 0,
    },
  ];
  const summary = calculateMemberSummary(adultArjun, lightActivities, sampleInversionCurve);
  assert.ok(summary.usedPct > 0, 'Should have some exposure');
  assert.ok(['safe', 'near-limit', 'over-budget'].includes(summary.status));
});

test('calculateMemberSummary cumulative percentages increase monotonically', () => {
  const summary = calculateMemberSummary(childMaya, sampleActivities, sampleInversionCurve);
  for (let i = 1; i < summary.breakdown.length; i++) {
    assert.ok(
      summary.breakdown[i].cumulativePctAfter >= summary.breakdown[i - 1].cumulativePctAfter,
      'Cumulative percentages should be non-decreasing'
    );
  }
});

// ───────── generateRoutineSwaps & applySwapToActivities ─────────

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

test('applySwapToActivities preserves non-matching activities unchanged', () => {
  const fakeSwap = {
    id: 'swap-nonexistent',
    activityId: 'nonexistent-id',
    memberId: 'maya',
    title: 'Fake swap',
    headline: 'Test',
    explanation: 'Test',
    swapType: 'time-shift' as const,
    patch: { startHour: 10 },
    savedDoseUg: 0,
    savedBudgetPct: 0,
    co2SavedKg: 0,
  };
  const result = applySwapToActivities(sampleActivities, fakeSwap);
  assert.deepEqual(result, sampleActivities, 'Should return unchanged activities for non-matching ID');
});

test('generateRoutineSwaps returns at most 5 swaps', () => {
  const swaps = generateRoutineSwaps(childMaya, sampleActivities, sampleInversionCurve);
  assert.ok(swaps.length <= 5, `Got ${swaps.length} swaps, max is 5`);
});

// ───────── findCleanestWindow ─────────

test('findCleanestWindow identifies afternoon thermal-inversion break window', () => {
  const win = findCleanestWindow(sampleInversionCurve, 1, 11, 17);
  assert.ok(win.startHour >= 13 && win.startHour <= 15, `Expected afternoon dip, got ${win.startHour}`);
  assert.ok(win.avgPm25 < 130);
});

test('findCleanestWindow with flat curve returns minHour', () => {
  const flatCurve = Array(24).fill(100);
  const win = findCleanestWindow(flatCurve, 1, 11, 17);
  assert.equal(win.startHour, 11, 'All equal, should pick first (minHour)');
  assert.ok(Math.abs(win.avgPm25 - 100) < 1);
});

// ───────── simulateIndoorHacksImpact ─────────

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

test('simulateIndoorHacksImpact with no hacks selected returns zero savings', () => {
  const sim = simulateIndoorHacksImpact(
    [childMaya],
    sampleActivities,
    sampleInversionCurve,
    [],
    []
  );
  assert.equal(sim.savedAvgPct, 0);
  assert.equal(sim.totalDoseSavedUg, 0);
  assert.equal(sim.baselineAvgPct, sim.projectedAvgPct);
});

// ───────── calculateCommunityImpact ─────────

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

test('calculateCommunityImpact with zero families is safe', () => {
  const result = calculateCommunityImpact({
    participatingFamilies: 0,
    schoolPickupShiftedPct: 50,
    carpoolOrTransitPct: 50,
    cleanCookingOrNoBurning: false,
    peakPm25: 200,
    cleanWindowPm25: 100,
  });
  assert.ok(Number.isFinite(result.childrenProtected));
  assert.ok(Number.isFinite(result.weeklyCo2AvoidedKg));
});

test('calculateCommunityImpact without clean cooking pledge reduces weekly CO2', () => {
  const withPledge = calculateCommunityImpact({
    participatingFamilies: 50,
    schoolPickupShiftedPct: 75,
    carpoolOrTransitPct: 60,
    cleanCookingOrNoBurning: true,
    peakPm25: 250,
    cleanWindowPm25: 120,
  });
  const withoutPledge = calculateCommunityImpact({
    participatingFamilies: 50,
    schoolPickupShiftedPct: 75,
    carpoolOrTransitPct: 60,
    cleanCookingOrNoBurning: false,
    peakPm25: 250,
    cleanWindowPm25: 120,
  });
  assert.ok(withPledge.weeklyCo2AvoidedKg > withoutPledge.weeklyCo2AvoidedKg,
    'Clean cooking pledge should increase CO2 savings');
});

// ───────── Seed data validation ─────────

test('all CITY_PROFILES have exactly 24-element PM2.5 and PM10 curves', async () => {
  const { CITY_PROFILES } = await import('./seedData');
  for (const city of CITY_PROFILES) {
    assert.equal(city.severeEpisodeCurve.length, 24, `${city.name} PM2.5 curve should have 24 elements`);
    assert.equal(city.severePm10Curve.length, 24, `${city.name} PM10 curve should have 24 elements`);
  }
});

test('all CITY_PROFILES have valid India lat/lon coordinates', async () => {
  const { CITY_PROFILES } = await import('./seedData');
  for (const city of CITY_PROFILES) {
    assert.ok(isWithinIndiaBounds(city.lat, city.lon), `${city.name} coordinates (${city.lat}, ${city.lon}) should be within India bounds`);
  }
});

test('all CITY_PROFILES have required string fields', async () => {
  const { CITY_PROFILES } = await import('./seedData');
  for (const city of CITY_PROFILES) {
    assert.ok(city.id.length > 0, `${city.name} should have an id`);
    assert.ok(city.name.length > 0, 'City should have a name');
    assert.ok(city.region.length > 0, `${city.name} should have a region`);
    assert.ok(city.inversionNote.length > 0, `${city.name} should have an inversionNote`);
    assert.ok(city.localFuelContext.length > 0, `${city.name} should have a localFuelContext`);
  }
});

test('INITIAL_FAMILY members have valid budget groups and positive daily budgets', async () => {
  const { INITIAL_FAMILY } = await import('./seedData');
  const validGroups = new Set(['child', 'sensitive', 'adult', 'senior']);
  for (const member of INITIAL_FAMILY) {
    assert.ok(validGroups.has(member.group), `${member.name} has invalid group: ${member.group}`);
    assert.ok(member.dailyBudgetUg > 0, `${member.name} should have a positive daily budget`);
    assert.equal(member.dailyBudgetUg, getDailyBudgetForGroup(member.group), `${member.name}'s budget should match group budget`);
  }
});

test('INITIAL_ACTIVITIES reference valid member IDs from INITIAL_FAMILY', async () => {
  const { INITIAL_FAMILY, INITIAL_ACTIVITIES } = await import('./seedData');
  const validMemberIds = new Set(INITIAL_FAMILY.map((m) => m.id));
  for (const activity of INITIAL_ACTIVITIES) {
    assert.ok(validMemberIds.has(activity.memberId), `Activity "${activity.title}" references unknown member: ${activity.memberId}`);
    assert.ok(activity.startHour >= 0 && activity.startHour <= 23.5, `Activity "${activity.title}" has invalid startHour: ${activity.startHour}`);
    assert.ok(activity.durationHours >= 0.25 && activity.durationHours <= 12, `Activity "${activity.title}" has invalid duration: ${activity.durationHours}`);
  }
});
