import React, { useState, useEffect } from 'react';
import { ChatMessage, FlashcardDeckItem, StudyCategory } from '../types/app';
import { safeFetchJson } from '../lib/safeFetchJson';

interface FlashcardStudioProps {
  isOpen: boolean;
  onClose: () => void;
  chatMessages: ChatMessage[];
  board: string;
  language: string;
  decks: FlashcardDeckItem[];
  initialDeckId?: string | null;
  onSaveDeck: (deck: FlashcardDeckItem) => Promise<void>;
  onUpdateDeck: (deck: FlashcardDeckItem) => Promise<void>;
  onLogStudyPoints: (points: number, category: StudyCategory) => void;
}

export const FlashcardStudio: React.FC<FlashcardStudioProps> = ({
  isOpen,
  onClose,
  chatMessages,
  board,
  language,
  decks,
  initialDeckId,
  onSaveDeck,
  onUpdateDeck,
  onLogStudyPoints,
}) => {
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(initialDeckId || decks[0]?.id || null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [topicHint, setTopicHint] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialDeckId) {
      setSelectedDeckId(initialDeckId);
      setCardIndex(0);
      setFlipped(false);
      setShowHint(false);
    } else if (!selectedDeckId && decks.length > 0) {
      setSelectedDeckId(decks[0].id);
    }
  }, [initialDeckId, decks, selectedDeckId]);

  const activeDeck = decks.find((d) => d.id === selectedDeckId) || decks[0] || null;
  const activeCard = activeDeck?.cards[cardIndex] || null;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.code === 'ArrowRight' && activeDeck) {
        setFlipped(false);
        setShowHint(false);
        setCardIndex((i) => (i + 1) % activeDeck.cards.length);
      } else if (e.code === 'ArrowLeft' && activeDeck) {
        setFlipped(false);
        setShowHint(false);
        setCardIndex((i) => (i - 1 + activeDeck.cards.length) % activeDeck.cards.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeDeck]);

  if (!isOpen) return null;

  const handleGenerateFromChat = async () => {
    setGenerating(true);
    setErrorMsg(null);
    try {
      const data = await safeFetchJson<{
        title?: string;
        category?: StudyCategory;
        cards: any[];
      }>('/api/gemini/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation: chatMessages.map((m) => ({ sender: m.sender, text: m.text, isError: m.isError })),
          board,
          language,
          topicHint: topicHint.trim(),
        }),
      });

      const newDeck: FlashcardDeckItem = {
        id: `deck-${Date.now()}`,
        title: data.title || 'AI Coaching Study Deck',
        category: data.category || 'General',
        board,
        cardCount: data.cards.length,
        masteredCount: 0,
        cards: data.cards,
        createdAtLabel: new Date().toLocaleDateString(),
      };

      await onSaveDeck(newDeck);
      setSelectedDeckId(newDeck.id);
      setCardIndex(0);
      setFlipped(false);
      setShowHint(false);
      setTopicHint('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkCard = async (mastered: boolean) => {
    if (!activeDeck || !activeCard) return;
    const updatedCards = activeDeck.cards.map((c, idx) =>
      idx === cardIndex ? { ...c, mastered } : c
    );
    const masteredCount = updatedCards.filter((c) => c.mastered).length;
    const updatedDeck: FlashcardDeckItem = {
      ...activeDeck,
      cards: updatedCards,
      masteredCount,
    };
    await onUpdateDeck(updatedDeck);
    if (mastered) {
      onLogStudyPoints(15, activeDeck.category);
    }
    setFlipped(false);
    setShowHint(false);
    setCardIndex((i) => (i + 1) % updatedCards.length);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="glass-card rounded-3xl max-w-2xl w-full border border-cyan-500/30 p-5 md:p-7 space-y-5 my-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
              Active Memory Recall Mode
            </p>
            <h3 className="text-xl font-extrabold text-white mt-0.5">
              Flashcard Deck Generator &amp; Flip Studio
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center"
            aria-label="Close Flashcard Studio"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Generate Deck Bar */}
        <div className="bg-slate-950/80 p-3.5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={topicHint}
            onChange={(e) => setTopicHint(e.target.value)}
            placeholder="Optional focus (e.g. de Broglie formulas, mitosis, derivatives)..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 outline-none"
          />
          <button
            onClick={handleGenerateFromChat}
            disabled={generating}
            className="min-h-[44px] px-5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs whitespace-nowrap transition"
          >
            {generating ? 'Generating Deck...' : 'Generate Deck from Chat'}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <p className="font-semibold">{errorMsg}</p>
              <p className="text-[11px] text-amber-200/80">
                Tip: Ask at least one question in AI Coaching first, then tap Retry.
              </p>
            </div>
            <button
              onClick={handleGenerateFromChat}
              disabled={generating}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap self-start sm:self-center"
            >
              Retry
            </button>
          </div>
        )}

        {/* Deck Selector */}
        {decks.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {decks.map((d) => (
              <button
                key={d.id}
                onClick={() => {
                  setSelectedDeckId(d.id);
                  setCardIndex(0);
                  setFlipped(false);
                  setShowHint(false);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                  activeDeck?.id === d.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {d.title} ({d.masteredCount}/{d.cardCount})
              </button>
            ))}
          </div>
        )}

        {/* Interactive Flip Stage */}
        {activeDeck && activeCard ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
              <span>
                CARD {cardIndex + 1} / {activeDeck.cards.length} • {activeDeck.category}
              </span>
              <span className={activeCard.mastered ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                {activeCard.mastered ? 'MASTERED ✓' : 'STUDYING'}
              </span>
            </div>

            {/* 3D Flip Card */}
            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setFlipped((f) => !f);
              }}
              className="perspective-1000 w-full h-64 cursor-pointer select-none"
            >
              <div
                className={`relative w-full h-full preserve-3d transition-transform duration-300 ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front Face (Question) */}
                <div className="absolute inset-0 backface-hidden rounded-2xl bg-slate-950 border border-cyan-500/35 p-6 flex flex-col justify-between shadow-xl">
                  <div className="flex items-center justify-between text-[11px] font-mono text-cyan-400">
                    <span>QUESTION PROMPT</span>
                    <span>Click or press Space to flip</span>
                  </div>
                  <p className="text-base sm:text-lg font-bold text-white text-center leading-relaxed my-auto px-2">
                    {activeCard.front}
                  </p>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    {activeCard.hint ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowHint((h) => !h);
                        }}
                        className="text-amber-300 hover:underline font-semibold"
                      >
                        {showHint ? `Hint: ${activeCard.hint}` : 'Show Memory Hint'}
                      </button>
                    ) : (
                      <span />
                    )}
                    <span className="font-mono text-[11px]">FRONT</span>
                  </div>
                </div>

                {/* Back Face (Answer) */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-slate-900 border border-emerald-500/40 p-6 flex flex-col justify-between shadow-xl">
                  <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400">
                    <span>VERIFIED ANSWER</span>
                    <span>Tap to flip back</span>
                  </div>
                  <p className="text-sm sm:text-base text-slate-100 text-center leading-relaxed my-auto px-2 whitespace-pre-line">
                    {activeCard.back}
                  </p>
                  <div className="flex justify-end text-[11px] font-mono text-emerald-300">
                    BACK
                  </div>
                </div>
              </div>
            </div>

            {/* Recall Rating & Card Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setFlipped(false);
                    setShowHint(false);
                    setCardIndex((i) => (i - 1 + activeDeck.cards.length) % activeDeck.cards.length);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                >
                  Prev
                </button>
                <button
                  onClick={() => {
                    setFlipped(false);
                    setShowHint(false);
                    setCardIndex((i) => (i + 1) % activeDeck.cards.length);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                >
                  Next
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleMarkCard(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold"
                >
                  Review Again
                </button>
                <button
                  onClick={() => handleMarkCard(true)}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
                >
                  Got It (+15 pts)
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-2">
            <p className="text-sm font-semibold text-white">No Flashcard Deck Selected</p>
            <p className="text-xs text-slate-400">
              Click &ldquo;Generate Deck from Chat&rdquo; above to turn your current AI Coaching dialogue into interactive flip cards.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
