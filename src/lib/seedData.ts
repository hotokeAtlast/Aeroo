import type {
  CityProfile,
  FamilyMember,
  IndoorHackDefinition,
  PlannedActivity,
} from './exposureEngine';

function buildPm10Curve(pm25Curve: number[], multiplier: number): number[] {
  return pm25Curve.map((v) => Math.round(v * multiplier));
}

const DELHI_PM25 = [
  245, 250, 258, 262, 268, 275,
  282, 290, 278, 240, 195, 160,
  138, 122, 114, 118, 134, 188,
  248, 278, 292, 286, 270, 254,
];

const LUCKNOW_PM25 = [
  210, 216, 224, 228, 234, 240,
  248, 255, 242, 206, 168, 138,
  118, 104, 96, 102, 118, 166,
  218, 244, 258, 250, 236, 222,
];

const PATNA_PM25 = [
  225, 232, 238, 244, 250, 258,
  266, 274, 260, 222, 182, 150,
  128, 114, 106, 110, 126, 178,
  232, 260, 276, 268, 252, 238,
];

const KOLKATA_PM25 = [
  165, 170, 174, 178, 184, 190,
  198, 206, 194, 166, 136, 112,
  96, 86, 82, 86, 98, 138,
  176, 198, 208, 200, 188, 176,
];

const MUMBAI_PM25 = [
  104, 108, 112, 116, 120, 124,
  132, 138, 130, 112, 92, 78,
  68, 62, 58, 62, 72, 98,
  122, 136, 142, 136, 124, 112,
];

const JAIPUR_PM25 = [
  148, 152, 158, 162, 168, 174,
  182, 190, 180, 152, 124, 102,
  88, 78, 74, 78, 92, 128,
  164, 184, 194, 186, 172, 158,
];

const BENGALURU_PM25 = [
  68, 70, 72, 74, 78, 82,
  88, 94, 88, 74, 60, 50,
  44, 40, 38, 40, 48, 66,
  84, 94, 98, 92, 82, 74,
];

