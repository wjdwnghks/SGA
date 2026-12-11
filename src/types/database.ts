export interface Profile {
  id: string;
  display_name: string;
  school_name: string;
  department: string;
  student_year: number;
  enrollment_status: string;
  verify_method: 'webmail' | 'student_id' | string | null;
  is_verified: boolean;
  avatar_url: string | null;
  tp_balance: number;
  trust_score: number;
  promise_rate: number;
  completed_count: number;
  avg_response_minutes: number;
  total_exchanged_value_krw: number;
  created_at: string;
}

export interface ProfileSkill {
  id: string;
  profile_id: string;
  skill_type: 'have' | 'want';
  skill_name: string;
  created_at: string;
}

export interface Talent {
  id: string;
  owner_id: string;
  category: string;
  title: string;
  level: string;
  wanted_talent: string | null;
  tp_price: number;
  estimated_hours: number;
  deliverable_count: number;
  revision_count: number;
  tp_only: boolean;
  available_times: string[];
  status: string;
  created_at: string;
  owner?: Profile;
}

export interface TalentSlot {
  id: string;
  talent_id: string;
  slot_at: string;
  capacity: number;
  booked_count: number;
}

export interface CampusStats {
  id: string;
  weekly_exchange_count: number;
  active_exchangers: number;
  updated_at: string;
}

export interface MatchRecommendation {
  id: string;
  profile_id: string;
  partner_id: string;
  match_rate: number;
  offer_skill: string;
  want_skill: string;
  want_hours: number;
  slots_left: number;
  badge_label: string | null;
  created_at: string;
  partner?: Profile;
}

export interface ExchangeRequest {
  id: string;
  talent_id: string;
  requester_id: string;
  owner_id: string;
  slot_id: string | null;
  exchange_type: 'direct' | 'tp' | string;
  tp_amount: number;
  status: string;
  meeting_method: string;
  scheduled_at: string | null;
  requester_done: boolean;
  owner_done: boolean;
  created_at: string;
  talent?: Talent;
  requester?: Profile;
  owner?: Profile;
}

export interface Message {
  id: string;
  exchange_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface ScopeChecklistItem {
  id: string;
  exchange_id: string;
  label: string;
  is_checked: boolean;
  sort_order: number;
}

export interface PortfolioItem {
  id: string;
  profile_id: string;
  talent_id: string | null;
  title: string;
  image_url: string | null;
  link_url: string | null;
  created_at: string;
}

export interface Review {
  id: string;
  exchange_id: string;
  reviewer_id: string;
  reviewee_id: string;
  comment: string;
  tags: string[];
  created_at: string;
  reviewer?: Profile;
}

export type TabKey = 'home' | 'matching' | 'enroll' | 'chat' | 'my';
export type ScreenRoute =
  | { name: 'tab'; tab: TabKey }
  | { name: 'onboarding' }
  | { name: 'details'; talentId: string };
