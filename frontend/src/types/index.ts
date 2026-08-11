export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  picture?: string;
  weight: number;
  is_active: boolean;
  is_mock: boolean;
  created_at: string;
}

export type UserRole =
  | 'client' | 'ceo' | 'manager' | 'lead'
  | 'senior' | 'employee' | 'intern';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  picture?: string;
  weight: number;
  avatar: string;
  color: string;
  is_mock: boolean;
  is_current_user?: boolean;
  has_calendar_access?: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  description?: string;
  status: MeetingStatus;
  start_time?: string;
  end_time?: string;
  duration_minutes: number;
  timezone: string;
  organizer_id: string;
  organizer_name?: string;
  meet_link?: string;
  ai_suggestion?: string;
  ai_alternatives?: AlternativeSlot[];
  reschedule_reason?: string;
  reschedule_count: number;
  participants: Participant[];
  created_at: string;
}

export type MeetingStatus =
  | 'draft' | 'scheduled' | 'confirmed'
  | 'cancelled' | 'completed' | 'rescheduled';

export interface Participant {
  id: string;
  user_id: string;
  email: string;
  name: string;
  role: UserRole;
  status: ParticipantStatus;
  is_mock: boolean;
  weight: number;
  responded_at?: string;
}

export type ParticipantStatus =
  | 'invited' | 'accepted' | 'declined' | 'tentative' | 'absent';

export interface AlternativeSlot {
  start: string;
  end: string;
  available?: string[];
  score?: number;
}

export interface ScheduleBlock {
  id: string;
  user_id: string;
  title: string;
  start_time: string;
  end_time: string;
  block_type: 'busy' | 'available' | 'tentative' | 'no_meeting';
  source: 'manual' | 'google_calendar' | 'mock';
  color?: string;
  created_at: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'meeting';
  is_read: boolean;
  meeting_id?: string;
  created_at: string;
}

export interface RescheduleDecision {
  should_reschedule: boolean;
  reason: string;
  absent_weight: number;
  threshold: number;
  new_suggested_time?: {
    start_time: string;
    end_time: string;
    score: number;
    reason: string;
  };
  email_draft?: string;
}

export interface AIScheduleResult {
  success: boolean;
  recommended_slot?: {
    start: string;
    end: string;
    available_participants: string[];
    busy_participants: string[];
    score: number;
  };
  alternatives?: AlternativeSlot[];
  explanation?: string;
  error?: string;
}

export const ROLE_WEIGHTS: Record<UserRole, number> = {
  client: 100,
  ceo: 95,
  manager: 80,
  lead: 60,
  senior: 40,
  employee: 20,
  intern: 10,
};

export const ROLE_COLORS: Record<UserRole, string> = {
  client: 'bg-purple-500/20 text-purple-300',
  ceo: 'bg-yellow-500/20 text-yellow-300',
  manager: 'bg-indigo-500/20 text-indigo-300',
  lead: 'bg-blue-500/20 text-blue-300',
  senior: 'bg-green-500/20 text-green-300',
  employee: 'bg-slate-500/20 text-slate-300',
  intern: 'bg-orange-500/20 text-orange-300',
};

export const STATUS_COLORS: Record<MeetingStatus, string> = {
  draft: 'bg-slate-500/20 text-slate-300',
  scheduled: 'bg-blue-500/20 text-blue-300',
  confirmed: 'bg-green-500/20 text-green-300',
  cancelled: 'bg-red-500/20 text-red-300',
  completed: 'bg-slate-600/20 text-slate-400',
  rescheduled: 'bg-yellow-500/20 text-yellow-300',
};
