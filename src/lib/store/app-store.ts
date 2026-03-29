import { create } from 'zustand';
import type { User, Workspace, Channel, Message, DMChannel } from '@/types';

type AppState = {
  // Auth
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;

  // Workspace
  currentWorkspace: Workspace | null;
  workspaces: Workspace[];
  setCurrentWorkspace: (workspace: Workspace) => void;
  setWorkspaces: (workspaces: Workspace[]) => void;

  // Channels
  currentChannel: Channel | null;
  channels: Channel[];
  setCurrentChannel: (channel: Channel | null) => void;
  setChannels: (channels: Channel[]) => void;
  addChannel: (channel: Channel) => void;
  updateChannelUnread: (channelId: string, count: number) => void;

  // Messages
  messages: Record<string, Message[]>;
  setMessages: (channelId: string, messages: Message[]) => void;
  addMessage: (channelId: string, message: Message) => void;
  updateMessage: (channelId: string, message: Message) => void;
  deleteMessage: (channelId: string, messageId: string) => void;

  // DMs
  currentDMChannel: DMChannel | null;
  dmChannels: DMChannel[];
  setCurrentDMChannel: (dm: DMChannel | null) => void;
  setDMChannels: (dms: DMChannel[]) => void;

  // UI State
  threadMessage: Message | null;
  setThreadMessage: (msg: Message | null) => void;
  isMobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
};

export const useAppStore = create<AppState>((set) => ({
  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),

  currentWorkspace: null,
  workspaces: [],
  setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),
  setWorkspaces: (workspaces) => set({ workspaces }),

  currentChannel: null,
  channels: [],
  setCurrentChannel: (channel) => set({ currentChannel: channel }),
  setChannels: (channels) => set({ channels }),
  addChannel: (channel) =>
    set((state) => ({ channels: [...state.channels, channel] })),
  updateChannelUnread: (channelId, count) =>
    set((state) => ({
      channels: state.channels.map((c) =>
        c.id === channelId ? { ...c, unread_count: count } : c
      ),
    })),

  messages: {},
  setMessages: (channelId, messages) =>
    set((state) => ({ messages: { ...state.messages, [channelId]: messages } })),
  addMessage: (channelId, message) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [channelId]: [...(state.messages[channelId] || []), message],
      },
    })),
  updateMessage: (channelId, message) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [channelId]: (state.messages[channelId] || []).map((m) =>
          m.id === message.id ? message : m
        ),
      },
    })),
  deleteMessage: (channelId, messageId) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [channelId]: (state.messages[channelId] || []).filter(
          (m) => m.id !== messageId
        ),
      },
    })),

  currentDMChannel: null,
  dmChannels: [],
  setCurrentDMChannel: (dm) => set({ currentDMChannel: dm }),
  setDMChannels: (dms) => set({ dmChannels: dms }),

  threadMessage: null,
  setThreadMessage: (msg) => set({ threadMessage: msg }),
  isMobileSidebarOpen: false,
  setMobileSidebarOpen: (open) => set({ isMobileSidebarOpen: open }),
}));
