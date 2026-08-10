import { create } from 'zustand';
import { Meeting, Notification, TeamMember } from '../types';

interface MeetingState {
  meetings: Meeting[];
  notifications: Notification[];
  teamMembers: TeamMember[];
  unreadCount: number;
  wsConnected: boolean;

  setMeetings: (meetings: Meeting[]) => void;
  addMeeting: (meeting: Meeting) => void;
  updateMeeting: (id: string, updates: Partial<Meeting>) => void;
  removeMeeting: (id: string) => void;

  setNotifications: (notifications: Notification[]) => void;
  addNotification: (notification: Notification) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;

  setTeamMembers: (members: TeamMember[]) => void;
  setWsConnected: (connected: boolean) => void;
}

export const useMeetingStore = create<MeetingState>((set) => ({
  meetings: [],
  notifications: [],
  teamMembers: [],
  unreadCount: 0,
  wsConnected: false,

  setMeetings: (meetings) => set({ meetings }),
  addMeeting: (meeting) =>
    set((state) => ({ meetings: [meeting, ...state.meetings] })),
  updateMeeting: (id, updates) =>
    set((state) => ({
      meetings: state.meetings.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    })),
  removeMeeting: (id) =>
    set((state) => ({ meetings: state.meetings.filter((m) => m.id !== id) })),

  setNotifications: (notifications) =>
    set({
      notifications,
      unreadCount: notifications.filter((n) => !n.is_read).length,
    }),
  addNotification: (notification) =>
    set((state) => ({
      notifications: [notification, ...state.notifications],
      unreadCount: state.unreadCount + (notification.is_read ? 0 : 1),
    })),
  markRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      ),
      unreadCount: Math.max(0, state.unreadCount - 1),
    })),
  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
      unreadCount: 0,
    })),

  setTeamMembers: (teamMembers) => set({ teamMembers }),
  setWsConnected: (wsConnected) => set({ wsConnected }),
}));
