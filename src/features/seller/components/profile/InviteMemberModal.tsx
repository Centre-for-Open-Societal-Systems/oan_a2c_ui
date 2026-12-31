'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import { SelectField } from '@/components/ui/SelectField';
import { teamService } from '@/features/seller/api/team.service';
import { inviteMemberErrors, inviteMemberFormSchema } from '@/features/seller/schemas/inviteMember.schema';
import { LocationSelects, type LocationValue } from '@/components/ui/LocationSelects';
import { useModalA11y } from '@/hooks/useModalA11y';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';
import { extractFieldErrors } from '@/lib/api/fetchApi';
import { GENDER_OPTIONS, LANGUAGE_OPTIONS } from '@/lib/profileOptions';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { toLocalPhoneDigits } from '@/lib/validation/phone';
import { X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';

interface InviteMemberModalProps {
  onClose: () => void;
  /** Called after a successful invite so the caller can refresh the team list. */
  onInvited: () => void;
}

// fetchApi unwraps one layer of the raw response (see fetchApi.ts), so depending
// on how a given endpoint's payload is shaped, the resolved value can land as
// either a plain string or an { message } / { data: { message } } object.
// Check all three rather than assuming one, so a real backend message never
// silently loses to the hardcoded fallback.
function extractMessage(res: unknown): string | undefined {
  if (typeof res === 'string') return res;
  if (res && typeof res === 'object') {
    const obj = res as { message?: unknown; data?: { message?: unknown } };
    if (typeof obj.data?.message === 'string') return obj.data.message;
    if (typeof obj.message === 'string') return obj.message;
  }
  return undefined;
}

const inputClass = (invalid: boolean) =>
  cn(
    'w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm transition-colors',
    'focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500',
    invalid && 'border-red-500 dark:border-red-400',
  );

const labelClass = 'block text-sm font-medium text-gray-900 mb-1.5';

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  const known = useKnownText();
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-500 dark:text-red-400">
      {known(message)}
    </p>
  );
}

