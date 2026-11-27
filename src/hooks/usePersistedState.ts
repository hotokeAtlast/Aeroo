import { useEffect, useMemo, useState } from 'react';
import { isWithinIndiaBounds, type CityProfile, type FamilyMember, type PlannedActivity } from '../lib/exposureEngine';
import { CITY_PROFILES, INITIAL_ACTIVITIES, INITIAL_FAMILY } from '../lib/seedData';

const STORAGE_KEY = 'aeroo_india_state_v2';
const LEGACY_STORAGE_KEYS = ['aeroo_state_v1', 'clearledger_state_v1'];

export interface PersistedState {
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

/** Loads household state from localStorage on mount and persists changes back automatically. */
export function usePersistedState() {
  const initial = useMemo(() => loadInitialState(), []);

  const [customCities, setCustomCities] = useState<CityProfile[]>(initial.customCities);
  const [cityId, setCityId] = useState<string>(initial.cityId);
  const [smogMode, setSmogMode] = useState<'severe' | 'live'>(initial.smogMode);
  const [members, setMembers] = useState<FamilyMember[]>(initial.members);
  const [activities, setActivities] = useState<PlannedActivity[]>(initial.activities);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(initial.selectedMemberId);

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

  return {
    customCities, setCustomCities,
    cityId, setCityId,
    smogMode, setSmogMode,
    members, setMembers,
    activities, setActivities,
    selectedMemberId, setSelectedMemberId,
    allCities,
    activeCity,
    selectedMember,
  };
}
