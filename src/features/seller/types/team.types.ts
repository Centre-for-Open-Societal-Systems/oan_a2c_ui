// Bank Admins can add Bank Agents and Bank Helpdesk — the backend rejects any
// other role with a 400. Promoting someone to Bank Admin is a platform-admin
// action (onboarding.update_user), not something this form can do.
export interface InviteTeamMemberPayload {
  email: string;
  full_name: string;
  role: 'A2C Bank Agent' | 'A2C Bank Helpdesk';
  // The registry takes the father's and grandfather's names too, and a Bank Agent's
  // woreda (an area id). The member sets their own password from the registry's mail.
  middle_name: string;
  last_name: string;
  woreda?: string;
  // Mandatory for a Bank Agent (A2C-565). phone_number is the full number with its
  // dial code, as the profile screen sends it.
  phone_number: string;
  gender: string;
  language: string;
}

export interface UpdateUserProfilePayload {
  email: string;
  full_name?: string;
  role?: 'A2C Bank Admin' | 'A2C Bank Agent';
}

// Consolidated user update: `email` identifies the person; send only the fields
// that change. `member_id` picks one of several registry records with that email.
export interface UpdateUserPayload {
  email: string;
  member_id?: string;
  // A name change carries all three names.
  full_name?: string;
  middle_name?: string;
  last_name?: string;
  phone_number?: string;
  role?: 'A2C Bank Admin' | 'A2C Bank Agent' | 'A2C Bank Helpdesk';
  // An area id.
  woreda?: string;
  enabled?: boolean;
}

export interface TeamMemberDetail {
  member_id: string;
  staff_id: string | null;
  email: string;
  role: string;
  enabled: number;
  full_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  phone_number: string | null;
  gender: string | null;
  language: string | null;
  woreda: string | null;
  region_name: string | null;
  zone_name: string | null;
  woreda_name: string | null;
}
