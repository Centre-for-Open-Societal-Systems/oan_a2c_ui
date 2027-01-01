import { logger } from '@/lib/logger';
import type { RegistryView } from '@/types/registry-view';
import { z } from 'zod';
import { EMAIL_MAX_LENGTH, EMAIL_TOO_LONG_ERROR } from '@/lib/validation/email';
import { validatePersonName } from '@/lib/validation/personName';
import { KNOWN_COUNTRY_CODES, PHONE_NUMBER_ERROR, isValidLocalPhone } from '@/lib/validation/phone';

// Consent requests follow the Consent Manager's own path:
//   POST /v1/consent/requests                   open the request; the farmer is sent an OTP
//   POST /v1/consent/requests/{id}/verify-otp   the OTP approves the consent
//   POST /v1/consent/requests/{id}/resend-otp
//   POST /v1/consent/requests/{id}/farmer-data  fetch the registry data under the consent
//   GET  /v1/consent/requests/{id}

// consent.create_consent_request / resend_consent_otp
export const consentOtpSentResponseSchema = z.object({
  consent_request: z.string(),
  transaction_id: z.string(),
  masked_phone: z.string().nullable().optional(),
  otp_expires_at: z.string().nullable().optional(),
  otp_attempts_left: z.number().int().nullable().optional(),
  otp_sends_left: z.number().int().nullable().optional(),
});
export type ConsentOtpSentResponse = z.infer<typeof consentOtpSentResponseSchema>;

// consent.verify_consent_otp
export const verifyOtpResponseSchema = z.object({
  lead_id: z.string().nullable().optional(),
  consent_request: z.string(),
  transaction_id: z.string(),
  openg2p_consent_id: z.union([z.number(), z.string()]).nullable().optional(),
  status: z.string(),
  validity_from: z.string().nullable().optional(),
  validity_to: z.string().nullable().optional(),
});
export type VerifyOtpResponse = z.infer<typeof verifyOtpResponseSchema>;

// consent.fetch_consent_farmer_data
export const fetchFarmerDataResponseSchema = z.object({
  lead_id: z.string().nullable().optional(),
  consent_request: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  lead_status: z.string().nullable().optional(),
  is_terminal: z.boolean().nullable().optional(),
  duplicate_of: z.string().nullable().optional(),
  warning: z.string().nullable().optional(),
  openg2p_consent_id: z.union([z.number(), z.string()]).nullable().optional(),
  consent_receipt: z.string().nullable().optional(),
  data_fetched_at: z.string().nullable().optional(),
  farmer_preview: z.record(z.string(), z.unknown()).nullable().optional(),
}).nullable().optional();
export type FetchFarmerDataResponse = z.infer<typeof fetchFarmerDataResponseSchema>;

// consent.get_consent_request
export const consentRequestSchema = z.object({
  consent_request: z.string(),
  status: z.string(),
  next_step: z.enum(['verify_otp', 'fetch_farmer_data']).nullable().optional(),
  lead_id: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  data_scopes: z.array(z.string()).default([]),
  openg2p_consent_id: z.union([z.number(), z.string()]).nullable().optional(),
  validity_from: z.string().nullable().optional(),
  validity_to: z.string().nullable().optional(),
  otp_verified_at: z.string().nullable().optional(),
  data_fetched_at: z.string().nullable().optional(),
  consent_receipt: z.string().nullable().optional(),
});
export type ConsentRequest = z.infer<typeof consentRequestSchema>;

export const loanApplicationStatusSchema = z
  .string()
  .nullish()
  .transform((val) => (val && val.trim() ? val : 'Unknown'));

