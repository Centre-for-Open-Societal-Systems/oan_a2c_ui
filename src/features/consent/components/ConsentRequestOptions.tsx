import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { SelectField } from '@/components/ui/SelectField';
// eslint-disable-next-line boundaries/dependencies -- reuses the shared magic-header PDF validator rather than duplicating a weaker check here
import { PdfValidationError, validateAndEncodePdf } from '@/features/seller/utils/pdf-validation';
import { toast } from '@/lib/toast';
import { Calendar, Eye, FileText, Folder, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AllowedDataField,
  ConsentReason,
  consentService,
  type ConsentRequestOptionsPayload,
} from '../api/consent.service';
import { groupScopeFields } from '../utils/groupScopeFields';

export interface ConsentEvidence {
  filename: string;
  content_base64: string;
}

interface ConsentRequestOptionsProps {
  isFarmer: boolean;
  evidence?: ConsentEvidence | undefined;
  onEvidenceChange: (evidence: ConsentEvidence | undefined) => void;
  onSelectionChange?: (selection: ConsentRequestOptionsPayload) => void;
  onMetadataStatusChange?: (status: { isReady: boolean }) => void;
}

const REQUIRED_IDENTITY_SCOPE_PATTERNS = [
  'personal_details',
  'given_name',
  'first_name',
  'uin',
  'fayda',
  'national_id',
];

function isRequiredIdentityField(field: AllowedDataField): boolean {
  const scope = (field.name.includes('.') ? field.name.split('.').slice(1).join('.') : field.name)
    .trim()
    .toLowerCase();
  return REQUIRED_IDENTITY_SCOPE_PATTERNS.some((pattern) => scope.includes(pattern));
}

const VALIDITY_PRESETS = [
  { labelKey: 'month1' as const, value: 1 },
  { labelKey: 'month3' as const, value: 3 },
  { labelKey: 'month6' as const, value: 6 },
  { labelKey: 'year1' as const, value: 12 },
];

function parseIsoDurationMonths(duration?: string | null): number | null {
  if (!duration) return null;
  const match = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?$/i.exec(duration.trim());
  if (!match) return null;
  const years = Number(match[1] ?? 0);
  const months = Number(match[2] ?? 0);
  const days = Number(match[3] ?? 0);
  const totalMonths = years * 12 + months + Math.floor(days / 30);
  return totalMonths > 0 ? totalMonths : null;
}

/**
 * Step 1 consent selection showcase (purpose, type, data scopes, validity) and
 * optional signed consent PDF upload shown before the OTP is requested.
 */