/** Mounted only while open, so every field starts empty each time. */
export function InviteMemberModal({ onClose, onInvited }: InviteMemberModalProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const phoneCountries = usePhoneCountries();
  const [form, setForm] = useState(() => ({
    full_name: '',
    middle_name: '',
    last_name: '',
    email: '',
    gender: '',
    language: '',
    role: 'A2C Bank Agent',
  }));
  // The woreda a Bank Agent serves; the registry finds an agent for a lead by it.
  const [place, setPlace] = useState<LocationValue>({ region: '', zone: '', woreda: '', kebele: '' });
  const [areaId, setAreaId] = useState('');
  const handleAreaId = useCallback((id: string) => setAreaId(id), []);
  const [phone, setPhone] = useState({ countryCode: '+251', localDigits: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [inviting, setInviting] = useState(false);

  // Focus trap, Escape-to-close and scroll lock.
  const containerRef = useModalA11y<HTMLDivElement>(true, onClose);

  const clearError = (field: string) =>
    setErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));

  const update = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = inviteMemberFormSchema.safeParse({
      ...form,
      phone,
      woreda: place.woreda ? areaId : '',
    });
    if (!parsed.success) {
      setErrors(inviteMemberErrors(parsed.error));
      return;
    }

    setInviting(true);
    setErrors({});
    try {
      const { woreda, ...rest } = parsed.data;
      const res = await teamService.inviteTeamMember({ ...rest, ...(woreda ? { woreda } : {}) });
      toast.success(known(extractMessage(res) || 'Team member invited successfully'));
      onInvited();
      onClose();
    } catch (err) {
      setErrors(extractFieldErrors(err));
      toast.error(known((err instanceof Error && err.message) || 'Failed to invite team member'));
    } finally {
      setInviting(false);
    }
  };

  const describedBy = (field: string, id: string) => (errors[field] ? id : undefined);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-member-title"
        tabIndex={-1}
        // Capped to the viewport with the form scrolling inside, so the fields and
        // the buttons stay reachable on a short screen.
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-gray-50/50 px-6 py-4">
          <h3 id="invite-member-title" className="font-bold text-gray-900">{tx('inviteTeamMember')}</h3>
          <button onClick={onClose} aria-label={tx('close')} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-6">
          {([
            ['full_name', 'First Name', 'e.g. Hanna'],
            ['middle_name', "Father's Name", 'e.g. Girma'],
            ['last_name', "Grandfather's Name", 'e.g. Tesfaye'],
          ] as const).map(([field, label, placeholder]) => (
            <div key={field}>
              <label htmlFor={`invite-${field}`} className={labelClass}>
                {known(label)} <span className="text-red-500">*</span>
              </label>
              <input
                id={`invite-${field}`}
                type="text"
                required
                value={form[field]}
                onChange={(e) => update(field, e.target.value)}
                placeholder={known(placeholder)}
                aria-invalid={errors[field] ? true : undefined}
                aria-describedby={describedBy(field, `invite-${field}-error`)}
                className={inputClass(!!errors[field])}
              />
              <FieldError id={`invite-${field}-error`} message={errors[field]} />
            </div>
          ))}

          <div>
            <label htmlFor="invite-email" className={labelClass}>
              {tx('emailAddress')} <span className="text-red-500">*</span>
            </label>
            <input
              id="invite-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="john@coopbank.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy('email', 'invite-email-error')}
              className={inputClass(!!errors.email)}
            />
            <FieldError id="invite-email-error" message={errors.email} />
          </div>

          <div>
            <label htmlFor="invite-phone" className={labelClass}>
              {tx('phoneNumber')} <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <CountryCodeSelect
                value={phone.countryCode}
                onChange={(countryCode) => {
                  setPhone((prev) => ({
                    countryCode,
                    localDigits: toLocalPhoneDigits(prev.localDigits, countryCode),
                  }));
                  clearError('phone_number');
                }}
                options={phoneCountries}
                showChevron
                triggerClassName={cn(inputClass(false), 'flex w-28 shrink-0 cursor-pointer items-center justify-between gap-2')}
              />
              <input
                id="invite-phone"
                type="tel"
                inputMode="numeric"
                required
                value={phone.localDigits}
                onChange={(e) => {
                  const value = e.target.value;
                  setPhone((prev) => ({ ...prev, localDigits: toLocalPhoneDigits(value, prev.countryCode) }));
                  clearError('phone_number');
                }}
                placeholder={tx('enterPhoneNumber')}
                aria-invalid={errors.phone_number ? true : undefined}
                aria-describedby={describedBy('phone_number', 'invite-phone-error')}
                className={inputClass(!!errors.phone_number)}
              />
            </div>
            <FieldError id="invite-phone-error" message={errors.phone_number} />
          </div>

          <div>
            <label htmlFor="invite-gender" className={labelClass}>
              {tx('gender')} <span className="text-red-500">*</span>
            </label>
            <SelectField
              id="invite-gender"
              value={form.gender}
              error={errors.gender || undefined}
              onChange={(value) => update('gender', value)}
              options={GENDER_OPTIONS}
              placeholder={tx('selectGender')}
            />
          </div>

          <div>
            <label htmlFor="invite-language" className={labelClass}>
              {tx('language')} <span className="text-red-500">*</span>
            </label>
            <SelectField
              id="invite-language"
              value={form.language}
              error={errors.language || undefined}
              onChange={(value) => update('language', value)}
              options={LANGUAGE_OPTIONS}
              placeholder={tx('selectLanguage')}
            />
          </div>

          <div>
            <label htmlFor="invite-role" className={labelClass}>
              {tx('role')} <span className="text-red-500">*</span>
            </label>
            <SelectField
              id="invite-role"
              value={form.role === 'A2C Bank Agent' ? 'Bank Agent' : 'Bank Helpdesk'}
              onChange={(value) => update('role', value === 'Bank Agent' ? 'A2C Bank Agent' : 'A2C Bank Helpdesk')}
              options={['Bank Agent', 'Bank Helpdesk']}
              placeholder={tx('selectRole')}
            />
          </div>

          {/* A Bank Agent is found for a lead by the farmer's woreda. */}
          <div className="space-y-4">
            <LocationSelects
              value={place}
              onChange={(next) => {
                setPlace((prev) => ({ ...prev, ...next }));
                clearError('woreda');
              }}
              onAreaIdChange={handleAreaId}
              maxLevel="woreda"
              required={form.role === 'A2C Bank Agent' ? { region: true, zone: true, woreda: true } : {}}
              errors={{ woreda: errors.woreda }}
            />
          </div>

          <p className="text-xs text-gray-500">
            {tx('theRegistryEmailsTheMemberALink')}
          </p>

          <div className="-mx-6 px-6 pt-4 flex justify-end gap-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <span className="font-semibold">{tx('cancel')}</span>
            </button>
            <button
              type="submit"
              disabled={inviting}
              className="px-4 py-2 text-sm font-medium text-white bg-brand-green hover:bg-brand-green-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[120px]"
            >
              <span className="font-semibold">{inviting ? tx('sendingInvite') : tx('sendInvite')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