// 4. loan_applications.get_full_profile
export const loanApplicationFullSchema = z.object({
  application_id: z.string(),
  external_id: z.string().nullish(),
  lead_id: z.string().nullable().optional(),
  status: loanApplicationStatusSchema,
  stage_id: z.string().nullable().optional(),
  is_terminal: z.boolean().optional(),
  allowed_stages: z.array(z.object({
    stage_id: z.string(),
    label: z.string(),
    archetype_state: z.string(),
    sequence: z.number().nullable().optional(),
    description: z.string().nullable().optional(),
  })).optional(),
  creation: z.string().nullable().optional(),
  farmer_profile: z.string().nullish().transform(val => val ?? undefined),
  phone_number: z.string().nullish().transform(val => val ?? ''),
  location: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  farmer_id: z.string().nullable().optional(),
  consent_id: z.string().nullable().optional(),
  loan_type: z.string().nullish().transform(val => val ?? undefined),
  loan_amount: z.number().nullable().optional(),
  profile_data: z.record(z.string(), z.unknown()).nullish(),
  loan_product: z.string().nullish().transform(val => val ?? undefined),
  loan_product_name: z.string().nullish().transform(val => val ?? undefined),
  tenure_months: z.number().nullable().optional(),
  loan_reason: z.string().nullish().transform(val => val ?? ''),
  loan_officer: z.string().nullish().transform(val => val ?? undefined),
  loan_officer_name: z.string().nullish().transform(val => val ?? undefined),
  first_name: z.string().nullish().transform(val => val ?? undefined),
  last_name: z.string().nullish().transform(val => val ?? undefined),
  father_name: z.string().nullable().optional(),
  date_of_birth: z.string().nullable().optional(),
  gender: z.string().nullish().transform(val => val ?? undefined),
  marital_status: z.string().nullish().transform(val => val ?? undefined),
  education_level: z.string().nullish().transform(val => val ?? undefined),
  national_id: z.string().nullable().optional(),
  woreda: z.string().nullable().optional(),
  kebele: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  duration: z.string().nullable().optional(),
  primary_crops: z.string().nullable().optional(),
  crop_variety: z.string().nullable().optional(),
  farmland_size_hectares: z.union([z.number(), z.string()]).nullable().optional(),
  expected_yield: z.union([z.number(), z.string()]).nullable().optional(),
  bank_account_no: z.string().nullable().optional(),
  ifsc_code: z.string().nullable().optional(),
  bank_name: z.string().nullable().optional(),
  account_holder: z.string().nullable().optional(),
  id_type: z.string().nullable().optional(),
  id_number: z.string().nullable().optional(),
  language: z.string().nullable().optional(),
  land_size: z.union([z.number(), z.string()]).nullable().optional(),
  farm_id: z.string().nullable().optional(),
  farm_polygon: z.string().nullable().optional(),
  land_acreage: z.union([z.number(), z.string()]).nullable().optional(),
  farm_land_number: z.string().nullable().optional(),
  size_of_family: z.union([z.number(), z.string()]).nullable().optional(),
  number_of_children: z.union([z.number(), z.string()]).nullable().optional(),
  no_of_females_family: z.union([z.number(), z.string()]).nullable().optional(),
  no_of_males_family: z.union([z.number(), z.string()]).nullable().optional(),
  family_member_owns_land_independently: z.union([z.boolean(), z.number(), z.string()]).nullable().optional(),
  source_of_income: z.string().nullable().optional(),
  total_farmland_size_as_landowner: z.union([z.number(), z.string()]).nullable().optional(),
  total_farmland_size_as_crop_sharing: z.union([z.number(), z.string()]).nullable().optional(),
  total_farmland_size_as_rented: z.union([z.number(), z.string()]).nullable().optional(),
  certification_id: z.string().nullable().optional(),
  certification_photo_url: z.string().nullable().optional(),
  land_ownership_status: z.string().nullable().optional(),
  soil_fertility_minerals: z.string().nullable().optional(),
  moisture_levels: z.string().nullable().optional(),
  internal_notes: z.array(z.object({
    author: z.string().nullable().optional(),
    message: z.string().nullish().transform(val => val ?? ''),
    timestamp: z.string().nullable().optional(),
  })).nullable().optional(),
  // Everything the farmer registries returned, as the backend lists it for display.
  // Checked only for shape at the top: its contents are open-ended by design.
  registry_view: z.custom<RegistryView>(
    (val) => typeof val === 'object' && val !== null && Array.isArray((val as RegistryView).registries),
  ).nullable().optional(),
});
export type LoanApplicationFull = z.infer<typeof loanApplicationFullSchema>;

