'use client';

import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import { SelectField } from '@/components/ui/SelectField';
import { teamService } from '@/features/seller/api/team.service';
import { inviteMemberErrors, inviteMemberFormSchema } from '@/features/seller/schemas/inviteMember.schema';
import { generateTemporaryPassword } from '@/features/seller/utils/team.utils';
import { useModalA11y } from '@/hooks/useModalA11y';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';
import { extractFieldErrors } from '@/lib/api/fetchApi';
import { GENDER_OPTIONS, LANGUAGE_OPTIONS } from '@/lib/profileOptions';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { toLocalPhoneDigits } from '@/lib/validation/phone';
import { RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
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
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-500 dark:text-red-400">
      {message}
    </p>
  );
}

/** Mounted only while open, so every field starts empty each time. */
export function InviteMemberModal({ onClose, onInvited }: InviteMemberModalProps) {
  const phoneCountries = usePhoneCountries();
  const [form, setForm] = useState(() => ({
    full_name: '',
    email: '',
    gender: '',
    language: '',
    // The temporary password is minted here rather than typed: it is the credential
    // that gets emailed to the invitee, and the field below is read-only.
    password: generateTemporaryPassword(),
  }));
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
    const parsed = inviteMemberFormSchema.safeParse({ ...form, phone, role: 'A2C Bank Agent' });
    if (!parsed.success) {
      setErrors(inviteMemberErrors(parsed.error));
      return;
    }

    setInviting(true);
    setErrors({});
    try {
      const res = await teamService.inviteTeamMember(parsed.data);
      toast.success(extractMessage(res) || 'Team member invited successfully');
      onInvited();
      onClose();
    } catch (err) {
      setErrors(extractFieldErrors(err));
      toast.error((err instanceof Error && err.message) || 'Failed to invite team member');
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
          <h3 id="invite-member-title" className="font-bold text-gray-900">Invite Team Member</h3>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-6">
          <div>
            <label htmlFor="invite-full-name" className={labelClass}>
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="invite-full-name"
              type="text"
              required
              value={form.full_name}
              onChange={(e) => update('full_name', e.target.value)}
              placeholder="e.g. John Doe"
              aria-invalid={errors.full_name ? true : undefined}
              aria-describedby={describedBy('full_name', 'invite-full-name-error')}
              className={inputClass(!!errors.full_name)}
            />
            <FieldError id="invite-full-name-error" message={errors.full_name} />
          </div>

          <div>
            <label htmlFor="invite-email" className={labelClass}>
              Email Address <span className="text-red-500">*</span>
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
              Phone Number <span className="text-red-500">*</span>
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
                placeholder="Enter phone number"
                aria-invalid={errors.phone_number ? true : undefined}
                aria-describedby={describedBy('phone_number', 'invite-phone-error')}
                className={inputClass(!!errors.phone_number)}
              />
            </div>
            <FieldError id="invite-phone-error" message={errors.phone_number} />
          </div>

          <div>
            <label htmlFor="invite-gender" className={labelClass}>
              Gender <span className="text-red-500">*</span>
            </label>
            <SelectField
              id="invite-gender"
              value={form.gender}
              error={errors.gender || undefined}
              onChange={(value) => update('gender', value)}
              options={GENDER_OPTIONS}
              placeholder="Select Gender"
            />
          </div>

          <div>
            <label htmlFor="invite-language" className={labelClass}>
              Language <span className="text-red-500">*</span>
            </label>
            <SelectField
              id="invite-language"
              value={form.language}
              error={errors.language || undefined}
              onChange={(value) => update('language', value)}
              options={LANGUAGE_OPTIONS}
              placeholder="Select Language"
            />
          </div>

          <div>
            <label htmlFor="invite-role" className={labelClass}>Role</label>
            <select
              id="invite-role"
              value="A2C Bank Agent"
              disabled
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-500 cursor-not-allowed focus:outline-none"
            >
              <option value="A2C Bank Agent">A2C Bank Agent</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">Currently only Bank Agent invitations are supported.</p>
          </div>

          {/* Generated once when the dialog opens and not editable: the value is
              emailed to the new member, so an admin-typed password would only
              create a credential nobody delivered. A member who never receives
              it goes through the reset action instead of a retyped invite. */}
          <div>
            <label htmlFor="invite-temp-password" className={labelClass}>Temporary Password</label>
            <div className="flex gap-2">
              <input
                id="invite-temp-password"
                type="text"
                readOnly
                value={form.password}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={cn('invite-temp-password-hint', describedBy('password', 'invite-temp-password-error'))}
                className={cn(inputClass(!!errors.password), 'cursor-default bg-gray-50 font-mono text-gray-700')}
              />
              <button
                type="button"
                onClick={() => update('password', generateTemporaryPassword())}
                className="flex shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white px-3 py-2 text-gray-600 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-500/20"
                title="Regenerate password"
                aria-label="Regenerate temporary password"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p id="invite-temp-password-hint" className="mt-1 text-xs text-gray-500">
              Generated automatically and emailed to the member. They must set their own password
              the first time they sign in.
            </p>
            <FieldError id="invite-temp-password-error" message={errors.password} />
          </div>

          <div className="-mx-6 px-6 pt-4 flex justify-end gap-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <span className="font-semibold">Cancel</span>
            </button>
            <button
              type="submit"
              disabled={inviting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#16A34A] hover:bg-[#15803d] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[120px]"
            >
              <span className="font-semibold">{inviting ? 'Sending Invite...' : 'Send Invite'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
