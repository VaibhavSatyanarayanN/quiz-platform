import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useFlashcardDeck, useReviewFlashcard } from '../hooks/use-study';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { Button } from '@/components/ui/Button/Button';
import { Badge } from '@/components/ui/Badge/Badge';
import { MathText } from '@/components/ui/MathText/MathText';
import { ReadAloudButton } from '@/components/ui/ReadAloudButton';
import type { FlashcardMastery } from '../types/study.types';
import styles from './FlashcardDeckStudyPage.module.css';

export default function FlashcardDeckStudyPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const { data: deck, isLoading, error } = useFlashcardDeck(deckId ?? '');
  const reviewMutation = useReviewFlashcard();

  const [filter, setFilter] = useState<'all' | 'practice'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const allCards = useMemo(() => deck?.cards ?? [], [deck?.cards]);
  const cards = useMemo(() => {
    if (filter === 'practice') {
      return allCards.filter((c) => c.mastery !== 'mastered');
    }
    return allCards;
  }, [allCards, filter]);

  const safeIndex = cards.length > 0 ? Math.min(currentIndex, cards.length - 1) : 0;
  const currentCard = cards[safeIndex];

  const masteredTotal = useMemo(
    () => allCards.filter((c) => c.mastery === 'mastered').length,
    [allCards],
  );
  const masteryPct =
    allCards.length > 0 ? Math.round((masteredTotal / allCards.length) * 100) : 0;

  const goTo = (nextIdx: number) => {
    if (cards.length === 0) return;
    const bounded = Math.max(0, Math.min(cards.length - 1, nextIdx));
    setCurrentIndex(bounded);
    setIsFlipped(false);
    setShowHint(false);
  };

  const handleMarkMastery = (mastery: FlashcardMastery) => {
    if (!deck || !currentCard) return;
    reviewMutation.mutate({
      deckId: deck.id,
      cardId: currentCard.id,
      mastery,
    });
    if (safeIndex < cards.length - 1) {
      goTo(safeIndex + 1);
    } else {
      setIsFlipped(false);
      setShowHint(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLButtonElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        goTo(safeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        goTo(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (isLoading) {
    return <LoadingSpinner message="Loading flashcard deck..." />;
  }

  if (error || !deck) {
    return (
      <div className={styles.page}>
        <Alert variant="danger">
          {error instanceof Error ? error.message : 'Unable to load flashcard deck.'}
        </Alert>
        <div>
          <Link to="/study/flashcards">
            <Button variant="outline">Back to Flashcards</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link to="/study/flashcards" className={styles.backLink}>
          ← Back to Flashcard Studio
        </Link>
        <div className={styles.filterGroup} role="group" aria-label="Filter cards">
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === 'all' ? styles.filterBtnActive : ''}`}
            onClick={() => {
              setFilter('all');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
          >
            All ({allCards.length})
          </button>
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === 'practice' ? styles.filterBtnActive : ''}`}
            onClick={() => {
              setFilter('practice');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
          >
            Needs Practice ({allCards.length - masteredTotal})
          </button>
        </div>
      </div>

      <div className={styles.deckHeader}>
        <div>
          <h1 className={styles.deckTitle}>{deck.title}</h1>
          {deck.description && <p className={styles.deckSub}>{deck.description}</p>}
        </div>
        <Badge variant={masteryPct === 100 ? 'success' : 'brand'}>
          {masteredTotal}/{allCards.length} Mastered ({masteryPct}%)
        </Badge>
      </div>

      <div className={styles.progressRow}>
        <div className={styles.progressLabels}>
          <span>Deck Mastery</span>
          <span>
            {cards.length > 0 ? `Card ${safeIndex + 1} of ${cards.length}` : '0 cards in filter'}
          </span>
        </div>
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${masteryPct}%` }} />
        </div>
      </div>

      {!currentCard ? (
        <Alert variant="success" title="All Cards Mastered">
          You have mastered every card in this deck! Switch to &ldquo;All&rdquo; to review them again anytime.
        </Alert>
      ) : (
        <>
          <div
            role="button"
            tabIndex={0}
            aria-label={isFlipped ? 'Showing answer side. Press to flip to question.' : 'Showing question side. Press to flip to answer.'}
            className={`${styles.studyCard} ${isFlipped ? styles.studyCardBack : ''}`}
            onClick={() => setIsFlipped((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsFlipped((prev) => !prev);
              }
            }}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const start = touchStartRef.current;
              const t = e.changedTouches[0];
              touchStartRef.current = null;
              if (!start || !t) return;
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) >= 60 && Math.abs(dy) < 40) {
                if (dx < 0 && safeIndex < cards.length - 1) goTo(safeIndex + 1);
                if (dx > 0 && safeIndex > 0) goTo(safeIndex - 1);
              }
            }}
          >
            <div className={styles.cardTopMeta}>
              <span className={styles.sideLabel}>
                {isFlipped ? 'Answer' : 'Prompt / Term'}
              </span>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                onClick={(e) => e.stopPropagation()}
              >
                <Badge
                  size="sm"
                  variant={
                    currentCard.mastery === 'mastered'
                      ? 'success'
                      : currentCard.mastery === 'learning'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {currentCard.mastery === 'mastered'
                    ? 'Mastered'
                    : currentCard.mastery === 'learning'
                      ? 'Learning'
                      : 'New'}
                </Badge>
                <ReadAloudButton
                  text={isFlipped ? currentCard.back : currentCard.front}
                  label="Read"
                />
              </div>
            </div>

            <div className={styles.cardBody}>
              <MathText text={isFlipped ? currentCard.back : currentCard.front} />
              {!isFlipped && currentCard.hint && showHint && (
                <div className={styles.hintBox}>
                  <strong>Hint:</strong> <MathText text={currentCard.hint} />
                </div>
              )}
            </div>

            <div className={styles.cardBottomHint}>
              <span>Tap card or press Space to flip</span>
              {!isFlipped && currentCard.hint && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowHint((prev) => !prev);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--brand-600, #4f46e5)',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  {showHint ? 'Hide Hint' : 'Show Hint'}
                </button>
              )}
            </div>
          </div>

          <div className={styles.reviewActions}>
            <button
              type="button"
              className={`${styles.reviewBtn} ${styles.reviewAgainBtn}`}
              onClick={() => handleMarkMastery('learning')}
              disabled={reviewMutation.isPending}
            >
              Review Again
            </button>
            <button
              type="button"
              className={`${styles.reviewBtn} ${styles.masteredBtn}`}
              onClick={() => handleMarkMastery('mastered')}
              disabled={reviewMutation.isPending}
            >
              Got It (Mastered)
            </button>
          </div>

          <div className={styles.navControls}>
            <Button
              variant="outline"
              disabled={safeIndex === 0}
              onClick={() => goTo(safeIndex - 1)}
            >
              Previous Card
            </Button>
            <Button variant="outline" onClick={() => setIsFlipped((prev) => !prev)}>
              {isFlipped ? 'Show Front' : 'Reveal Answer'}
            </Button>
            <Button
              variant="outline"
              disabled={safeIndex >= cards.length - 1}
              onClick={() => goTo(safeIndex + 1)}
            >
              Next Card
            </Button>
          </div>

          <div className={styles.shortcuts}>
            Shortcuts: Space to flip · ← / → to switch cards · Swipe left or right on mobile
          </div>
        </>
      )}
    </div>
  );
}