export const CITY_PROFILES: CityProfile[] = [
  {
    id: 'delhi-ncr',
    name: 'Delhi NCR',
    region: 'Delhi',
    lat: 28.6139,
    lon: 77.209,
    severeEpisodeCurve: DELHI_PM25,
    severePm10Curve: buildPm10Curve(DELHI_PM25, 1.55),
    inversionNote:
      'Shallow Indo-Gangetic winter boundary layer traps traffic, road dust (PM10), and biomass smoke from 5:30 PM until 10:00 AM. Solar mixing opens a cleaner window between 1:00 PM and 4:15 PM.',
    localFuelContext: 'Arterial commuter traffic, construction dust, evening solid-fuel heating, and regional stubble plumes.',
  },
  {
    id: 'gurugram',
    name: 'Gurugram',
    region: 'Haryana',
    lat: 28.4595,
    lon: 77.0266,
    severeEpisodeCurve: DELHI_PM25.map((v) => Math.round(v * 0.97)),
    severePm10Curve: buildPm10Curve(DELHI_PM25, 1.62),
    inversionNote:
      'High coarse construction dust (PM10) combines with NCR evening traffic inversions after 5:30 PM; afternoon mixing lifts particulates between 1:30 PM and 4:00 PM.',
    localFuelContext: 'Expressway traffic corridors, active construction dust, and diesel backup generators.',
  },
  {
    id: 'noida',
    name: 'Noida',
    region: 'Uttar Pradesh',
    lat: 28.5355,
    lon: 77.391,
    severeEpisodeCurve: DELHI_PM25.map((v) => Math.round(v * 0.99)),
    severePm10Curve: buildPm10Curve(DELHI_PM25, 1.58),
    inversionNote:
      'Yamuna floodplain humidity amplifies winter fog-smog trapping overnight; schedule outdoor errands during the midday sun window.',
    localFuelContext: 'NCR commuter corridors, high-rise construction PM10 dust, and evening heating smoke.',
  },
  {
    id: 'lucknow',
    name: 'Lucknow',
    region: 'Uttar Pradesh',
    lat: 26.8467,
    lon: 80.9462,
    severeEpisodeCurve: LUCKNOW_PM25,
    severePm10Curve: buildPm10Curve(LUCKNOW_PM25, 1.52),
    inversionNote:
      'Calm Indo-Gangetic winter winds pool evening biomass and vehicular particulates sharply between 6:00 PM and 9:30 AM.',
    localFuelContext: 'Dense two-wheeler traffic, road dust resuspension, and winter evening bonfires.',
  },
  {
    id: 'kanpur',
    name: 'Kanpur',
    region: 'Uttar Pradesh',
    lat: 26.4499,
    lon: 80.3319,
    severeEpisodeCurve: LUCKNOW_PM25.map((v) => Math.round(v * 1.05)),
    severePm10Curve: buildPm10Curve(LUCKNOW_PM25, 1.64),
    inversionNote:
      'Industrial corridor emissions and dry winter road dust elevate both PM2.5 and PM10 during morning and post-sunset hours.',
    localFuelContext: 'Industrial belt plumes, unpaved road dust (PM10), and evening domestic heating.',
  },
  {
    id: 'patna',
    name: 'Patna',
    region: 'Bihar',
    lat: 25.5941,
    lon: 85.1376,
    severeEpisodeCurve: PATNA_PM25,
    severePm10Curve: buildPm10Curve(PATNA_PM25, 1.6),
    inversionNote:
      'Ganga river valley fog traps fine smoke and coarse alluvial silt dust overnight; midday sun creates the cleanest daily window.',
    localFuelContext: 'Brick kiln plumes, river-bank silt PM10 dust, and dense urban auto-rickshaw corridors.',
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    region: 'West Bengal',
    lat: 22.5726,
    lon: 88.3639,
    severeEpisodeCurve: KOLKATA_PM25,
    severePm10Curve: buildPm10Curve(KOLKATA_PM25, 1.54),
    inversionNote:
      'Winter northerly winds bring Indo-Gangetic haze across the basin, peaking after dusk when coastal sea breezes subside.',
    localFuelContext: 'Commercial diesel vehicles, street-level coal/wood chulhas, and dry winter dust.',
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    region: 'Maharashtra',
    lat: 19.076,
    lon: 72.8777,
    severeEpisodeCurve: MUMBAI_PM25,
    severePm10Curve: buildPm10Curve(MUMBAI_PM25, 1.72),
    inversionNote:
      'Slow coastal wind reversals in winter trap heavy construction PM10 dust and arterial exhaust near ground level in the mornings and late evenings.',
    localFuelContext: 'Large-scale infrastructure construction dust (PM10), dense traffic, and coastal humidity haze.',
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    region: 'Rajasthan',
    lat: 26.9124,
    lon: 75.7873,
    severeEpisodeCurve: JAIPUR_PM25,
    severePm10Curve: buildPm10Curve(JAIPUR_PM25, 1.85),
    inversionNote:
      'Arid coarse dust drives high PM10 throughout dry winter days while evening radiative cooling spikes fine PM2.5 after sunset.',
    localFuelContext: 'Arid mineral dust (high PM10), two-wheeler commuter corridors, and winter evening heating.',
  },
  {
    id: 'chandigarh',
    name: 'Chandigarh',
    region: 'Chandigarh',
    lat: 30.7333,
    lon: 76.7794,
    severeEpisodeCurve: JAIPUR_PM25.map((v) => Math.round(v * 0.96)),
    severePm10Curve: buildPm10Curve(JAIPUR_PM25, 1.48),
    inversionNote:
      'Foothill cold-air drainage intensifies early morning and evening winter inversions across the tri-city corridor.',
    localFuelContext: 'Regional post-harvest smoke transport, commuter traffic, and winter heating.',
  },
  {
    id: 'ahmedabad',
    name: 'Ahmedabad',
    region: 'Gujarat',
    lat: 23.0225,
    lon: 72.5714,
    severeEpisodeCurve: JAIPUR_PM25.map((v) => Math.round(v * 0.88)),
    severePm10Curve: buildPm10Curve(JAIPUR_PM25, 1.74),
    inversionNote:
      'Dry winter mornings and evenings concentrate coarse road dust (PM10) and industrial corridor aerosols until afternoon mixing peaks.',
    localFuelContext: 'Industrial zones, arid road dust (PM10), and peak-hour commuter traffic.',
  },
  {
    id: 'pune',
    name: 'Pune',
    region: 'Maharashtra',
    lat: 18.5204,
    lon: 73.8567,
    severeEpisodeCurve: MUMBAI_PM25.map((v) => Math.round(v * 0.94)),
    severePm10Curve: buildPm10Curve(MUMBAI_PM25, 1.66),
    inversionNote:
      'Cool winter plateau nights trap valley traffic exhaust and rapid-growth construction PM10 dust between 6:30 PM and 9:30 AM.',
    localFuelContext: 'Dense two-wheeler traffic, urban construction PM10 dust, and evening open waste burning.',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    region: 'Karnataka',
    lat: 12.9716,
    lon: 77.5946,
    severeEpisodeCurve: BENGALURU_PM25,
    severePm10Curve: buildPm10Curve(BENGALURU_PM25, 1.68),
    inversionNote:
      'Cool winter morning mist traps ring-road traffic exhaust and metro/road construction dust (PM10) until late morning sunshine clears the air.',
    localFuelContext: 'IT corridor peak-hour congestion, arterial road dust (PM10), and diesel generators.',
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    region: 'Telangana',
    lat: 17.385,
    lon: 78.4867,
    severeEpisodeCurve: MUMBAI_PM25.map((v) => Math.round(v * 0.86)),
    severePm10Curve: buildPm10Curve(MUMBAI_PM25, 1.62),
    inversionNote:
      'Stagnant winter nights build up roadside PM2.5 and construction PM10 across major commuter corridors before clearing mid-afternoon.',
    localFuelContext: 'Urban expansion dust (PM10), arterial traffic, and peri-urban industrial emissions.',
  },
  {
    id: 'chennai',
    name: 'Chennai',
    region: 'Tamil Nadu',
    lat: 13.0827,
    lon: 80.2707,
    severeEpisodeCurve: BENGALURU_PM25.map((v) => Math.round(v * 1.08)),
    severePm10Curve: buildPm10Curve(BENGALURU_PM25, 1.56),
    inversionNote:
      'Early morning land breezes carry urban traffic and industrial particulates inland before midday sea breezes disperse smog.',
    localFuelContext: 'Port and arterial freight corridors, commuter traffic, and coastal industrial zones.',
  },
];

