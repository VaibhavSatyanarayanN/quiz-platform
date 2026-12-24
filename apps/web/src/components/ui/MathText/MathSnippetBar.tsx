import React from 'react';

export interface MathSnippet {
  label: string;
  title: string;
  latex: string;
}

const MATH_SNIPPETS: MathSnippet[] = [
  { label: 'a/b', title: 'Fraction', latex: '$\\frac{a}{b}$' },
  { label: 'x²', title: 'Exponent / Power', latex: '$x^{2}$' },
  { label: 'H₂O', title: 'Subscript / Chemical Formula', latex: '$\\text{H}_{2}\\text{O}$' },
  { label: '√x', title: 'Square Root', latex: '$\\sqrt{x}$' },
  { label: '∫', title: 'Integral', latex: '$\\int_{a}^{b} f(x)\\,dx$' },
  { label: 'Σ', title: 'Summation', latex: '$\\sum_{i=1}^{n} i$' },
  { label: 'θ / π', title: 'Greek Symbols', latex: '$\\theta = \\frac{\\pi}{2}$' },
  { label: '±', title: 'Quadratic Formula', latex: '$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$' },
  { label: '</> Code Block', title: 'Markdown Code Block', latex: '\n```python\n# Write code snippet here\n```\n' },
  { label: '`Inline`', title: 'Inline Code', latex: '`code`' },
];

export interface MathSnippetBarProps {
  onInsert: (snippet: string) => void;
  disabled?: boolean;
}

export const MathSnippetBar: React.FC<MathSnippetBarProps> = ({
  onInsert,
  disabled = false,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px',
        marginTop: '6px',
      }}
      aria-label="Insert math equation snippet"
    >
      <span
        style={{
          fontSize: '0.72rem',
          fontWeight: 600,
          color: 'var(--color-text-muted)',
          marginRight: '2px',
        }}
      >
        Math & Code:
      </span>
      {MATH_SNIPPETS.map((snippet) => (
        <button
          key={snippet.title}
          type="button"
          disabled={disabled}
          title={`Insert ${snippet.title}: ${snippet.latex}`}
          onClick={() => onInsert(snippet.latex)}
          style={{
            padding: '2px 8px',
            fontSize: '0.75rem',
            fontWeight: 600,
            borderRadius: '4px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-surface)',
            color: 'var(--color-text-secondary)',
            cursor: disabled ? 'not-allowed' : 'pointer',
            lineHeight: 1.4,
          }}
        >
          {snippet.label}
        </button>
      ))}
    </div>
  );
};
