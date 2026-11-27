import { useState, useEffect, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  calculateActivityExposure,
  formatHourLabel,
  MASK_FACTORS,
  MODE_SPECS,
  type ActivityCategory,
  type EnvironmentMode,
  type FamilyMember,
  type MaskType,
  type PlannedActivity,
} from '../lib/exposureEngine';

interface ActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (activity: PlannedActivity) => void;
  member: FamilyMember;
  hourlyPm25: number[];
  editingActivity: PlannedActivity | null;
}

const CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: 'commute', label: 'Commute' },
  { value: 'school', label: 'School / Pickup' },
  { value: 'kitchen', label: 'Kitchen / Cooking' },
  { value: 'market', label: 'Market / Errands' },
  { value: 'indoor-home', label: 'Home Indoors' },
  { value: 'outdoor-play', label: 'Outdoor Play / Walk' },
  { value: 'office', label: 'Office / Study' },
];

const START_HOURS: number[] = [];
for (let h = 5; h <= 22; h += 0.5) {
  START_HOURS.push(h);
}

export function ActivityModal({
  isOpen,
  onClose,
  onSave,
  member,
  hourlyPm25,
  editingActivity,
}: ActivityModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('commute');
  const [startHour, setStartHour] = useState(18);
  const [durationHours, setDurationHours] = useState(1);
  const [mode, setMode] = useState<EnvironmentMode>('outdoor-pickup');
  const [mask, setMask] = useState<MaskType>('none');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingActivity) {
      setTitle(editingActivity.title);
      setCategory(editingActivity.category);
      setStartHour(editingActivity.startHour);
      setDurationHours(editingActivity.durationHours);
      setMode(editingActivity.mode);
      setMask(editingActivity.mask);
    } else {
      setTitle('');
      setCategory('market');
      setStartHour(18);
      setDurationHours(0.75);
      setMode('outdoor-pickup');
      setMask('none');
    }
    setError(null);
  }, [isOpen, editingActivity]);

  if (!isOpen) return null;

  const previewActivity: PlannedActivity = {
    id: editingActivity?.id ?? 'preview',
    memberId: member.id,
    title: title.trim() || 'Preview',
    category,
    startHour,
    durationHours: Number.isFinite(durationHours) && durationHours > 0 ? durationHours : 0.5,
    mode,
    mask,
    co2Kg: MODE_SPECS[mode].defaultCo2Kg,
  };

  const previewExposure = calculateActivityExposure(previewActivity, member, hourlyPm25);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setError('Please enter an activity name (for example, School Pickup or Evening Market).');
      return;
    }
    if (!Number.isFinite(durationHours) || durationHours < 0.25 || durationHours > 12) {
      setError('Duration must be between 0.25 and 12 hours.');
      return;
    }

    onSave({
      id: editingActivity?.id ?? `act-${Date.now()}`,
      memberId: member.id,
      title: cleanedTitle,
      category,
      startHour,
      durationHours,
      mode,
      mask,
      co2Kg: MODE_SPECS[mode].defaultCo2Kg,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="activity-modal-title" className="text-base font-semibold text-slate-900">
              {editingActivity ? 'Edit Scheduled Activity' : `Log Activity for ${member.name}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily protective cap: {member.dailyBudgetUg} µg inhaled PM2.5
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="activity-title" className="block text-xs font-medium text-slate-700 mb-1.5">
              Activity Name
            </label>
            <input
              id="activity-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Evening Market Run, Tuition Pickup, Dinner Prep"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="activity-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="activity-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="activity-start" className="block text-xs font-medium text-slate-700 mb-1.5">
                Start Time
              </label>
              <select
                id="activity-start"
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {START_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {formatHourLabel(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="activity-duration" className="block text-xs font-medium text-slate-700 mb-1.5">
                Duration (hours)
              </label>
              <input
                id="activity-duration"
                type="number"
                step="0.25"
                min="0.25"
                max="12"
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="activity-mask" className="block text-xs font-medium text-slate-700 mb-1.5">
                Mask Protection
              </label>
              <select
                id="activity-mask"
                value={mask}
                onChange={(e) => setMask(e.target.value as MaskType)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {(Object.keys(MASK_FACTORS) as MaskType[]).map((m) => (
                  <option key={m} value={m}>
                    {MASK_FACTORS[m].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="activity-mode" className="block text-xs font-medium text-slate-700 mb-1.5">
              Micro-Environment / Method
            </label>
            <select
              id="activity-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as EnvironmentMode)}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {(Object.keys(MODE_SPECS) as EnvironmentMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_SPECS[m].label}
                </option>
              ))}
            </select>
          </div>

          {/* Live exposure impact preview */}
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-700">Estimated Budget Cost</div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                Ambient {Math.round(previewExposure.ambientPm25)} µg/m³ · Effective {Math.round(previewExposure.effectivePm25)} µg/m³
              </div>
            </div>
            <div className="text-right font-mono tabular-nums shrink-0">
              <div
                className={`text-lg font-semibold ${
                  previewExposure.budgetPct >= 35
                    ? 'text-red-700'
                    : previewExposure.budgetPct >= 20
                      ? 'text-amber-700'
                      : 'text-teal-700'
                }`}
              >
                {previewExposure.budgetPct}%
              </div>
              <div className="text-xs text-slate-500">{previewExposure.doseUg} µg dose</div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              {editingActivity ? 'Save Changes' : 'Add to Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