export const INITIAL_FAMILY: FamilyMember[] = [
  {
    id: 'maya',
    name: 'Maya',
    age: 8,
    roleLabel: 'Child · Grade 3',
    group: 'child',
    dailyBudgetUg: 220,
    avatarUrl: '/src/assets/images/avatar_child_maya_1795674452799.jpg',
    notes: 'Developing lungs; mild seasonal wheeze on winter smog evenings.',
  },
  {
    id: 'priya',
    name: 'Priya',
    age: 36,
    roleLabel: 'Parent · Architect',
    group: 'adult',
    dailyBudgetUg: 310,
    avatarUrl: '/src/assets/images/avatar_mother_priya_1795674454219.jpg',
    notes: 'Handles evening dinner prep and daily sabzi mandi runs.',
  },
  {
    id: 'arjun',
    name: 'Arjun',
    age: 38,
    roleLabel: 'Parent · Engineer',
    group: 'adult',
    dailyBudgetUg: 310,
    avatarUrl: '/src/assets/images/avatar_father_arjun_1795674455068.jpg',
    notes: 'Daily commuter across high-traffic arterial corridor.',
  },
  {
    id: 'dada',
    name: 'Dada Ji',
    age: 69,
    roleLabel: 'Grandfather · Senior',
    group: 'senior',
    dailyBudgetUg: 235,
    avatarUrl: '/src/assets/images/avatar_senior_dada_1795674455033.jpg',
    notes: 'Prefers morning park walks; sensitive to cold morning inversion spikes.',
  },
];

export const INITIAL_ACTIVITIES: PlannedActivity[] = [
  // Maya (Child)
  {
    id: 'maya-1',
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
    id: 'maya-2',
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
    id: 'maya-3',
    memberId: 'maya',
    title: 'School Pickup & Curb Wait',
    category: 'school',
    startHour: 18,
    durationHours: 0.75,
    mode: 'outdoor-pickup',
    mask: 'none',
    co2Kg: 0.65,
  },
  {
    id: 'maya-4',
    memberId: 'maya',
    title: 'Evening Study & Living Room',
    category: 'indoor-home',
    startHour: 19,
    durationHours: 3,
    mode: 'indoor-unfiltered',
    mask: 'none',
    co2Kg: 0,
  },

  // Priya (Adult)
  {
    id: 'priya-1',
    memberId: 'priya',
    title: 'Morning Metro Commute',
    category: 'commute',
    startHour: 8.5,
    durationHours: 0.5,
    mode: 'enclosed-transit',
    mask: 'none',
    co2Kg: 0.35,
  },
  {
    id: 'priya-2',
    memberId: 'priya',
    title: 'Studio Office Hours',
    category: 'office',
    startHour: 9.5,
    durationHours: 4.5,
    mode: 'indoor-classroom',
    mask: 'none',
    co2Kg: 0,
  },
  {
    id: 'priya-3',
    memberId: 'priya',
    title: 'Neighborhood Sabzi Mandi',
    category: 'market',
    startHour: 18,
    durationHours: 0.5,
    mode: 'outdoor-pickup',
    mask: 'none',
    co2Kg: 0.25,
  },
  {
    id: 'priya-4',
    memberId: 'priya',
    title: 'Dinner Tadka & Cooking (LPG Gas)',
    category: 'kitchen',
    startHour: 19.5,
    durationHours: 0.75,
    mode: 'kitchen-gas-open',
    mask: 'none',
    co2Kg: 0.65,
  },

  // Arjun (Adult)
  {
    id: 'arjun-1',
    memberId: 'arjun',
    title: 'Morning Scooter Commute',
    category: 'commute',
    startHour: 8,
    durationHours: 0.75,
    mode: 'open-commute',
    mask: 'none',
    co2Kg: 1.15,
  },
  {
    id: 'arjun-2',
    memberId: 'arjun',
    title: 'Office Desk Work',
    category: 'office',
    startHour: 9,
    durationHours: 8,
    mode: 'indoor-classroom',
    mask: 'none',
    co2Kg: 0,
  },
  {
    id: 'arjun-3',
    memberId: 'arjun',
    title: 'Evening Return Commute',
    category: 'commute',
    startHour: 18.5,
    durationHours: 0.75,
    mode: 'open-commute',
    mask: 'none',
    co2Kg: 1.15,
  },
  {
    id: 'arjun-4',
    memberId: 'arjun',
    title: 'Home Evening Hours',
    category: 'indoor-home',
    startHour: 19.5,
    durationHours: 3,
    mode: 'indoor-unfiltered',
    mask: 'none',
    co2Kg: 0,
  },

  // Dada Ji (Senior)
  {
    id: 'dada-1',
    memberId: 'dada',
    title: 'Early Morning Park Walk',
    category: 'outdoor-play',
    startHour: 7,
    durationHours: 0.75,
    mode: 'outdoor-active',
    mask: 'none',
    co2Kg: 0,
  },
  {
    id: 'dada-2',
    memberId: 'dada',
    title: 'Midday Reading Indoors',
    category: 'indoor-home',
    startHour: 10,
    durationHours: 4,
    mode: 'indoor-unfiltered',
    mask: 'none',
    co2Kg: 0,
  },
  {
    id: 'dada-3',
    memberId: 'dada',
    title: 'Evening News & Family Time',
    category: 'indoor-home',
    startHour: 18,
    durationHours: 4,
    mode: 'indoor-unfiltered',
    mask: 'none',
    co2Kg: 0,
  },
];

