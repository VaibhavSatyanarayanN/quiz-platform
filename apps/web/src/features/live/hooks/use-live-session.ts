import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { liveApi } from '../api/live.api';
import type { CreateLiveSessionRequest } from '../types/live.types';

function resolveSocketBaseUrl(): string {
  const explicitWs = import.meta.env.VITE_WS_URL as string | undefined;
  if (explicitWs) return explicitWs.replace(/\/+$/, '');

  const apiBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (apiBase && /^https?:\/\//i.test(apiBase)) {
    try {
      return new URL(apiBase).origin;
    } catch {
      // fall through
    }
  }

  if (typeof window !== 'undefined') {
    if (window.location.port === '5173') {
      return `${window.location.protocol}//${window.location.hostname}:3000`;
    }
    return window.location.origin;
  }

  return 'http://localhost:3000';
}

export function useLiveSocketSync(params: {
  sessionId?: string;
  role: 'host' | 'player';
  participantToken?: string;
  onSync: () => void;
}) {
  const { sessionId, role, participantToken, onSync } = params;
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    if (role === 'player' && !participantToken) return;

    const socket: Socket = io(`${resolveSocketBaseUrl()}/live`, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    const handleConnect = () => {
      setIsConnected(true);
      socket.emit('session:join', {
        sessionId,
        role,
        participantToken,
      });
      onSync();
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleRemoteUpdate = () => {
      onSync();
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('session:sync', handleRemoteUpdate);
    socket.on('participants:updated', handleRemoteUpdate);
    socket.on('answer:recorded', handleRemoteUpdate);
    socket.on('leaderboard:update', handleRemoteUpdate);
    socket.on('session:start', handleRemoteUpdate);
    socket.on('question:push', handleRemoteUpdate);
    socket.on('question:reveal', handleRemoteUpdate);
    socket.on('session:end', handleRemoteUpdate);

    return () => {
      socket.disconnect();
    };
  }, [sessionId, role, participantToken, onSync]);

  return { isConnected };
}

export function useCreateLiveSession() {
  return useMutation({
    mutationFn: (data: CreateLiveSessionRequest) => liveApi.createSession(data),
  });
}

export function useLivePinLookup(pinCode: string) {
  return useQuery({
    queryKey: ['live-pin', pinCode],
    queryFn: () => liveApi.lookupByPin(pinCode),
    enabled: pinCode.length === 6,
    retry: false,
  });
}

export function useJoinLiveSession() {
  return useMutation({
    mutationFn: ({
      pinCode,
      displayName,
      userId,
    }: {
      pinCode: string;
      displayName: string;
      userId?: string;
    }) => liveApi.joinByPin(pinCode, { displayName, userId }),
  });
}

export function useLiveHostState(sessionId: string, socketConnected: boolean) {
  return useQuery({
    queryKey: ['live-host', sessionId],
    queryFn: () => liveApi.getHostState(sessionId),
    enabled: !!sessionId,
    refetchInterval: socketConnected ? 15000 : 2500,
  });
}

export function useLivePlayerState(
  sessionId: string,
  participantToken: string,
  socketConnected: boolean,
) {
  return useQuery({
    queryKey: ['live-player', sessionId, participantToken],
    queryFn: () => liveApi.getPlayerState(sessionId, participantToken),
    enabled: Boolean(sessionId && participantToken),
    refetchInterval: socketConnected ? 15000 : 2500,
  });
}

export function useLiveHostActions(sessionId: string) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['live-host', sessionId] });

  return {
    start: useMutation({
      mutationFn: () => liveApi.startSession(sessionId),
      onSuccess: (data) => {
        queryClient.setQueryData(['live-host', sessionId], data);
        void invalidate();
      },
    }),
    reveal: useMutation({
      mutationFn: () => liveApi.revealQuestion(sessionId),
      onSuccess: (data) => {
        queryClient.setQueryData(['live-host', sessionId], data);
        void invalidate();
      },
    }),
    next: useMutation({
      mutationFn: () => liveApi.nextQuestion(sessionId),
      onSuccess: (data) => {
        queryClient.setQueryData(['live-host', sessionId], data);
        void invalidate();
      },
    }),
    end: useMutation({
      mutationFn: () => liveApi.endSession(sessionId),
      onSuccess: (data) => {
        queryClient.setQueryData(['live-host', sessionId], data);
        void invalidate();
      },
    }),
  };
}

export function useSubmitLiveAnswer(sessionId: string, participantToken: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      questionId: string;
      selectedOptionIds: string[];
      responseTimeMs?: number;
    }) =>
      liveApi.submitAnswer(sessionId, {
        participantToken,
        ...payload,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['live-player', sessionId, participantToken],
      });
    },
  });
}
