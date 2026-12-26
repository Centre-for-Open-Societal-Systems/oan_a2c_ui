'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { formatDateTime } from '@/lib/format/dateTime';
import { maskSensitiveId } from '@/lib/utils';
import type { RegistryView, RegistryViewTable } from '@/types/registry-view';
import { Database, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function formatRegistryValue(value: string): string {
  if (ISO_DATETIME_RE.test(value)) return formatDateTime(value);
  const dateMatch = ISO_DATE_RE.exec(value);
  if (dateMatch) {
    const [, y, m, d] = dateMatch;
    const parsed = new Date(Number(y), Number(m) - 1, Number(d));
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  }
  return value;
}

type RegistryDataViewProps = {
  view: RegistryView | null | undefined;
  // Card chrome is left to the caller where the view sits inside an existing card.
  bare?: boolean;
  title?: string;
};

// Renders everything the farmer registries returned, as the backend's registry_view
// lists it. Used by the loan form, the farmer profile and the application summary,
// so a scope added to the consent shows on all three without a UI change.
export function RegistryDataView({ view, bare = false, title = 'Registry Data' }: RegistryDataViewProps) {
  const tx = useTranslations('app');
  const known = useKnownText();
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setRevealed((prev) => ({ ...prev, [key]: !prev[key] }));

  const registries = view?.registries ?? [];
  if (registries.length === 0) return null;

  const shown = (id: string, value: string, sensitive: boolean) =>
    sensitive && !revealed[id] ? maskSensitiveId(value) : formatRegistryValue(value);

  const body = (
    <div className="space-y-8">
      {registries.map((registry) => (
        <section key={registry.code} className="space-y-6">
          <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
            <Database size={16} className="text-[#16335A] shrink-0" />
            <h3 className="text-sm font-bold text-gray-900">{known(registry.title)}</h3>
          </div>

          {registry.registers.map((register, regIdx) => (
            <div key={`${registry.code}-${regIdx}`} className="space-y-6">
              {register.sections.map((section) => (
                <div key={section.key}>
                  <h4 className="mb-3 text-[13px] font-semibold text-[#16335A] uppercase tracking-wide">
                    {known(section.title)}
                  </h4>
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                    {section.fields.map((field) => {
                      const id = `${registry.code}.${section.key}.${field.key}`;
                      return (
                        <div key={id} className="min-w-0">
                          <dt className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1 break-words">
                            {known(field.label)}
                          </dt>
                          <dd className="flex items-start gap-2 text-[15px] font-medium text-gray-900 break-words [overflow-wrap:anywhere]">
                            <span className="min-w-0 [overflow-wrap:anywhere]">{shown(id, field.value, field.sensitive)}</span>
                            {field.sensitive && (
                              <button
                                type="button"
                                onClick={() => toggle(id)}
                                className="mt-0.5 shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
                                aria-label={revealed[id] ? tx('hideField', { field: field.label }) : tx('revealField', { field: field.label })}
                              >
                                {revealed[id] ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            )}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ))}

              {register.tables.map((table) => (
                <RegistryTable
                  key={`${registry.code}-${table.key}`}
                  idPrefix={`${registry.code}.${table.key}`}
                  table={table}
                  shown={shown}
                />
              ))}
            </div>
          ))}
        </section>
      ))}
    </div>
  );

  if (bare) return body;
  return (
    <div className="rounded-xl bg-white p-4 sm:p-6 border border-[#F1F3F4] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)]">
      <h2 className="mb-6 text-sm font-bold text-gray-900 border-b border-gray-200 pb-4">{known(title)}</h2>
      {body}
    </div>
  );
}

function RegistryTable({
  idPrefix,
  table,
  shown,
}: {
  idPrefix: string;
  table: RegistryViewTable;
  shown: (id: string, value: string, sensitive: boolean) => string;
}) {
  const known = useKnownText();
  return (
    <div>
      <h4 className="mb-3 text-[13px] font-semibold text-[#16335A] uppercase tracking-wide">
        {known(table.title)} <span className="text-gray-400 normal-case font-medium">({table.rows.length})</span>
      </h4>
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="min-w-full text-left text-[13px]">
          <thead className="bg-gray-50">
            <tr>
              {table.columns.map((col) => (
                <th key={col.key} scope="col" className="px-3 py-2 font-semibold text-gray-600 whitespace-nowrap">
                  {known(col.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {table.rows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                {table.columns.map((col) => {
                  const value = row[col.key] ?? '';
                  return (
                    <td
                      key={col.key}
                      // Short values (an age, a date, a code) stay on one line; long text may wrap.
                      className={`px-3 py-2 text-gray-900 align-top ${value.length <= 24 ? 'whitespace-nowrap' : 'break-words [overflow-wrap:anywhere]'}`}
                    >
                      {value ? shown(`${idPrefix}.${rowIdx}.${col.key}`, value, col.sensitive) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