export function ConsentRequestOptions({
  isFarmer,
  evidence,
  onEvidenceChange,
  onSelectionChange,
  onMetadataStatusChange,
}: ConsentRequestOptionsProps) {
  const tc = useTranslations('consent');
  const known = useKnownText();
  const [consentReasons, setConsentReasons] = useState<ConsentReason[]>([]);
  const [allowedFieldsList, setAllowedFieldsList] = useState<AllowedDataField[]>([]);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState<boolean>(true);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const [consentType, setConsentType] = useState<'specific' | 'baseline'>('specific');
  const [selectedReasonId, setSelectedReasonId] = useState<number | undefined>(undefined);
  const [selectedDuration, setSelectedDuration] = useState<number | undefined>(undefined);
  const [selectedFieldIds, setSelectedFieldIds] = useState<number[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const onSelectionChangeRef = useRef(onSelectionChange);
  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  });
  const [consentFile, setConsentFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const onMetadataStatusChangeRef = useRef(onMetadataStatusChange);
  useEffect(() => {
    onMetadataStatusChangeRef.current = onMetadataStatusChange;
  });

  useEffect(() => {
    onMetadataStatusChangeRef.current?.({ isReady: !isLoadingMetadata && !metadataError });
  }, [isLoadingMetadata, metadataError]);

  useEffect(() => {
    let active = true;
    const fetchMetadata = async () => {
      try {
        setIsLoadingMetadata(true);
        setMetadataError(null);
        onMetadataStatusChangeRef.current?.({ isReady: false });
        const [reasons, fields] = await Promise.all([
          consentService.get_consent_reasons(),
          consentService.get_consent_allowed_fields(),
        ]);
        if (!active) return;
        setConsentReasons(reasons);
        setAllowedFieldsList(fields);
        const initialReason = reasons.length === 1 ? reasons[0] : undefined;
        setSelectedReasonId(initialReason?.id);
        const initialVisibleFields = initialReason
          ? fields.filter(
              (f) =>
                !f.allowed_purposes ||
                f.allowed_purposes.length === 0 ||
                f.allowed_purposes.includes(initialReason.name),
            )
          : fields;
        const initialRequiredFieldIds = initialVisibleFields
          .filter(isRequiredIdentityField)
          .map((f) => f.id);
        setSelectedFieldIds(initialRequiredFieldIds);
        const initialLimits = initialVisibleFields
          .map((f) => parseIsoDurationMonths(f.max_validity_duration))
          .filter((m): m is number => m !== null);
        const initialMaxMonths = initialLimits.length > 0 ? Math.min(...initialLimits) : null;
        const initialPresets =
          initialMaxMonths === null
            ? VALIDITY_PRESETS
            : VALIDITY_PRESETS.filter((p) => p.value <= initialMaxMonths);
        const initialDuration =
          initialPresets.length === 0
            ? undefined
            : initialPresets[initialPresets.length - 1]!.value;
        setSelectedDuration(initialDuration);
        onSelectionChangeRef.current?.({
          consent_type: 'specific',
          consent_reason_id: initialReason?.id,
          validity_months: initialDuration,
          allowed_data_field_ids:
            initialVisibleFields.length === 0 ? undefined : initialRequiredFieldIds,
        });
        onMetadataStatusChangeRef.current?.({ isReady: true });
      } catch {
        if (active) {
          setMetadataError('Could not load consent options.');
          onMetadataStatusChangeRef.current?.({ isReady: false });
        }
      } finally {
        if (active) {
          setIsLoadingMetadata(false);
        }
      }
    };
    fetchMetadata();
    return () => {
      active = false;
    };
  }, [retryNonce]);

  const displayedFile = evidence ? consentFile : null;

  const selectedReasonName = useMemo(
    () => consentReasons.find((r) => r.id === selectedReasonId)?.name,
    [consentReasons, selectedReasonId],
  );

  const visibleFields = useMemo(() => {
    if (!selectedReasonName) return allowedFieldsList;
    return allowedFieldsList.filter(
      (f) =>
        !f.allowed_purposes ||
        f.allowed_purposes.length === 0 ||
        f.allowed_purposes.includes(selectedReasonName),
    );
  }, [allowedFieldsList, selectedReasonName]);

  const maxValidityMonths = useMemo(() => {
    const limits = visibleFields
      .map((f) => parseIsoDurationMonths(f.max_validity_duration))
      .filter((m): m is number => m !== null);
    return limits.length > 0 ? Math.min(...limits) : null;
  }, [visibleFields]);

  const availableValidityPresets = useMemo(
    () =>
      maxValidityMonths === null
        ? VALIDITY_PRESETS
        : VALIDITY_PRESETS.filter((p) => p.value <= maxValidityMonths),
    [maxValidityMonths],
  );

  const effectiveDuration = useMemo(() => {
    if (availableValidityPresets.length === 0) return undefined;
    if (
      selectedDuration !== undefined &&
      availableValidityPresets.some((p) => p.value === selectedDuration)
    ) {
      return selectedDuration;
    }
    return availableValidityPresets[availableValidityPresets.length - 1]!.value;
  }, [availableValidityPresets, selectedDuration]);

  useEffect(() => {
    const visibleIds = new Set(visibleFields.map((f) => f.id));
    const scopedFieldIds = selectedFieldIds.filter((id) => visibleIds.has(id));
    onSelectionChangeRef.current?.({
      consent_type: consentType,
      consent_reason_id: selectedReasonId,
      validity_months: effectiveDuration,
      allowed_data_field_ids:
        consentType === 'baseline' || visibleFields.length === 0
          ? undefined
          : scopedFieldIds,
    });
  }, [consentType, selectedReasonId, effectiveDuration, selectedFieldIds, visibleFields]);

  useEffect(() => {
    if (displayedFile) {
      const url = URL.createObjectURL(displayedFile);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [displayedFile]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { filename, filedata } = await validateAndEncodePdf(file);
      setConsentFile(file);
      setFileError(null);
      onEvidenceChange({ filename, content_base64: filedata });
    } catch (err) {
      const errorMsg =
        err instanceof PdfValidationError ? err.message : 'Failed to validate the selected PDF file.';
      setFileError(errorMsg);
      toast.error(known(errorMsg));
      setConsentFile(null);
      onEvidenceChange(undefined);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveConsentFile = () => {
    setConsentFile(null);
    setFileError(null);
    onEvidenceChange(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleToggleField = (fieldId: number) => {
    if (consentType === 'baseline') return;
    const field = visibleFields.find((f) => f.id === fieldId);
    if (field && isRequiredIdentityField(field)) return;
    setSelectedFieldIds((prev) =>
      prev.includes(fieldId) ? prev.filter((id) => id !== fieldId) : [...prev, fieldId],
    );
  };

  const handleToggleAllFields = () => {
    if (consentType === 'baseline') return;
    const allIds = visibleFields.map((f) => f.id);
    const requiredIds = visibleFields.filter(isRequiredIdentityField).map((f) => f.id);
    const allSelected = allIds.length > 0 && allIds.every((id) => selectedFieldIds.includes(id));
    setSelectedFieldIds(allSelected ? requiredIds : allIds);
  };

  const handleReasonChange = (reasonId: number) => {
    setSelectedReasonId(reasonId);
    const reasonName = consentReasons.find((r) => r.id === reasonId)?.name;
    const nextVisible = reasonName
      ? allowedFieldsList.filter(
          (f) =>
            !f.allowed_purposes ||
            f.allowed_purposes.length === 0 ||
            f.allowed_purposes.includes(reasonName),
        )
      : allowedFieldsList;
    setSelectedFieldIds(nextVisible.filter(isRequiredIdentityField).map((f) => f.id));
  };

  const isFieldDisabled = consentType === 'baseline';
  const displayedFieldIds = isFieldDisabled ? visibleFields.map((f) => f.id) : selectedFieldIds;
  const areAllFieldsSelected =
    visibleFields.length > 0 && visibleFields.every((f) => displayedFieldIds.includes(f.id));
  const scopeGroups = groupScopeFields(visibleFields);

  return (
    <div className="flex flex-col gap-4 w-full pt-2 border-t border-line">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-[14px] font-semibold text-ink">{tc('selection')}</h3>
        <p className="text-[12.5px] text-muted">
          {isFarmer
            ? tc('reviewFarmer')
            : tc('reviewAgent')}
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 w-full">
        {/* Left Column: Reason & Consent Type */}
        <div className="flex flex-col gap-3">
          {isLoadingMetadata ? (
            <div className="flex items-center gap-2 py-4 text-sm text-ink-soft">
              <Loader2 className="animate-spin text-brand-green" size={18} />
              <span>{tc('loadingOptions')}</span>
            </div>
          ) : metadataError ? (
            <div className="flex items-center justify-between gap-3 text-xs text-muted bg-surface-soft border border-line rounded-lg px-3 py-2">
              <span>{known(metadataError)}</span>
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="font-semibold text-brand-green hover:underline shrink-0"
              >
                {tc('retry')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13.5px] font-semibold text-ink-mid flex items-center gap-1.5">
                  <Sparkles size={14} className="text-brand-green" />
                  {tc('reason')}
                </label>
                <div className="relative z-40">
                  <SelectField
                    options={consentReasons.map((r) => ({
                      label: r.name + (r.description && r.description !== r.name ? ` — ${r.description}` : ''),
                      value: String(r.id),
                    }))}
                    value={selectedReasonId ? String(selectedReasonId) : ''}
                    onChange={(val) => handleReasonChange(Number(val))}
                    placeholder={tc('selectReason')}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[13.5px] font-semibold text-ink-mid">{tc('type')}</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConsentType('specific')}
                    className={`flex flex-col items-start p-2.5 rounded-lg border text-left transition-all ${
                      consentType === 'specific'
                        ? 'border-brand-green bg-brand-wash ring-1 ring-brand-green'
                        : 'border-line bg-white hover:bg-gray-50'
                    }`}
                  >
                    <span className="font-semibold text-[13px] text-ink">{tc('specific')}</span>
                    <span className="text-[11px] text-muted mt-0.5 leading-4">
                      {tc('specificHint')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConsentType('baseline')}
                    className={`flex flex-col items-start p-2.5 rounded-lg border text-left transition-all ${
                      consentType === 'baseline'
                        ? 'border-brand-green bg-brand-wash ring-1 ring-brand-green'
                        : 'border-line bg-white hover:bg-gray-50'
                    }`}
                  >
                    <span className="font-semibold text-[13px] text-ink">{tc('baseline')}</span>
                    <span className="text-[11px] text-muted mt-0.5 leading-4">
                      {tc('baselineHint')}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Optional Signed Consent Form PDF (independent of metadata) */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="consent-form-upload"
            className="text-[13.5px] font-semibold text-ink-mid flex items-center gap-1.5"
          >
            <Upload size={14} className="text-muted" />
            {tc('signedForm')}{' '}
            <span className="text-[12px] font-normal text-muted">{tc('optional')}</span>
          </label>
          <div className="flex-1 flex flex-col justify-center p-3 bg-surface-soft border border-line rounded-lg">
            {displayedFile || evidence ? (
              <div className="flex items-center justify-between bg-white border border-line rounded-md p-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex justify-center items-center w-8 h-8 bg-danger-wash rounded-md shrink-0">
                    <FileText size={15} className="text-icon-red" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-xs sm:text-sm text-ink truncate max-w-[170px] sm:max-w-[200px]">
                      {displayedFile?.name || evidence?.filename}
                    </p>
                    {displayedFile && (
                      <p className="text-[11px] text-muted">
                        {(displayedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center p-1.5 border border-line rounded-md hover:bg-gray-50 text-gray-600"
                    >
                      <Eye size={14} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleRemoveConsentFile}
                    aria-label={tc('removePdf')}
                    className="flex items-center justify-center p-1.5 border border-red-200 text-red-600 rounded-md hover:bg-red-50"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="flex flex-col items-center justify-center p-3 border border-dashed border-line-strong hover:border-brand-green rounded-lg bg-white hover:bg-gray-50 transition-all cursor-pointer min-h-[100px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2"
              >
                <div className="flex justify-center items-center w-9 h-9 bg-gray-50 rounded-full shadow-[0px_1px_2px_rgba(0,0,0,0.05)] mb-1.5">
                  <Folder size={16} className="text-subtle fill-current" />
                </div>
                <span className="font-medium text-xs text-center text-ink">
                  {tc('uploadPdf')}
                </span>
                <input
                  id="consent-form-upload"
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,application/pdf"
                  className="hidden"
                />
              </div>
            )}
          </div>
          {fileError && <p className="text-xs text-red-600">{known(fileError)}</p>}
        </div>
      </div>

      {!isLoadingMetadata && !metadataError && (
        <>

          {/* Allowed Data Fields */}
          {scopeGroups.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-ink-mid">
                  {tc('permittedData')}
                </span>
                {!isFieldDisabled && (
                  <button
                    type="button"
                    onClick={handleToggleAllFields}
                    className="text-xs font-semibold text-brand-green hover:underline"
                  >
                    {areAllFieldsSelected ? tc('deselectAll') : tc('selectAll')}
                  </button>
                )}
              </div>
              <div className="bg-surface-soft border border-line rounded-lg p-3.5 space-y-3">
                {scopeGroups.map((group) => (
                  <div key={group.key} className="space-y-1.5">
                    <h4 className="text-[11px] font-bold text-muted uppercase tracking-wide">
                      {known(group.title)}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                      {group.fields.map(({ field, label }) => {
                        const required = isRequiredIdentityField(field);
                        const checked = required || displayedFieldIds.includes(field.id);
                        const disabled = isFieldDisabled || required;
                        return (
                          <label
                            key={field.id}
                            className={`flex items-center gap-2 p-1.5 rounded text-[12.5px] font-medium text-ink-mid ${
                              disabled ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer hover:bg-white'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabled}
                              onChange={() => handleToggleField(field.id)}
                              className="rounded border-gray-300 text-brand-green focus:ring-brand-green"
                            />
                            <span className="min-w-0 break-words" title={field.name}>
                              {known(label)}
                              {required && (
                                <span className="ml-1 text-[10px] font-semibold text-muted">
                                  {tc('required')}
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Consent Validity Duration */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13.5px] font-semibold text-ink-mid flex items-center gap-1.5">
              <Calendar size={14} className="text-muted" />
              {tc('validity')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {availableValidityPresets.map((preset) => {
                const isActive = effectiveDuration === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setSelectedDuration(preset.value)}
                    className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md border transition-all flex items-center justify-center ${
                      isActive
                        ? 'border-brand-green bg-brand-wash text-brand-green-dark ring-1 ring-brand-green'
                        : 'border-line-strong bg-white text-ink-mid hover:bg-gray-50'
                    }`}
                  >
                    {tc(preset.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
