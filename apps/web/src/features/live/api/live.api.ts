import { apiClient } from '@/lib/api/client';
import type {
  CreateLiveSessionRequest,
  LiveHostState,
  LiveJoinResponse,
  LivePinLookupResponse,
  LivePlayerState,
  SubmitLiveAnswerResponse,
} from '../types/live.types';

export const liveApi = {
  createSession: async (data: CreateLiveSessionRequest): Promise<LiveHostState> => {
    const res = await apiClient.post<LiveHostState>('/live-sessions', data);
    return res.data;
  },

  lookupByPin: async (pinCode: string): Promise<LivePinLookupResponse> => {
    const res = await apiClient.get<LivePinLookupResponse>(
      `/live-sessions/pin/${encodeURIComponent(pinCode)}`,
    );
    return res.data;
  },

  joinByPin: async (
    pinCode: string,
    data: { displayName: string; userId?: string },
  ): Promise<LiveJoinResponse> => {
    const res = await apiClient.post<LiveJoinResponse>(
      `/live-sessions/pin/${encodeURIComponent(pinCode)}/join`,
      data,
    );
    return res.data;
  },

  getHostState: async (sessionId: string): Promise<LiveHostState> => {
    const res = await apiClient.get<LiveHostState>(`/live-sessions/${sessionId}/host`);
    return res.data;
  },

  startSession: async (sessionId: string): Promise<LiveHostState> => {
    const res = await apiClient.post<LiveHostState>(`/live-sessions/${sessionId}/start`);
    return res.data;
  },

  revealQuestion: async (sessionId: string): Promise<LiveHostState> => {
    const res = await apiClient.post<LiveHostState>(`/live-sessions/${sessionId}/reveal`);
    return res.data;
  },

  nextQuestion: async (sessionId: string): Promise<LiveHostState> => {
    const res = await apiClient.post<LiveHostState>(`/live-sessions/${sessionId}/next`);
    return res.data;
  },

  endSession: async (sessionId: string): Promise<LiveHostState> => {
    const res = await apiClient.post<LiveHostState>(`/live-sessions/${sessionId}/end`);
    return res.data;
  },

  getPlayerState: async (
    sessionId: string,
    participantToken: string,
  ): Promise<LivePlayerState> => {
    const res = await apiClient.get<LivePlayerState>(`/live-sessions/${sessionId}/player`, {
      headers: {
        'x-participant-token': participantToken,
      },
    });
    return res.data;
  },

  submitAnswer: async (
    sessionId: string,
    data: {
      participantToken: string;
      questionId: string;
      selectedOptionIds: string[];
      responseTimeMs?: number;
    },
  ): Promise<SubmitLiveAnswerResponse> => {
    const res = await apiClient.post<SubmitLiveAnswerResponse>(
      `/live-sessions/${sessionId}/answers`,
      data,
    );
    return res.data;
  },
};
