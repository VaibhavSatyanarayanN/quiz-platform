import { useEffect, useState } from 'react';
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../../lib/utils/tts.ts';

interface ReadAloudButtonProps {
  text: string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function ReadAloudButton({
  text,
  label = 'Listen',
  size = 'sm',
  className,
}: ReadAloudButtonProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const supported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => {
      if (isSpeaking) {
        stopSpeaking();
      }
    };
  }, [isSpeaking]);

  useEffect(() => {
    // Stop reading whenever the prompt text changes (e.g., moving to next question/card)
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!supported || !text.trim()) {
    return null;
  }

  const handleToggle = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    const started = speakText(text, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    if (started) {
      setIsSpeaking(true);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isSpeaking}
      aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: size === 'sm' ? '5px 10px' : '8px 14px',
        minHeight: size === 'sm' ? '32px' : '40px',
        borderRadius: '6px',
        border: isSpeaking
          ? '1px solid var(--brand-600, #4f46e5)'
          : '1px solid var(--color-border, #d1d5db)',
        background: isSpeaking
          ? 'var(--brand-50, #eef2ff)'
          : 'var(--color-surface, #ffffff)',
        color: isSpeaking
          ? 'var(--brand-700, #4338ca)'
          : 'var(--color-text-secondary, #475569)',
        fontSize: size === 'sm' ? '0.75rem' : '0.875rem',
        fontWeight: 600,
        cursor: 'pointer',
      }}
    >
      {isSpeaking ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
      <span>{isSpeaking ? 'Stop' : label}</span>
    </button>
  );
}
