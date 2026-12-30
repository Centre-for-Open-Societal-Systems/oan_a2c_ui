export interface StatusConfig {
  dot: string;
  badge: string;
}


export interface StatusStyle {
  badgeClass: string;
  dotClass: string;
}

export const STATUS_STYLE_MAP: Record<string, StatusStyle> = {
  Active: {
    badgeClass: "bg-green-50 text-brand-green-dark border border-brand-green-dark/25",
    dotClass: "bg-green-500"
  },
  Verified: {
    badgeClass: "bg-teal-50 text-icon-cyan border border-icon-cyan/25",
    dotClass: "bg-teal-500"
  },
  "Assigned to Bank Agent": {
    badgeClass: "bg-indigo-50 text-icon-violet border border-icon-violet/25",
    dotClass: "bg-indigo-600"
  },
  "Assigned to Development Agent": {
    badgeClass: "bg-indigo-50 text-icon-violet border border-icon-violet/25",
    dotClass: "bg-indigo-600"
  },
  Rejected: {
    badgeClass: "bg-red-50 text-icon-red border border-icon-red/25",
    dotClass: "bg-red-500"
  },
  Duplicate: {
    badgeClass: "bg-gold-wash text-icon-gold border border-icon-gold/25",
    dotClass: "bg-icon-gold"
  },
  Unknown: {
    badgeClass: "bg-gray-100 text-icon-slate border border-icon-slate/25",
    dotClass: "bg-gray-400"
  }
};

/** The colours for a status, matched ignoring case; undefined when the status has none. */
export const statusStyleFor = (status: string | null | undefined): StatusStyle | undefined => {
  const wanted = (status || '').toLowerCase();
  const key = Object.keys(STATUS_STYLE_MAP).find((k) => k.toLowerCase() === wanted);
  return key ? STATUS_STYLE_MAP[key] : undefined;
};

/** A status spelled as the style map has it (ACTIVE -> Active); any other status as sent. */
export const statusDisplayName = (status: string | null | undefined): string => {
  const wanted = (status || '').trim().toLowerCase();
  return Object.keys(STATUS_STYLE_MAP).find((k) => k.toLowerCase() === wanted) ?? (status || '').trim();
};

/** The backend's two "assigned" statuses, spelled exactly as it sends them. */
export const ASSIGNED_LEAD_STATUSES = ['Assigned to Bank Agent', 'Assigned to Development Agent'] as const;

export const STATUS_OPTS = ['All', 'Active', 'Verified', ...ASSIGNED_LEAD_STATUSES, 'Rejected'] as const;

export const DATE_OPTS = ['All Time', 'Last 7 Days', 'Last 30 Days', 'This Month'] as const;

export const PAGE_SIZE = 10;


// Fallback when the backend's status list is not loaded: one card per funnel status, in
// lifecycle order, plus the overall total. The live list (leadStatusesOptions) replaces it.
export const KPI_CARDS_LAYOUT = [
  { id: 'total', label: 'Overall Leads' },
  { id: 'active', label: 'Active' },
  { id: 'verified', label: 'Verified' },
  { id: 'assigned-bank', label: 'Assigned to Bank Agent' },
  { id: 'assigned-da', label: 'Assigned to Development Agent' },
  { id: 'rejected', label: 'Rejected' },
] as const;

export const LEAD_STATUS_MAP: Record<string, string[]> = {
  active: ['Active'],
  verified: ['Verified'],
  'assigned-bank': ['Assigned to Bank Agent'],
  'assigned-da': ['Assigned to Development Agent'],
  rejected: ['Rejected'],
};

const formatLocalDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const resolveDateFilter = (filterKey: string): { start?: string; end?: string } => {
  const now = new Date();
  
  switch (filterKey) {
    case 'Today': {
      const todayStr = formatLocalDate(now);
      return { start: todayStr, end: todayStr };
    }
    case 'Last 7 Days': {
      const past = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      return { start: formatLocalDate(past) };
    }
    case 'Last 30 Days': {
      const past = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
      return { start: formatLocalDate(past) };
    }
    case 'This Month': {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: formatLocalDate(firstDay) };
    }
    default:
      return {};
  }
};