export const loanApplicationSummarySchema = z.object({
  application_id: z.string(),
  external_id: z.string().nullish(),
  /**
   * The owning bank's name for the step the application has reached. Tenant free
   * text, resolved by the backend — not an archetype and not a fixed set, so the
   * client renders it rather than mapping it. Falls back to 'Unknown' when omitted
   * or null (e.g. during backend stage migrations).
   */
  status: loanApplicationStatusSchema,
  stage_id: z.string().nullable().optional(),
  // `get_all_loans` sends `step`; the farmer's `list_applications` rows do not,
  // so it cannot be required without failing every farmer-side parse.
  step: z.number().nullish().transform((val) => val ?? undefined),
  lead_id: z.string().nullable().optional(),
  loan_amount: z.number().nullable().optional(),
  loan_type: z.string().nullish().transform((val) => val ?? undefined),
  loan_product: z.string().nullish().transform((val) => val ?? undefined),
  loan_product_name: z.string().nullish().transform((val) => val ?? undefined),
  tenure_months: z.number().nullable().optional(),
  // Location is the three hierarchy fields, not one `location` string. `location`
  // was declared here and defaulted to '' — the endpoint selected a column that
  // does not exist on the doctype, Frappe dropped it from the SELECT silently, and
  // the default turned the missing field into a blank cell on every row.
  region: z.string().nullish().transform((val) => val ?? undefined),
  woreda: z.string().nullish().transform((val) => val ?? undefined),
  kebele: z.string().nullish().transform((val) => val ?? undefined),
  phone_number: z.string().nullish().transform((val) => val ?? ''),
  creation: z.string(),
  submitted_at: z.string().nullable().optional(),
  first_name: z.string().nullish().transform((val) => val ?? undefined),
  last_name: z.string().nullish().transform((val) => val ?? undefined),
  bank: z.string().nullish().transform((val) => val ?? undefined),
  // Stage placement, resolved server-side against the owning bank's pipeline.
  // `sequence` orders the stages; the two booleans are what tells a caller
  // whether a row is finished, and whether it finished well — the only honest
  // way to bucket a bank-defined label the client has never seen before.
  sequence: z.number().nullable().optional(),
  is_terminal: z.boolean().nullish().transform((val) => val ?? false),
  is_successful: z.boolean().nullish().transform((val) => val ?? false),
  stage: z.string().nullable().optional(),
  archetype_state: z.string().nullable().optional(),
});
export type LoanApplicationSummary = z.infer<typeof loanApplicationSummarySchema>;

/**
 * `farmer.applications.list_applications` / `get_application`.
 *
 * The same row as `loanApplicationSummarySchema` — same status semantics, same
 * stage placement fields — plus the four the farmer's own views need and the
 * bank list has no use for. Extended rather than redeclared so the two endpoints
 * cannot drift: a field added to the summary is a field the farmer list gets too.
 */
export const farmerLoanApplicationSchema = loanApplicationSummarySchema.extend({
  requested_amount: z.number().nullable().optional(),
  // GET /v1/applications/{id} only: whether the consent saved on a draft still
  // stands. false means run consent again before submitting.
  consent_verified: z.boolean().optional(),
  loan_product: z.string().nullable().optional(),
  loan_product_name: z.string().nullable().optional(),
  bank: z.string().nullable().optional(),
  loan_reason: z.string().nullish().transform((val) => val ?? undefined),
  // Snapshotted from the product at creation time. Null for applications made
  // before the snapshot existed — the card shows a placeholder rather than
  // inventing a rate, so null is kept rather than defaulted.
  interest_rate: z.number().nullable().optional(),
  tenure_months: z.number().nullable().optional(),
});
export type FarmerLoanApplication = z.infer<typeof farmerLoanApplicationSchema>;

