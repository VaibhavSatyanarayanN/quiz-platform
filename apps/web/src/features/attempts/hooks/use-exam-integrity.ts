import { useCallback, useEffect, useRef, useState } from 'react';
import { attemptsApi } from '../api/attempts.api';
import { IntegrityEventType } from '../types/attempt.types';

export interface UseExamIntegrityOptions {
  attemptId: string;
  enabled: boolean;
  strictProctoringEnabled: boolean;
  maxTabSwitches: number | null;
  initialTabSwitchCount?: number;
  initialFullscreenExitCount?: number;
  onAutoSubmitted?: () => void;
}

export interface UseExamIntegrityResult {
  tabSwitchCount: number;
  fullscreenExitCount: number;
  isFullscreen: boolean;
  integrityWarning: string | null;
  dismissWarning: () => void;
  requestFullscreen: () => Promise<void>;
}

const TAB_SWITCH_DEBOUNCE_MS = 1200;

export function useExamIntegrity({
  attemptId,
  enabled,
  strictProctoringEnabled,
  maxTabSwitches,
  initialTabSwitchCount = 0,
  initialFullscreenExitCount = 0,
  onAutoSubmitted,
}: UseExamIntegrityOptions): UseExamIntegrityResult {
  const [tabSwitchCount, setTabSwitchCount] = useState(initialTabSwitchCount);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(
    initialFullscreenExitCount,
  );
  const [isFullscreen, setIsFullscreen] = useState(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );
  const [integrityWarning, setIntegrityWarning] = useState<string | null>(null);

  const lastTabEventTsRef = useRef<number>(0);
  const wasFullscreenRef = useRef<boolean>(false);
  const onAutoSubmittedRef = useRef(onAutoSubmitted);

  useEffect(() => {
    onAutoSubmittedRef.current = onAutoSubmitted;
  }, [onAutoSubmitted]);

  useEffect(() => {
    setTabSwitchCount((prev) => Math.max(prev, initialTabSwitchCount));
  }, [initialTabSwitchCount]);

  useEffect(() => {
    setFullscreenExitCount((prev) => Math.max(prev, initialFullscreenExitCount));
  }, [initialFullscreenExitCount]);

  const sendEvent = useCallback(
    async (
      eventType: IntegrityEventType,
      metadata?: Record<string, unknown>,
    ) => {
      if (!attemptId || !enabled) return;
      try {
        const res = await attemptsApi.recordIntegrityEvent(attemptId, {
          eventType,
          metadata,
          occurredAt: new Date().toISOString(),
        });
        setTabSwitchCount(res.tabSwitchCount);
        setFullscreenExitCount(res.fullscreenExitCount);
        if (res.autoSubmitted && onAutoSubmittedRef.current) {
          onAutoSubmittedRef.current();
        }
      } catch {
        // Non-blocking: never interrupt exam flow if telemetry call fails transiently
      }
    },
    [attemptId, enabled],
  );

  const triggerTabSwitch = useCallback(
    (eventType: IntegrityEventType) => {
      const now = Date.now();
      if (now - lastTabEventTsRef.current < TAB_SWITCH_DEBOUNCE_MS) {
        return;
      }
      lastTabEventTsRef.current = now;

      setTabSwitchCount((prev) => {
        const next = prev + 1;
        if (strictProctoringEnabled && maxTabSwitches && maxTabSwitches > 0) {
          const remaining = Math.max(0, maxTabSwitches - next);
          setIntegrityWarning(
            remaining > 0
              ? `Tab switch detected (${next} of ${maxTabSwitches} allowed). Exceeding the limit will automatically submit your exam.`
              : `Maximum tab switches (${maxTabSwitches}) reached. Your assessment is being finalized.`,
          );
        } else {
          setIntegrityWarning(
            `Tab switch recorded (${next} total). Staying on the exam tab is monitored for your instructor.`,
          );
        }
        return next;
      });

      void sendEvent(eventType, {
        visibilityState: document.visibilityState,
      });
    },
    [maxTabSwitches, sendEvent, strictProctoringEnabled],
  );

  useEffect(() => {
    if (!enabled || !attemptId) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerTabSwitch(IntegrityEventType.TAB_HIDDEN);
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        triggerTabSwitch(IntegrityEventType.WINDOW_BLUR);
      }
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (wasFullscreenRef.current && !active) {
        setFullscreenExitCount((prev) => prev + 1);
        setIntegrityWarning(
          'You exited fullscreen mode. Please re-enter fullscreen to avoid integrity flags.',
        );
        void sendEvent(IntegrityEventType.FULLSCREEN_EXIT);
      }
      wasFullscreenRef.current = active;
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [attemptId, enabled, sendEvent, triggerTabSwitch]);

  useEffect(() => {
    if (!enabled || !attemptId || !strictProctoringEnabled) return;

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      setIntegrityWarning('Copying exam content is disabled in proctored mode.');
      void sendEvent(IntegrityEventType.COPY_ATTEMPT);
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      setIntegrityWarning('Pasting is disabled in proctored mode.');
      void sendEvent(IntegrityEventType.PASTE_ATTEMPT);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      void sendEvent(IntegrityEventType.CONTEXT_MENU);
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [attemptId, enabled, sendEvent, strictProctoringEnabled]);

  const requestFullscreen = useCallback(async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        wasFullscreenRef.current = true;
        setIsFullscreen(true);
      }
    } catch {
      // Mobile browsers or user gesture policies may decline fullscreen silently
    }
  }, []);

  const dismissWarning = useCallback(() => {
    setIntegrityWarning(null);
  }, []);

  return {
    tabSwitchCount,
    fullscreenExitCount,
    isFullscreen,
    integrityWarning,
    dismissWarning,
    requestFullscreen,
  };
}
