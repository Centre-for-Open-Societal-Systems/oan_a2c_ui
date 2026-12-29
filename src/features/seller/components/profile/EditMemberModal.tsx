'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { LocationSelects, type LocationValue } from '@/components/ui/LocationSelects';
import { SelectField } from '@/components/ui/SelectField';
import { teamService } from '@/features/seller/api/team.service';
import type { TeamMemberDetail, UpdateUserPayload } from '@/features/seller/types/team.types';
import { useModalA11y } from '@/hooks/useModalA11y';
import { extractFieldErrors } from '@/lib/api/fetchApi';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { validatePersonName } from '@/lib/validation/personName';
import { PHONE_NUMBER_ERROR, isValidLocalPhone, toLocalPhoneDigits } from '@/lib/validation/phone';
import { X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface EditMemberModalProps {
  email: string;
  memberId: string;
  onClose: () => void;
  /** Called after a save, including a partly failed one, so the list is refreshed. */
  onSaved: () => void;
}

// The registry takes Ethiopian numbers only.
const DIAL_CODE = '+251';

const NAME_FIELDS = [
  ['full_name', 'First Name', 'First name'],
  ['middle_name', "Father's Name", "Father's name"],
  ['last_name', "Grandfather's Name", "Grandfather's name"],
] as const;

const inputClass = (invalid: boolean) =>
  cn(
    'w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm transition-colors',
    'focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500',
    'disabled:bg-gray-50 disabled:text-gray-500',
    invalid && 'border-red-500 dark:border-red-400',
  );

const labelClass = 'block text-sm font-medium text-gray-900 mb-1.5';

const localDigitsOf = (phone: string | null) =>
  toLocalPhoneDigits((phone ?? '').replace(DIAL_CODE, ''), DIAL_CODE);

function EditMemberForm({
  member,
  onClose,
  onSaved,
}: {
  member: TeamMemberDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [form, setForm] = useState(() => ({
    full_name: member.full_name ?? '',
    middle_name: member.middle_name ?? '',
    last_name: member.last_name ?? '',
    phone: localDigitsOf(member.phone_number),
    role: member.role,
  }));
  const [place, setPlace] = useState<LocationValue>({
    region: member.region_name ?? '',
    zone: member.zone_name ?? '',
    woreda: member.woreda_name ?? '',
    kebele: '',
  });
  const [placeChanged, setPlaceChanged] = useState(false);
  const [areaId, setAreaId] = useState('');
  const handleAreaId = useCallback((id: string) => setAreaId(id), []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const update = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    const changes: Omit<UpdateUserPayload, 'email'> = {};

    // Only what changed is checked and sent: each section is its own registry change.
    if (NAME_FIELDS.some(([field]) => form[field].trim() !== (member[field] ?? ''))) {
      for (const [field, , name] of NAME_FIELDS) {
        const message = validatePersonName(form[field].trim());
        if (message) found[field] = message.replace('Full Name', name);
        changes[field] = form[field].trim();
      }
    }
    if (form.phone !== localDigitsOf(member.phone_number)) {
      if (!isValidLocalPhone(form.phone, DIAL_CODE)) found.phone = PHONE_NUMBER_ERROR;
      changes.phone_number = `${DIAL_CODE}${form.phone}`;
    }
    if (form.role !== member.role) changes.role = form.role as NonNullable<UpdateUserPayload['role']>;
    if (placeChanged) {
      if (!place.woreda || !areaId) found.woreda = 'Select a woreda';
      else if (areaId !== member.woreda) changes.woreda = areaId;
    } else if (changes.role === 'A2C Bank Agent') {
      if (!member.woreda) found.woreda = 'Woreda is required for a Bank Agent';
      else changes.woreda = member.woreda;
    }

    setErrors(found);
    if (Object.keys(found).length) return;
    if (!Object.keys(changes).length) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      await teamService.updateUser({ email: member.email, member_id: member.member_id, ...changes });
      toast.success(known('Team member updated'));
      onSaved();
      onClose();
    } catch (err) {
      const { phone_number, ...fieldErrors } = extractFieldErrors(err);
      setErrors(phone_number ? { ...fieldErrors, phone: phone_number } : fieldErrors);
      toast.error(known((err instanceof Error && err.message) || 'Failed to update team member'));
      // Changes before the refused one are already applied.
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (field: string) =>
    errors[field] ? (
      <p role="alert" className="mt-1 text-xs text-red-500 dark:text-red-400">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-6">
      {NAME_FIELDS.map(([field, label]) => (
        <div key={field}>
          <label htmlFor={`edit-${field}`} className={labelClass}>
            {known(label)}
          </label>
          <input
            id={`edit-${field}`}
            type="text"
            value={form[field]}
            onChange={(e) => update(field, e.target.value)}
            aria-invalid={errors[field] ? true : undefined}
            className={inputClass(!!errors[field])}
          />
          {fieldError(field)}
        </div>
      ))}

      <div>
        <label htmlFor="edit-phone" className={labelClass}>
          {tx('phoneNumber')}
        </label>
        <div className="flex gap-2">
          <span className="flex items-center rounded-lg border border-gray-300 bg-gray-50 px-3 text-sm text-gray-500">
            {DIAL_CODE}
          </span>
          <input
            id="edit-phone"
            type="tel"
            inputMode="numeric"
            value={form.phone}
            onChange={(e) => update('phone', toLocalPhoneDigits(e.target.value, DIAL_CODE))}
            aria-invalid={errors.phone ? true : undefined}
            className={inputClass(!!errors.phone)}
          />
        </div>
        {fieldError('phone')}
      </div>

      <div>
        <label htmlFor="edit-role" className={labelClass}>
          {tx('role')}
        </label>
        <SelectField
          id="edit-role"
          value={form.role === 'A2C Bank Agent' ? 'Bank Agent' : 'Bank Helpdesk'}
          onChange={(value) => update('role', value === 'Bank Agent' ? 'A2C Bank Agent' : 'A2C Bank Helpdesk')}
          options={['Bank Agent', 'Bank Helpdesk']}
          placeholder={tx('selectRole')}
        />
      </div>

      <div className="space-y-4">
        <LocationSelects
          value={place}
          onChange={(next) => {
            setPlace((prev) => ({ ...prev, ...next }));
            setPlaceChanged(true);
            setErrors((prev) => ({ ...prev, woreda: '' }));
          }}
          onAreaIdChange={handleAreaId}
          maxLevel="woreda"
          required={form.role === 'A2C Bank Agent' ? { region: true, zone: true, woreda: true } : {}}
          errors={{ woreda: errors.woreda }}
        />
      </div>

      <p className="text-xs text-gray-500">
        {tx('emailGenderAndLanguageCanOnlyBe')}
      </p>

      <div className="-mx-6 px-6 pt-4 flex justify-end gap-3 border-t border-gray-200">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          {tx('cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-sm font-semibold text-white bg-brand-green hover:bg-brand-green-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-w-[120px]"
        >
          {saving ? tx('saving') : tx('save')}
        </button>
      </div>
    </form>
  );
}

/** View and edit one team member. Mounted only while open. */
export function EditMemberModal({ email, memberId, onClose, onSaved }: EditMemberModalProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [member, setMember] = useState<TeamMemberDetail | null>(null);
  const containerRef = useModalA11y<HTMLDivElement>(true, onClose);

  useEffect(() => {
    let active = true;
    teamService
      .getMember(email, memberId)
      .then((res) => active && setMember(res.data))
      .catch((err) => {
        if (!active) return;
        toast.error(known((err instanceof Error && err.message) || 'Failed to load team member'));
        onClose();
      });
    return () => {
      active = false;
    };
  }, [email, memberId, onClose, known]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-member-title"
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-gray-50/50 px-6 py-4">
          <div className="min-w-0">
            <h3 id="edit-member-title" className="font-bold text-gray-900">
              {tx('teamMember')}
            </h3>
            <p className="truncate text-xs text-gray-500" title={[email, member?.staff_id].filter(Boolean).join(' · ')}>
              {[email, member?.staff_id].filter(Boolean).join(' · ')}
            </p>
          </div>
          <button onClick={onClose} aria-label={tx('close')} className="shrink-0 text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {member ? (
          <EditMemberForm member={member} onClose={onClose} onSaved={onSaved} />
        ) : (
          <p className="p-6 text-center text-sm text-gray-500">{tx('loadingAlt')}</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
