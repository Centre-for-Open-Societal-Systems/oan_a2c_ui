import type { AllowedDataField } from '../api/consent.service';

export interface ScopeFieldGroup {
  key: string;
  title: string;
  fields: { field: AllowedDataField; label: string }[];
}

const OTHER_GROUP = 'OTHER';

// `farmer_personal_details` -> "Farmer personal details"; `FARMER_REGISTRY` -> "Farmer registry".
function humanize(value: string): string {
  const text = value.replace(/[_.]/g, ' ').trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Groups the consent scopes the policy allows by registry, keeping the policy's order.
 * `CROPSOWN_REGISTRY.crop_sown_details` goes under "Cropsown registry" as "Crop sown details";
 * a scope with no registry prefix (`farm_details`) goes under "Other scopes" as is.
 */
export function groupScopeFields(fields: AllowedDataField[]): ScopeFieldGroup[] {
  const groups = new Map<string, ScopeFieldGroup>();
  for (const field of fields) {
    const match = /^([A-Z][A-Z0-9_]*)\.(.+)$/.exec(field.name);
    const key = match?.[1] ?? OTHER_GROUP;
    const label = match?.[2] ? humanize(match[2]) : field.name;
    if (!groups.has(key)) {
      groups.set(key, { key, title: key === OTHER_GROUP ? 'Other scopes' : humanize(key), fields: [] });
    }
    groups.get(key)!.fields.push({ field, label });
  }
  // Registry groups first, the unprefixed scopes last.
  return [...groups.values()].sort((a, b) => Number(a.key === OTHER_GROUP) - Number(b.key === OTHER_GROUP));
}
