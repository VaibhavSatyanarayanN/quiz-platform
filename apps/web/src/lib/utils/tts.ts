/**
 * Converts LaTeX math expressions and markup into plain, natural-sounding speech text
 * suitable for the browser Web Speech API (TTS Read-Aloud accommodation).
 */
export function stripMathForSpeech(input: string): string {
  if (!input) return '';

  let text = input
    // Replace fenced Markdown code blocks with a spoken cue
    .replace(/```[\w+-]*\r?\n?[\s\S]*?```/g, ' code snippet ')
    // Unwrap inline code backticks
    .replace(/`([^`]+)`/g, ' $1 ')
    // Remove display & inline LaTeX delimiters
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    // Common fraction patterns: \frac{a}{b} -> a over b
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1 over $2')
    // Square roots: \sqrt{x} -> square root of x
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'square root of $1')
    // Common math operators & Greek letters
    .replace(/\\times/g, ' times ')
    .replace(/\\cdot/g, ' times ')
    .replace(/\\div/g, ' divided by ')
    .replace(/\\pm/g, ' plus or minus ')
    .replace(/\\neq/g, ' not equal to ')
    .replace(/\\leq|\\le/g, ' less than or equal to ')
    .replace(/\\geq|\\ge/g, ' greater than or equal to ')
    .replace(/\\approx/g, ' approximately equal to ')
    .replace(/\\pi/g, ' pi ')
    .replace(/\\theta/g, ' theta ')
    .replace(/\\alpha/g, ' alpha ')
    .replace(/\\beta/g, ' beta ')
    .replace(/\\gamma/g, ' gamma ')
    .replace(/\\Delta|\\delta/g, ' delta ')
    .replace(/\\infty/g, ' infinity ')
    .replace(/\\rightarrow|\\to/g, ' yields ')
    // Powers: ^2 -> squared, ^3 -> cubed, ^{n} -> to the power of n
    .replace(/\^\s*2\b/g, ' squared')
    .replace(/\^\s*3\b/g, ' cubed')
    .replace(/\^\s*\{([^{}]+)\}/g, ' to the power of $1')
    .replace(/\^([0-9a-zA-Z])/g, ' to the power of $1')
    // Subscripts: _{n} -> sub n
    .replace(/_\s*\{([^{}]+)\}/g, ' $1')
    .replace(/_([0-9a-zA-Z])/g, ' $1')
    // Strip any remaining LaTeX commands & braces
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, ' ')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();

  // Strip blank placeholders like "_____" into "blank"
  text = text.replace(/_{3,}/g, ' blank ');
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Detects the best Web Speech API BCP-47 locale for Indian regional scripts and English.
 */
export function detectSpeechLang(text: string): string {
  if (!text) return 'en-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN'; // Devanagari (Hindi / Marathi)
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN'; // Tamil
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN'; // Telugu
  if (/[\u0980-\u09FF]/.test(text)) return 'bn-IN'; // Bengali
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu-IN'; // Gujarati
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN'; // Kannada
  return 'en-IN';
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  rawText: string,
  options?: {
    lang?: string;
    rate?: number;
    onEnd?: () => void;
    onError?: () => void;
  },
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const cleaned = stripMathForSpeech(rawText);
  if (!cleaned) return false;

  window.speechSynthesis.cancel();
  const utterance = new window.SpeechSynthesisUtterance(cleaned);
  utterance.lang = options?.lang || detectSpeechLang(cleaned);
  utterance.rate = options?.rate ?? 0.95;

  if (options?.onEnd) {
    utterance.onend = options.onEnd;
  }
  if (options?.onError) {
    utterance.onerror = options.onError;
  }

  window.speechSynthesis.speak(utterance);
  return true;
}