export const INDOOR_HACKS_CATALOG: IndoorHackDefinition[] = [
  {
    id: 'hack-cr-box',
    title: 'DIY Fan + HEPA/MERV-13 Purifier (Corsi-Rosenthal Box)',
    category: 'indoor-air',
    costEstimate: '₹2,500–₹3,800 DIY',
    reductionSummary: 'Cuts indoor home infiltration from 38% to 10%',
    scienceExplanation:
      'Sealing a replacement HEPA or MERV-13 filter onto a standard exhaust or table fan cleans an Indian bedroom at a fraction of commercial purifier cost, trapping both fine PM2.5 smoke and coarse PM10 dust.',
    targetModes: ['indoor-unfiltered', 'indoor-sealed'],
    replacementMode: 'indoor-filtered',
    co2DeltaPerActivityKg: 0.04,
  },
  {
    id: 'hack-draft-seal',
    title: 'Balcony Door Draft Seals + Wet Pocha (Mopping)',
    category: 'building-seal',
    costEstimate: '₹350–₹800',
    reductionSummary: 'Lowers indoor infiltration from 38% to 23%',
    scienceExplanation:
      'Rubber/foam weather-stripping on sliding balcony doors blocks smog leaks. Switching from dry jhadu sweeping to damp mopping stops settled PM10 and PM2.5 dust from kicking back up to breathing height.',
    targetModes: ['indoor-unfiltered'],
    replacementMode: 'indoor-sealed',
    co2DeltaPerActivityKg: 0,
  },
  {
    id: 'hack-clean-cooking',
    title: 'Induction / Pressure Cooking + Chimney Exhaust',
    category: 'kitchen',
    costEstimate: '₹2,200 single induction',
    reductionSummary: 'Eliminates +127 µg/m³ indoor tadka/frying spike',
    scienceExplanation:
      'High-heat oil tempering on unvented LPG stoves spikes kitchen PM2.5 worse than peak traffic. Running the chimney hood or switching to induction/pressure-steaming slashes indoor particles and cuts LPG emissions.',
    targetModes: ['kitchen-gas-open', 'kitchen-exhaust'],
    replacementMode: 'kitchen-electric',
    co2DeltaPerActivityKg: -0.47,
  },
  {
    id: 'hack-metro-switch',
    title: 'Enclosed Metro / AC Shared Commute',
    category: 'mobility',
    costEstimate: 'Saves petrol cost',
    reductionSummary: 'Cuts commute PM2.5 dose ~70% & lowers CO₂',
    scienceExplanation:
      'Open two-wheeler or auto commutes expose riders to 1.25× ambient PM2.5 plus heavy roadside PM10 dust. Shifting to enclosed metro or shared AC transit lowers both personal lung dose and neighborhood tailpipe emissions.',
    targetModes: ['open-commute'],
    replacementMode: 'enclosed-transit',
    co2DeltaPerActivityKg: -0.8,
  },
];
