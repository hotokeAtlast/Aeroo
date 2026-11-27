import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  getDailyBudgetForGroup,
  type FamilyMember,
  type ProfileGroup,
} from '../lib/exposureEngine';

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (member: FamilyMember) => void;
}

const GROUPS: { value: ProfileGroup; label: string; detail: string }[] = [
  { value: 'child', label: 'Child (developing lungs)', detail: '220 µg protective daily cap' },
  { value: 'sensitive', label: 'Asthma / Respiratory sensitive', detail: '190 µg protective daily cap' },
  { value: 'senior', label: 'Senior (65+ cardiovascular)', detail: '235 µg protective daily cap' },
  { value: 'adult', label: 'Healthy adult', detail: '310 µg protective daily cap' },
];

export function AddMemberModal({ isOpen, onClose, onAdd }: AddMemberModalProps) {
  const [name, setName] = useState('');
  const [age, setAge] = useState(12);
  const [group, setGroup] = useState<ProfileGroup>('child');
  const [roleLabel, setRoleLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName) {
      setError('Please enter a family member name.');
      return;
    }
    if (!Number.isFinite(age) || age < 1 || age > 110) {
      setError('Age must be between 1 and 110.');
      return;
    }

    const defaultRole =
      group === 'child'
        ? 'Child'
        : group === 'sensitive'
          ? 'Sensitive Profile'
          : group === 'senior'
            ? 'Senior'
            : 'Adult';

    onAdd({
      id: `member-${Date.now()}`,
      name: cleanedName,
      age,
      roleLabel: roleLabel.trim() || defaultRole,
      group,
      dailyBudgetUg: getDailyBudgetForGroup(group),
      notes: notes.trim() || 'Custom household member profile.',
    });

    setName('');
    setAge(12);
    setGroup('child');
    setRoleLabel('');
    setNotes('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="member-modal-title" className="text-base font-semibold text-slate-900">
            Add Family Member
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add member dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="member-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Name
              </label>
              <input
                id="member-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., Rohan"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="member-age" className="block text-xs font-medium text-slate-700 mb-1.5">
                Age
              </label>
              <input
                id="member-age"
                type="number"
                min={1}
                max={110}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="member-group" className="block text-xs font-medium text-slate-700 mb-1.5">
              Respiratory Sensitivity Profile
            </label>
            <select
              id="member-group"
              value={group}
              onChange={(e) => setGroup(e.target.value as ProfileGroup)}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {GROUPS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label} — {g.detail}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="member-role" className="block text-xs font-medium text-slate-700 mb-1.5">
              Role or Routine Label (optional)
            </label>
            <input
              id="member-role"
              type="text"
              value={roleLabel}
              onChange={(e) => setRoleLabel(e.target.value)}
              placeholder="e.g., Grade 6 · Cyclist"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label htmlFor="member-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Health / Routine Context (optional)
            </label>
            <input
              id="member-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Mild asthma, afternoon soccer practice"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Add Member
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