/**
 * `loan_applications.get_loan_metadata` — the caller-scoped list of statuses the
 * signed-in user can actually see and filter on.
 *
 * This is the role-agnostic counterpart to `seller.loan_stages.get_stages`:
 * that endpoint is restricted to bank roles holding a bank binding, so a
 * Development Agent or a farmer calling it gets 403. `get_loan_metadata`
 * resolves per role instead — a Bank Agent sees its own bank's stages, a farmer
 * the stages of the banks they applied to, a Dev Agent / admin the union.
 */
export const loanStatusMetaSchema = z.object({
  status: z.string(),
  stage_id: z.string().nullable().optional(),
  sequence: z.number().nullable().optional(),
  is_terminal: z.boolean().nullish().transform((val) => val ?? false),
  is_successful: z.boolean().nullish().transform((val) => val ?? false),
});
export type LoanStatusMeta = z.infer<typeof loanStatusMetaSchema>;

export const loanMetadataSchema = z.object({
  statuses: z.array(loanStatusMetaSchema),
});
export type LoanMetadata = z.infer<typeof loanMetadataSchema>;

// 6. leads.add_lead_credit_info / get_lead_credit_infos
export const creditInfoApiSchema = z.object({
  name: z.string(),
  loan_type: z.string(),
  loan_amount: z.number(),
  purpose_message: z.string().optional(),
  // The A2C Loan Product id; null on entries made before products were required.
  loan_product: z.string().nullish(),
  created_by: z.string().optional(),
  creation: z.string().optional(),
});
export type CreditInfoAPI = z.infer<typeof creditInfoApiSchema>;

export const addCreditInfoResponseSchema = z.object({
  credit_info_id: z.string(),
});
export type AddCreditInfoResponse = z.infer<typeof addCreditInfoResponseSchema>;

// 7. auth.get_me
// `bank` is only populated for users with the "Bank Agent" role and the backend
// contract documents it only for `login` (not get_me) — so accept missing OR
// null rather than throwing on a valid response that omits it.
export const rawUserResponseSchema = z.object({
  email: z.string(),
  full_name: z.string(),
  /** The key of the login card pressed; null when none is recorded. */
  login_key: z.string().nullish(),
  permissions: z.array(z.string()).nullish(),
  bank: z.string().nullish(),
  bank_id: z.string().nullish(),
  bank_code: z.string().nullish(),
  bank_name: z.string().nullish(),
  bank_status: z.enum(['In Review', 'Active', 'Suspended']).nullish(),
  // Farmers only: the Fayda ID the backend holds for them (A2C-563).
  fayda_id: z.string().nullish(),
});
export type RawUserResponse = z.infer<typeof rawUserResponseSchema>;

/**
 * Validates data against a given Zod schema.
 * Logs contract violations with rich context for debugging and Sentry tracking,
 * then throws a clean, user-friendly validation error.
 */
export function validateResponse<T>(schema: z.ZodType<T>, data: unknown, endpointName: string): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const formattedIssues = result.error.issues.map(({ path, code, message }) => ({
      path: path.join('.'),
      code,
      message,
    }));
    // Log only the failing field paths + messages — never `data` itself, which
    // for endpoints like get_full_profile carries PII (national_id, etc.).
    logger.error(
      `[API Contract Violation] Endpoint: ${endpointName} - Issues: ${JSON.stringify(formattedIssues)}`,
      {
        issues: formattedIssues,
      }
    );
    throw new Error(`Data format error in response from ${endpointName}. Please try again later.`);
  }
  return result.data;
}

// ==========================================
// Seller Feature API Schemas
// ==========================================

