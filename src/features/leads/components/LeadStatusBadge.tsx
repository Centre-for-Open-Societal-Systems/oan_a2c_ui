import { cn } from '@/lib/utils';
import React from 'react';

import { STATUS_STYLE_MAP, type StatusStyle } from '@/features/leads/constants/leads.constants';

const BADGE_BASE = "inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold select-none";
const DOT_BASE = "h-2 w-2 shrink-0 rounded-full";

const UNKNOWN_STYLE: StatusStyle = {
  badgeClass: "bg-gray-100 text-gray-600 border border-gray-200",
  dotClass: "bg-gray-400",
};

interface LeadStatusBadgeProps {
  readonly status: string;
  /** Shown instead of the status name; the colour still follows the status. */
  readonly label?: string | null | undefined;
}

// Matched ignoring case, so a multi-word status like "Assigned to Bank Agent" keeps its colour.
const styleFor = (status: string): StatusStyle => {
  const wanted = (status || '').toLowerCase();
  const key = Object.keys(STATUS_STYLE_MAP).find((k) => k.toLowerCase() === wanted);
  return (key && STATUS_STYLE_MAP[key]) || UNKNOWN_STYLE;
};

export function LeadStatusBadge({ status, label }: LeadStatusBadgeProps): React.JSX.Element {
  const style = styleFor(status);

  return (
    <span className={cn(BADGE_BASE, style.badgeClass)}>
      <span className={cn(DOT_BASE, style.dotClass)} />
      {label || status || 'Unknown'}
    </span>
  );
}

