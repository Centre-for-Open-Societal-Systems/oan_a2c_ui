'use client';
import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { useCan } from '@/features/auth/hooks/useCan';
import { selectBankName, selectOfficerName, setUserImage } from '@/features/auth/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { X, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { getUserProfile, type UserProfileResponse } from '@/features/auth/api/authApi';
import { toast } from '@/lib/toast';
import { logger } from '@/lib/logger';
import { toProxiedFileUrl } from '@/lib/utils';
import { splitPhoneNumber } from '@/lib/validation/phone';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  role?: string;
}

export function ProfileModal({ isOpen, onClose, role = 'Admin' }: ProfileModalProps) {
  const known = useKnownText();
  const tf = useTranslations('farmer');
  const phoneCountries = usePhoneCountries();
  const dispatch = useAppDispatch();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    phoneCountryCode: '+251',
    phoneLocalDigits: '',
    language: 'English',
    gender: '',
  });

  const fallbackOfficerName = useAppSelector(selectOfficerName) || 'User';
  const fallbackOrganization = useAppSelector(selectBankName) || 'Organization';
  // Staff read farmer profiles too; a farmer is who reads theirs and no leads.
  const canReadFarmerProfile = useCan('A2C Farmer Profile', 'read');
  const canReadLeads = useCan('A2C Lead', 'read');
  const isFarmer = canReadFarmerProfile && !canReadLeads;
  // A Bank Admin account stands for an organisation, not a person: no Gender.
  const isBankAdmin = useCan('A2C Participating Bank', 'write');
  const phoneCountryFlagUrl = phoneCountries.find((c) => c.code === formData.phoneCountryCode)?.flagUrl;

  // A locked field looks locked the way this modal already locks one -- the
  // Account Information fields below have always rendered like this.
  const lockedFieldBaseClass = 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600';
  const lockedFieldClass = `${lockedFieldBaseClass} truncate`;
  // A long value (an org name, a full name) wraps instead of hiding behind an
  // ellipsis — the avatar subtitle just above already shows the same
  // organization name in full this way, so the field below it should match
  // rather than clip what the subtitle already proves fits on the screen.
  const lockedWrapFieldClass = `${lockedFieldBaseClass} break-words whitespace-normal`;

  /** A stored value, or an honest admission that there isn't one. */
  const displayValue = (value: string) => value || known('Not provided');

  const officerName = profile?.personal_information.full_name || formData.full_name || fallbackOfficerName;
  const organization = profile?.account_information.organization || fallbackOrganization;

  const loadProfile = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await getUserProfile();
      setProfile(data);
      const { countryCode, localDigits } = splitPhoneNumber(data.personal_information.phone_number || '');
      setFormData({
        full_name: data.personal_information.full_name || '',
        phoneCountryCode: countryCode,
        phoneLocalDigits: localDigits,
        language: data.personal_information.language || 'English',
        gender: data.personal_information.gender || '',
      });
      if (data.personal_information.user_image) {
        dispatch(setUserImage(data.personal_information.user_image));
      }
    } catch (error) {
      logger.error('getUserProfile failed', { error });
      toast.error(known('Failed to load profile'));
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, known]);

  useEffect(() => {
    if (isOpen) {
      // Signals loading immediately when the fetch starts, not just once it resolves.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadProfile();
    }
  }, [isOpen, loadProfile]);

  const initials = officerName.trim().split(/\s+/).filter(Boolean)
    .map(p => p[0]?.toUpperCase())
    .slice(0, 2)
    .join('') || 'U';

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-[#FAFAFA] rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col relative animate-in fade-in zoom-in duration-200">

        {/* Header */}
        <div className="px-8 py-6 border-b border-gray-200 bg-white rounded-t-xl flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{tf('settingsAndProfile')}</h2>
            <p className="text-sm text-gray-500 mt-1">
              {tf('manageYourPersonalDetailsOrganizationProfileAnd')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-8 space-y-6 overflow-y-auto">

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-[#16A34A] animate-spin mb-4" />
              <p className="text-gray-500 text-sm">{tf('loadingProfile')}</p>
            </div>
          ) : (
            <>
              {/* Personal Information Section */}
              <section className="bg-white rounded-xl border border-gray-200 shadow-sm">
                <div className="p-6 pb-5 border-b border-gray-200">
                  <h3 className="text-lg font-bold text-gray-800">{tf('personalInformation')}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {isFarmer
                      ? known('These details come from the farmer registry and cannot be changed here.')
                      : known('These details come from your account and cannot be changed here.')}
                  </p>
                </div>

                <div className="flex flex-col md:flex-row gap-8 p-6 pt-6">
                  {/* Avatar Column. A fixed width (not just a min-width) plus
                      shrink-0 keeps this column from ballooning to fit an
                      unbroken run of text below (an org name with no spaces,
                      e.g. test data) -- that used to inflate this column's
                      intrinsic width and squeeze the form column beside it
                      down to almost nothing. 200px (not a spacing-scale
                      token) matches the 96px avatar circle's own padding
                      and the subtitle's wrap width below it. */}
                  <div className="flex flex-col items-center justify-center w-full md:w-[200px] md:shrink-0">
                    {profile?.personal_information.user_image ? (
                      <div className="relative w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-sm">
                        <Image
                          src={toProxiedFileUrl(profile.personal_information.user_image)!}
                          alt={tf('profile')}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-[#F59E0B] flex items-center justify-center text-white text-3xl font-bold shadow-sm">
                        {initials}
                      </div>
                    )}
                    <h4 className="mt-4 font-bold text-gray-900 text-center break-words max-w-full">{officerName}</h4>
                    <p className="text-xs text-gray-500 mt-1 text-center break-words max-w-full">
                      {known(profile?.account_information.user_role || role)} &middot; {organization}
                    </p>
                  </div>

                  {/* Form Column. Plain disabled inputs rather than disabled selects: a
                      greyed-out dropdown still reads as a control that is temporarily
                      unavailable, and an unset one would show "Select Gender" - a prompt
                      to fill in a form that is not being offered. */}
                  <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                    <div className="min-w-0">
                      {/* htmlFor only associates a label with a labellable element
                          (input, textarea, select, ...) -- a read-only div needs
                          aria-labelledby instead, which Testing Library's
                          getByLabelText and screen readers both honor. No
                          role="textbox": that role implies an editable,
                          focusable widget, which this non-interactive div
                          (no tabIndex) is not -- it's just labelled text. */}
                      <label id="profile-full-name-label" className="block text-sm font-medium text-gray-900 mb-1.5">
                        {tf('fullName')}
                      </label>
                      <div
                        aria-labelledby="profile-full-name-label"
                        className={lockedWrapFieldClass}
                      >
                        {displayValue(formData.full_name)}
                      </div>
                    </div>
                    {!isBankAdmin && (
                      <div>
                        <label htmlFor="profile-gender" className="block text-sm font-medium text-gray-900 mb-1.5">
                          {tf('gender')}
                        </label>
                        <input
                          id="profile-gender"
                          type="text"
                          value={displayValue(formData.gender)}
                          disabled
                          className={lockedFieldClass}
                        />
                      </div>
                    )}
                    <div>
                      <label htmlFor="profile-phone" className="block text-sm font-medium text-gray-900 mb-1.5">
                        {tf('phoneNumber')}
                      </label>
                      <div className="flex gap-2">
                        <div
                          aria-hidden="true"
                          className="flex items-center gap-2 w-[110px] shrink-0 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600"
                        >
                          {phoneCountryFlagUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={phoneCountryFlagUrl} alt="" width={20} height={16} className="w-5 h-4 rounded-sm object-cover" />
                          )}
                          <span>{formData.phoneCountryCode}</span>
                        </div>
                        <input
                          id="profile-phone"
                          type="tel"
                          value={displayValue(formData.phoneLocalDigits)}
                          disabled
                          className={lockedFieldClass}
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="profile-language" className="block text-sm font-medium text-gray-900 mb-1.5">
                        {tf('language')}
                      </label>
                      <input
                        id="profile-language"
                        type="text"
                        value={displayValue(formData.language)}
                        disabled
                        className={lockedFieldClass}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Account Information Section */}
              <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h3 className="text-lg font-bold text-gray-800 mb-6">{tf('accountInformation')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="min-w-0">
                    <label id="profile-user-role-label" className="block text-sm font-medium text-gray-900 mb-1.5">{tf('userRole')}</label>
                    {/* A wrapping div, not a truncated input with a title tooltip:
                        a title is only reachable by hovering with a mouse, so a
                        keyboard or touch user could never see a clipped value. */}
                    <div aria-labelledby="profile-user-role-label" className={lockedWrapFieldClass}>
                      {known(profile?.account_information.user_role || role)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label id="profile-organization-label" className="block text-sm font-medium text-gray-900 mb-1.5">{tf('organization')}</label>
                    <div
                      aria-labelledby="profile-organization-label"
                      className={lockedWrapFieldClass}
                    >
                      {profile?.account_information.organization || organization}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label id="profile-email-label" className="block text-sm font-medium text-gray-900 mb-1.5">{tf('emailId')}</label>
                    {/* The address the account was registered with; an account that signed
                        up with a phone number only has none. Wraps rather than
                        truncates+titles for the same reason as User Role above. */}
                    <div aria-labelledby="profile-email-label" className={lockedWrapFieldClass}>
                      {profile?.personal_information.email_address || '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label id="profile-member-since-label" className="block text-sm font-medium text-gray-900 mb-1.5">{tf('memberSince')}</label>
                    <div aria-labelledby="profile-member-since-label" className={lockedWrapFieldClass}>
                      {profile?.account_information.member_since || 'N/A'}
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

        </div>
      </div>
    </div>,
    document.body
  );
}