export const loanProductSummarySchema = z.object({
  name: z.string(),
  product_name: z.string(),
  slug: z.string().nullable().optional(),
  status: z.enum(['Active', 'Archived', 'Pending Approval', 'Rejected']),
  min_interest_rate: z.number(),
  max_interest_rate: z.number().nullable().optional(),
  min_amount: z.number().nullable().optional(),
  max_amount: z.number(),
  tenure_months: z.number(),
  creation: z.string().nullable().optional(),
  categories: z.array(z.string()).nullish().transform((val) => val ?? []),
  applications_count: z.number().nullish().transform((val) => val ?? 0),
  // `list_products` has always sent these three; they were absent here, so zod
  // stripped them and the bank's cards had no banner image to show. Declared now
  // that the bank renders the same ProductCard as the farmer catalogue. Optional
  // rather than required: a product created before an image field existed carries
  // none, and `bank_name` is resolved from a separate lookup that can miss.
  image: z.string().nullable().optional(),
  bank: z.string().nullable().optional(),
  bank_name: z.string().nullable().optional(),
});
export type LoanProductSummary = z.infer<typeof loanProductSummarySchema>;

export const loanProductDetailSchema = loanProductSummarySchema.extend({
  description: z.string().nullable().optional(),
  image: z.string().nullable().optional(),
  bank: z.string().nullable().optional(),
  modified: z.string().nullable().optional(),
  product_meta: z.array(z.object({ meta_key: z.string(), meta_value: z.string() })).default([]),
  categories: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  attributes: z.record(z.string(), z.array(z.string())).default({}),
});
export type LoanProductDetail = z.infer<typeof loanProductDetailSchema>;

export const sellerDashboardStatsSchema = z.object({
  total_products: z.number(),
  active_products: z.number(),
  // Volume vs reach: one farmer with three applications is 3 and 1 respectively.
  // Optional because the backend omits application counters when the caller lacks
  // `A2C Loan Application:read`.
  total_applications: z.number().optional(),
  total_applicants: z.number().optional(),
  // Everything still awaiting the bank — the `In Transition` archetype, which
  // spans every stage a bank defines inside its own pipeline.
  pending_applications: z.number().optional(),
  pending_products: z.number().optional(),
  // Optional because the backend cannot honestly produce either one yet. The
  // `Rejected` archetype in docs/loan-status-workflow-plan.md was never built, so
  // approvals and rejections both land on `Completed` and are indistinguishable,
  // and no code path writes `approved_amount`. Requiring them here failed the
  // entire dashboard for two fields nothing renders.
  approved_applications: z.number().optional(),
  total_approved_amount: z.number().optional(),
});
export type SellerDashboardStats = z.infer<typeof sellerDashboardStatsSchema>;

export const taxonomyCategorySchema = z.object({
  term_id: z.string(),
  parent_category: z.string().nullable(),
  term_name: z.string().nullish().transform((val) => val ?? ''),
});
export type TaxonomyCategory = z.infer<typeof taxonomyCategorySchema>;

export const taxonomyTagSchema = z.object({
  term_id: z.string(),
  term_name: z.string().nullish().transform((val) => val ?? ''),
});
export type TaxonomyTag = z.infer<typeof taxonomyTagSchema>;

export const taxonomyAttributeSchema = z.object({
  term_id: z.string(),
  term_name: z.string().nullish().transform((val) => val ?? ''),
  slug: z.string().nullable().optional(),
});
export type TaxonomyAttribute = z.infer<typeof taxonomyAttributeSchema>;

export const teamUserSchema = z.object({
  /** False where the backend refuses changes to this member. */
  editable: z.boolean().optional(),
  name: z.string(),
  email: z.string(),
  first_name: z.string().nullable().optional(),
  enabled: z.union([z.literal(0), z.literal(1)]),
  role: z.string().nullable().optional(),
  last_active: z.string().nullable().optional(),
  staff_id: z.string().nullable().optional(),
  // A participant-registry record: `name` is its registry id.
  registry_managed: z.boolean().optional(),
});
export type TeamUser = z.infer<typeof teamUserSchema>;

