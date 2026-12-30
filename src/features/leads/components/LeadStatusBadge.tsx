import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import React from 'react';

import { statusDisplayName, statusStyleFor, type StatusStyle } from '@/features/leads/constants/leads.constants';

const BADGE_BASE = "inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold select-none";
const DOT_BASE = "h-2 w-2 shrink-0 rounded-full";

const UNKNOWN_STYLE: StatusStyle = {
  badgeClass: "bg-gray-100 text-icon-slate border border-icon-slate/25",
  dotClass: "bg-gray-400",
};

interface LeadStatusBadgeProps {
  readonly status: string;
  /** Shown instead of the status name; the colour still follows the status. */
  readonly label?: string | null | undefined;
}

export function LeadStatusBadge({ status, label }: LeadStatusBadgeProps): React.JSX.Element {
  const known = useKnownText();
  const tx = useTranslations('app');
  const style = statusStyleFor(status) ?? UNKNOWN_STYLE;

  return (
    <span className={cn(BADGE_BASE, style.badgeClass)}>
      <span className={cn(DOT_BASE, style.dotClass)} />
      {known(label || statusDisplayName(status)) || tx('unknown')}
    </span>
  );
}

