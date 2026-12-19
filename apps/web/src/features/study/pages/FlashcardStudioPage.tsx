import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  useCreateFlashcardDeck,
  useDeleteFlashcardDeck,
  useFlashcardDecks,
} from '../hooks/use-study';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { Button } from '@/components/ui/Button/Button';
import { Badge } from '@/components/ui/Badge/Badge';
import { Input } from '@/components/ui/Input/Input';
import { Modal } from '@/components/ui/Modal/Modal';
import styles from './FlashcardStudioPage.module.css';

interface DraftCard {
  front: string;
  back: string;
  hint: string;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  hinglish: 'Hinglish',
  mr: 'Marathi',
  ta: 'Tamil',
  te: 'Telugu',
  bn: 'Bengali',
  gu: 'Gujarati',
  kn: 'Kannada',
};

export default function FlashcardStudioPage() {
  const navigate = useNavigate();
  const { user, isPlatformAdmin } = useAuth();
  const { data: decks = [], isLoading, error } = useFlashcardDecks();
  const createDeckMutation = useCreateFlashcardDeck();
  const deleteDeckMutation = useDeleteFlashcardDeck();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('en');
  const [aiCardCount, setAiCardCount] = useState(8);
  const [sourceText, setSourceText] = useState('');
  const [manualCards, setManualCards] = useState<DraftCard[]>([
    { front: '', back: '', hint: '' },
    { front: '', back: '', hint: '' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setTitle('');
    setTopic('');
    setDescription('');
    setLanguage('en');
    setAiCardCount(8);
    setSourceText('');
    setManualCards([
      { front: '', back: '', hint: '' },
      { front: '', back: '', hint: '' },
    ]);
    setFormError(null);
  };

  const handleAddManualCard = () => {
    setManualCards((prev) => [...prev, { front: '', back: '', hint: '' }]);
  };

  const handleUpdateManualCard = (
    idx: number,
    field: keyof DraftCard,
    value: string,
  ) => {
    setManualCards((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)),
    );
  };

  const handleRemoveManualCard = (idx: number) => {
    setManualCards((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Please enter a title for the flashcard deck.');
      return;
    }

    if (mode === 'manual') {
      const validCards = manualCards
        .filter((c) => c.front.trim() && c.back.trim())
        .map((c) => ({
          front: c.front.trim(),
          back: c.back.trim(),
          hint: c.hint.trim() || undefined,
        }));
      if (validCards.length === 0) {
        setFormError('Add at least one card with both front and back text.');
        return;
      }

      createDeckMutation.mutate(
        {
          title: title.trim(),
          topic: topic.trim() || undefined,
          description: description.trim() || undefined,
          language,
          isPublished: true,
          generateWithAi: false,
          cards: validCards,
        },
        {
          onSuccess: (created) => {
            setIsModalOpen(false);
            resetForm();
            navigate(`/study/flashcards/${created.id}`);
          },
          onError: (err) => {
            setFormError(
              err instanceof Error ? err.message : 'Failed to create flashcard deck.',
            );
          },
        },
      );
      return;
    }

    if (!topic.trim() && !sourceText.trim()) {
      setFormError('Enter a topic or paste study notes for AI flashcard generation.');
      return;
    }

    createDeckMutation.mutate(
      {
        title: title.trim(),
        topic: topic.trim() || title.trim(),
        description: description.trim() || undefined,
        language,
        isPublished: true,
        generateWithAi: true,
        aiCardCount,
        sourceText: sourceText.trim() || undefined,
      },
      {
        onSuccess: (created) => {
          setIsModalOpen(false);
          resetForm();
          navigate(`/study/flashcards/${created.id}`);
        },
        onError: (err) => {
          setFormError(
            err instanceof Error ? err.message : 'Failed to generate AI flashcards.',
          );
        },
      },
    );
  };

  const handleDelete = (deckId: string, deckTitle: string) => {
    if (!window.confirm(`Delete flashcard deck "${deckTitle}"? This cannot be undone.`)) {
      return;
    }
    deleteDeckMutation.mutate(deckId);
  };

  if (isLoading) {
    return <LoadingSpinner message="Loading flashcard decks..." />;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Flashcard Study Studio</h1>
          <p className={styles.subtitle}>
            Active-recall flashcards with math equations, regional languages, read-aloud audio, and mastery tracking.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
        >
          New Flashcard Deck
        </Button>
      </header>

      {error && (
        <Alert variant="danger">
          {error instanceof Error ? error.message : 'Unable to load flashcard decks.'}
        </Alert>
      )}

      {decks.length === 0 ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>No flashcard decks yet</h2>
          <p className={styles.emptyText}>
            Generate an AI flashcard deck from any chapter topic or study notes, or build a custom revision deck for your students.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
          >
            Create Your First Deck
          </Button>
        </div>
      ) : (
        <div className={styles.deckGrid}>
          {decks.map((deck) => {
            const pct =
              deck.cardCount > 0
                ? Math.round((deck.masteredCount / deck.cardCount) * 100)
                : 0;
            const canDelete =
              isPlatformAdmin || user?.role === 'admin' || deck.creatorId === user?.userId;

            return (
              <article key={deck.id} className={styles.deckCard}>
                <div className={styles.deckTop}>
                  <div>
                    <h2 className={styles.deckTitle}>{deck.title}</h2>
                    {deck.description && (
                      <p className={styles.deckDesc}>{deck.description}</p>
                    )}
                  </div>
                </div>

                <div className={styles.badgeRow}>
                  <Badge variant="brand" size="sm">
                    {deck.cardCount} {deck.cardCount === 1 ? 'Card' : 'Cards'}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {LANGUAGE_LABELS[deck.language] || deck.language}
                  </Badge>
                  {deck.topic && (
                    <Badge variant="neutral" size="sm">
                      {deck.topic}
                    </Badge>
                  )}
                </div>

                <div className={styles.progressSection}>
                  <div className={styles.progressHeader}>
                    <span>Mastery Progress</span>
                    <span>
                      {deck.masteredCount}/{deck.cardCount} ({pct}%)
                    </span>
                  </div>
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className={styles.deckActions}>
                  <Link to={`/study/flashcards/${deck.id}`} style={{ flex: 1 }}>
                    <Button variant="primary" size="sm" style={{ width: '100%' }}>
                      Study Deck
                    </Button>
                  </Link>
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(deck.id, deck.title)}
                      disabled={deleteDeckMutation.isPending}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Flashcard Deck"
        description="Build cards manually or generate an instant revision deck with Inquizia AI."
        size="lg"
      >
        <form onSubmit={handleSubmit} className={styles.modalForm}>
          {formError && <Alert variant="danger">{formError}</Alert>}

          <div className={styles.modeTabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'ai'}
              className={`${styles.modeTab} ${mode === 'ai' ? styles.modeTabActive : ''}`}
              onClick={() => setMode('ai')}
            >
              Generate with AI
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'manual'}
              className={`${styles.modeTab} ${mode === 'manual' ? styles.modeTabActive : ''}`}
              onClick={() => setMode('manual')}
            >
              Manual Cards
            </button>
          </div>

          <Input
            label="Deck Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Electrostatics Formulas — Class 12 Physics"
            required
          />

          <div className={styles.fieldGrid}>
            <Input
              label={mode === 'ai' ? 'Chapter / Topic *' : 'Topic (Optional)'}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Gauss Law & Capacitance"
              required={mode === 'ai' && !sourceText.trim()}
            />

            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="deck-language">
                Language
              </label>
              <select
                id="deck-language"
                className={styles.select}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="hinglish">Hinglish (Roman Hindi)</option>
                <option value="mr">Marathi (मराठी)</option>
                <option value="ta">Tamil (தமிழ்)</option>
                <option value="te">Telugu (తెలుగు)</option>
                <option value="bn">Bengali (বাংলা)</option>
                <option value="gu">Gujarati (ગુજરાતી)</option>
                <option value="kn">Kannada (ಕನ್ನಡ)</option>
              </select>
            </div>
          </div>

          <Input
            label="Short Description (Optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Quick revision formulas and concept definitions"
          />

          {mode === 'ai' ? (
            <>
              <div className={styles.fieldGroup}>
                <label className={styles.label} htmlFor="deck-card-count">
                  Number of Cards to Generate (3–20)
                </label>
                <input
                  id="deck-card-count"
                  type="number"
                  min={3}
                  max={20}
                  value={aiCardCount}
                  onChange={(e) =>
                    setAiCardCount(Math.min(20, Math.max(3, Number(e.target.value) || 8)))
                  }
                  className={styles.select}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label} htmlFor="deck-source-notes">
                  Paste Chapter Notes / Key Points (Optional)
                </label>
                <textarea
                  id="deck-source-notes"
                  className={styles.textarea}
                  rows={4}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Paste textbook excerpts or revision notes to ground the generated flashcards..."
                />
              </div>
            </>
          ) : (
            <div className={styles.fieldGroup}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={styles.label}>Cards (supports $LaTeX$ math)</span>
                <Button type="button" variant="outline" size="sm" onClick={handleAddManualCard}>
                  + Add Card
                </Button>
              </div>
              <div className={styles.manualCardsList}>
                {manualCards.map((card, idx) => (
                  <div key={idx} className={styles.manualCardRow}>
                    <div className={styles.manualCardHeader}>
                      <span>Card {idx + 1}</span>
                      {manualCards.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveManualCard(idx)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--danger-text, #b91c1c)',
                            cursor: 'pointer',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <Input
                      label="Front (Prompt / Term)"
                      value={card.front}
                      onChange={(e) => handleUpdateManualCard(idx, 'front', e.target.value)}
                      placeholder="e.g., What is Coulomb's Law formula?"
                    />
                    <Input
                      label="Back (Answer / Formula)"
                      value={card.back}
                      onChange={(e) => handleUpdateManualCard(idx, 'back', e.target.value)}
                      placeholder="e.g., $F = k \\frac{q_1 q_2}{r^2}$"
                    />
                    <Input
                      label="Hint (Optional)"
                      value={card.hint}
                      onChange={(e) => handleUpdateManualCard(idx, 'hint', e.target.value)}
                      placeholder="Inverse square law"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className={styles.modalFooter}>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsModalOpen(false)}
              disabled={createDeckMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createDeckMutation.isPending}
            >
              {mode === 'ai' ? 'Generate Flashcards' : 'Save Deck'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