// Mirrors validate_password_complexity in the backend (oan_a2c/api/utils.py).
// Every place a user picks their own password validates against this one schema,
// so the rule the UI enforces can't drift from the rule the server enforces.
export interface PasswordRule {
  /** Shown in the checklist under a password field. */
  label: string;
  /** Returned by validation when the rule is not met. */
  message: string;
  test: (value: string) => boolean;
}

/**
 * The password policy, written once.
 *
 * `PasswordRequirements` renders this list as the live checklist and
 * `strongPasswordSchema` below is built from the same entries, so what a person
 * is told to satisfy and what their password is actually checked against cannot
 * drift apart. They were previously two hand-maintained copies of the same four
 * rules in two files.
 */
export const PASSWORD_RULES: ReadonlyArray<PasswordRule> = [
  {
    label: 'At least 8 characters',
    message: 'Password must be between 8 and 64 characters long.',
    test: (value) => value.length >= 8 && value.length <= 64,
  },
  {
    label: 'A letter',
    message: 'Password must contain at least 1 letter.',
    test: (value) => /[A-Za-z]/.test(value),
  },
  {
    label: 'A number',
    message: 'Password must contain at least 1 number.',
    test: (value) => /\d/.test(value),
  },
  {
    label: 'A symbol',
    message: 'Password must contain at least 1 special character.',
    test: (value) => /[^A-Za-z0-9]/.test(value),
  },
];

// Rules are applied in order, so the first issue reported is the first unmet
// rule — which is what the forms surface.
export const strongPasswordSchema: z.ZodType<string> = PASSWORD_RULES.reduce<z.ZodType<string>>(
  (schema, rule) => schema.refine(rule.test, { message: rule.message }),
  z.string()
);

export const registerSellerSchema = z.object({
  email: z.string().email('Invalid email address format.').max(EMAIL_MAX_LENGTH, EMAIL_TOO_LONG_ERROR),
  // The shared person-name rule (2-100, letters only), as on the profile and invite forms.
  full_name: z.string().superRefine((value, ctx) => {
    const message = validatePersonName(value);
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  password: strongPasswordSchema,
  // Dial code + exactly 9 local digits. A defense-in-depth check on the combined
  // value, since the form validates the local part alone (isValidLocalPhone).
  phone_number: z.string().refine(
    (value) => KNOWN_COUNTRY_CODES.some((code) => value.startsWith(code) && isValidLocalPhone(value.slice(code.length), code)),
    PHONE_NUMBER_ERROR,
  ),
});
export type RegisterSellerSchemaPayload = z.infer<typeof registerSellerSchema>;

export const PASSWORDS_DO_NOT_MATCH_ERROR = 'Passwords do not match.';

/**
 * What the create-account form validates: the payload plus the second password
 * entry. `confirm_password` is form-only — parse the result with
 * `registerSellerSchema` to drop it before sending.
 */
export const registerSellerFormSchema = registerSellerSchema
  .extend({ confirm_password: z.string() })
  .refine((form) => form.password === form.confirm_password, {
    message: PASSWORDS_DO_NOT_MATCH_ERROR,
    path: ['confirm_password'],
  });

export const loanStageSchema = z.object({
  // Optional because `get_stages` does not send either: the owning bank is
  // reported once on the enclosing payload, not repeated per stage, and there is
  // no separate doc `name` in the response. Requiring them made every call throw
  // "Data format error" out of validateResponse, taking the whole stage list
  // with it — a stricter schema than the endpoint has ever satisfied.
  name: z.string().optional(),
  bank: z.string().optional(),
  stage_id: z.string(),
  label: z.string(),
  archetype_state: z.string(),
  sequence: z.number(),
  external_code: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  application_count: z.number().nullish().transform((val) => val ?? 0),
  creation: z.string().nullable().optional(),
  modified: z.string().nullable().optional(),
});
export type LoanStage = z.infer<typeof loanStageSchema>;

export const loanStagesDataSchema = z.object({
  bank: z.string().nullable().optional(),
  stages: z.array(loanStageSchema),
});
export type LoanStagesData = z.infer<typeof loanStagesDataSchema>;



