import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Check, Lightbulb, Gamepad2, Sparkles, ArrowRight } from 'lucide-react';

type ActivityMode = 'questions' | 'fact' | 'game';
type MiniGameKind = 'spark' | 'odd' | 'lucky';

interface QuickPulseQuestion {
  id: string;
  prompt: string;
  options: [string, string];
}

const QUICK_QUESTIONS: QuickPulseQuestion[] = [
  { id: 'seat', prompt: 'Seat vibe?', options: ['Window seat', 'Patio air'] },
  { id: 'light', prompt: 'Light?', options: ['Golden hour', 'Cozy dim'] },
  { id: 'fame', prompt: 'Pick?', options: ['Hidden gem', 'Iconic spot'] },
  { id: 'noise', prompt: 'Sound?', options: ['Quiet chat', 'Warm buzz'] },
  { id: 'photos', prompt: 'Camera?', options: ['Photo-worthy', 'Phone away'] },
  { id: 'walk', prompt: 'After?', options: ['Short walk', 'Stay put'] },
  { id: 'sweet', prompt: 'Dessert?', options: ['First bite', 'Save for last'] },
  { id: 'time', prompt: 'Sky?', options: ['Morning sun', 'Evening glow'] },
  { id: 'order', prompt: 'Menu?', options: ['Usual fave', 'Chef’s pick'] },
  { id: 'view', prompt: 'Corner?', options: ['Lush green', 'City buzz'] },
  { id: 'drink', prompt: 'Sip?', options: ['Iced brew', 'Hot pour'] },
  { id: 'pace', prompt: 'Rhythm?', options: ['One slow stop', 'Two quick hops'] },
  { id: 'music', prompt: 'Vibe?', options: ['Vinyl crackle', 'Soft breeze'] },
  { id: 'treat', prompt: 'Mood?', options: ['Share plates', 'Own bowl'] },
];

const DID_YOU_KNOW_FACTS: string[] = [
  'Coffee cherries are actually sweet fruit — the bean we roast is the seed inside.',
  'Gelato holds less air than ice cream and is served slightly warmer, so flavours hit faster.',
  'A 20-minute park stroll can noticeably lift mood and sharpen focus for hours.',
  'Throwing clay on a pottery wheel engages the same calm focus as slow breathing exercises.',
  'The term “golden hour” marks the soft, low-angle light right after sunrise or before sunset.',
  'Warm cafe chatter around 70 decibels is often called the sweet spot for creative thinking.',
  'Neighbourhood bakeries bake bread twice as slowly today when they use sourdough starters.',
  'Vinyl records can last over a century when stored upright away from direct sunlight.',
  'Eating outdoors with natural greenery tends to make meals feel slower and more memorable.',
  'Short spontaneous outings often spark stronger memories than heavily scheduled weekends.',
];

interface OddRound {
  prompt: string;
  items: string[];
  oddIndex: number;
}

const ODD_ROUNDS: OddRound[] = [
  { prompt: 'Spot the odd one out', items: ['☕', '🍵', '🥐', '🧊', '☕', '☕'], oddIndex: 3 },
  { prompt: 'Spot the odd one out', items: ['🌿', '🌳', '🌸', '🍕', '🌿', '🌳'], oddIndex: 3 },
  { prompt: 'Spot the odd one out', items: ['🎵', '🎧', '💿', '🎵', '🛴', '🎧'], oddIndex: 4 },
  { prompt: 'Spot the odd one out', items: ['🍰', '🧁', '🍩', '🍰', '🧁', '🧱'], oddIndex: 5 },
  { prompt: 'Spot the odd one out', items: ['☀️', '🌤️', '🌅', '🧦', '☀️', '🌅'], oddIndex: 3 },
];

const LUCKY_FORTUNES = [
  'Try the corner seat nobody notices',
  'Order the seasonal special today',
  'Take one candid photo before eating',
  'Pick a spot on a street you never walk',
  'Save room for something sweet',
  'Leave your phone face down for 20 mins',
];

const PHASES = ['Scanning nearby', 'Matching vibes', 'Picking stops', 'Almost ready'];
const LAST_MODE_KEY = 'socialise_last_loading_mode';
const LAST_GAME_KEY = 'socialise_last_loading_game';

function shuffled<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickFreshMode(): ActivityMode {
  const modes: ActivityMode[] = ['questions', 'fact', 'game'];
  let last: string | null = null;
  try {
    last = sessionStorage.getItem(LAST_MODE_KEY);
  } catch {
    // ignore storage errors
  }
  const pool = modes.filter((m) => m !== last);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || 'questions';
  try {
    sessionStorage.setItem(LAST_MODE_KEY, chosen);
  } catch {
    // ignore
  }
  return chosen;
}

function pickFreshGame(): MiniGameKind {
  const games: MiniGameKind[] = ['spark', 'odd', 'lucky'];
  let last: string | null = null;
  try {
    last = sessionStorage.getItem(LAST_GAME_KEY);
  } catch {
    // ignore
  }
  const pool = games.filter((g) => g !== last);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || 'spark';
  try {
    sessionStorage.setItem(LAST_GAME_KEY, chosen);
  } catch {
    // ignore
  }
  return chosen;
}

interface PlanGeneratingViewProps {
  locationLabel: string;
  answers: Record<string, string>;
  onAnswer: (id: string, value: string) => void;
}

export const PlanGeneratingView: React.FC<PlanGeneratingViewProps> = ({
  locationLabel,
  answers,
  onAnswer,
}) => {
  const [phaseIdx, setPhaseIdx] = useState(0);

  // Pick a fresh activity mode & shuffled content on every generation run
  const sessionPlan = useMemo(() => {
    const mode = pickFreshMode();
    const game = pickFreshGame();
    const questions = shuffled(QUICK_QUESTIONS).slice(0, 5);
    const facts = shuffled(DID_YOU_KNOW_FACTS);
    const oddRounds = shuffled(ODD_ROUNDS);
    const fortunes = shuffled(LUCKY_FORTUNES).slice(0, 4);
    return { mode, game, questions, facts, oddRounds, fortunes };
  }, []);

  const [activeMode, setActiveMode] = useState<ActivityMode>(sessionPlan.mode);
  const [qIdx, setQIdx] = useState(0);
  const [factIdx, setFactIdx] = useState(0);

  // Spark reflex mini-game state
  const [sparkPos, setSparkPos] = useState<{ top: number; left: number }>({ top: 45, left: 50 });
  const [sparkScore, setSparkScore] = useState(0);

  // Odd-one-out mini-game state
  const [oddIdx, setOddIdx] = useState(0);
  const [oddScore, setOddScore] = useState(0);
  const [oddFlash, setOddFlash] = useState<'right' | 'wrong' | null>(null);

  // Lucky tile mini-game state
  const [revealedTile, setRevealedTile] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % PHASES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  const currentQ = sessionPlan.questions[qIdx % sessionPlan.questions.length];
  const answeredCount = sessionPlan.questions.filter((q) => Boolean(answers[q.id])).length;
  const allDone = answeredCount >= sessionPlan.questions.length;

  const handlePickQuestion = (opt: string) => {
    onAnswer(currentQ.id, opt);
    window.setTimeout(() => {
      setQIdx((prev) => (prev + 1) % sessionPlan.questions.length);
    }, 150);
  };

  const handleTapSpark = () => {
    setSparkScore((s) => s + 1);
    setSparkPos({
      top: 18 + Math.floor(Math.random() * 64),
      left: 14 + Math.floor(Math.random() * 72),
    });
  };

  const currentOdd = sessionPlan.oddRounds[oddIdx % sessionPlan.oddRounds.length];
  const handlePickOdd = (i: number) => {
    if (i === currentOdd.oddIndex) {
      setOddScore((s) => s + 1);
      setOddFlash('right');
      window.setTimeout(() => {
        setOddFlash(null);
        setOddIdx((prev) => prev + 1);
      }, 280);
    } else {
      setOddFlash('wrong');
      window.setTimeout(() => setOddFlash(null), 260);
    }
  };

  const modeBadge =
    activeMode === 'fact'
      ? { label: 'Did you know?', icon: Lightbulb, color: 'text-[#B45309]' }
      : activeMode === 'game'
        ? { label: 'Quick game', icon: Gamepad2, color: 'text-[#7C3AED]' }
        : { label: 'Quick tap', icon: Sparkles, color: 'text-[#1F6E52]' };
  const ModeIcon = modeBadge.icon;

  const cycleMode = () => {
    const order: ActivityMode[] = ['questions', 'fact', 'game'];
    setActiveMode((curr) => order[(order.indexOf(curr) + 1) % order.length]);
  };

  return (
    <div className="space-y-6 animate-fade-up" role="status" aria-live="polite">
      <div className="card-soft rounded-[2rem] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[380px] sm:min-h-[420px]">
        {/* Left: Smooth orbital loader */}
        <div className="relative lg:col-span-5 p-8 sm:p-10 flex flex-col items-center justify-center text-center min-h-[240px] lg:min-h-[300px] bg-gradient-to-br from-[#FFF1EB]/75 via-[#F7F6F0]/65 to-[#E6F4EE]/75">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <span className="animate-pulse-ring absolute inset-0 rounded-full bg-[#E85D3F]/25" />
            <span
              className="animate-pulse-ring absolute inset-0 rounded-full bg-[#1F6E52]/20"
              style={{ animationDelay: '0.9s' }}
            />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/90 border border-white shadow-[0_10px_28px_rgba(28,27,24,0.08)]">
              <Compass
                className="h-7 w-7 text-[#E85D3F] animate-spin"
                style={{ animationDuration: '4s' }}
              />
            </span>
          </div>

          <p className="mt-5 text-lg font-extrabold text-[#1C1B18] tracking-tight">
            {PHASES[phaseIdx]}
          </p>
          <p className="mt-1 text-xs font-medium text-[#5C5951]">{locationLabel}</p>

          <div className="mt-5 h-1.5 w-36 rounded-full bg-white/70 overflow-hidden">
            <div className="h-full w-full skeleton-shimmer rounded-full" />
          </div>
        </div>

        {/* Right: Varied Question / Did You Know / Mini-Game */}
        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${modeBadge.color}`}
            >
              <ModeIcon className="h-3.5 w-3.5" />
              {modeBadge.label}
            </span>
            <button
              type="button"
              onClick={cycleMode}
              className="inline-flex items-center gap-1 rounded-full glass-pill px-3 py-1 text-[11px] font-semibold text-[#4F4C45] hover:text-[#1C1B18]"
            >
              Switch
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {activeMode === 'questions' && (
            <div key={currentQ.id} className="space-y-4 animate-fade-up">
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#1C1B18] tracking-tight">
                {allDone ? 'Locked in' : currentQ.prompt}
              </h3>

              {!allDone ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQ.options.map((opt) => {
                    const picked = answers[currentQ.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handlePickQuestion(opt)}
                        className={`group flex items-center justify-between rounded-[1.5rem] px-5 py-5 text-left text-base font-bold transition-all ${
                          picked
                            ? 'bg-[#1C1B18] text-white shadow-[0_10px_24px_rgba(28,27,24,0.16)]'
                            : 'bg-white/80 hover:bg-white border border-white/90 hover:border-[#E85D3F]/45 text-[#1C1B18] shadow-[0_4px_14px_rgba(28,27,24,0.04)] hover:-translate-y-0.5'
                        }`}
                      >
                        <span>{opt}</span>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                            picked
                              ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                              : 'border-[#D2CDC2] text-transparent group-hover:border-[#E85D3F]/50'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {sessionPlan.questions.map((q) => (
                    <span
                      key={q.id}
                      className="rounded-full bg-[#1C1B18] text-white px-4 py-2 text-xs font-semibold"
                    >
                      {answers[q.id]}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeMode === 'fact' && (
            <div key={factIdx} className="space-y-4 animate-fade-up">
              <p className="text-lg sm:text-2xl font-bold text-[#1C1B18] leading-snug">
                {sessionPlan.facts[factIdx % sessionPlan.facts.length]}
              </p>
              <button
                type="button"
                onClick={() => setFactIdx((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-white px-4 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-white shadow-sm"
              >
                Next fact
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeMode === 'game' && sessionPlan.game === 'spark' && (
            <div className="space-y-3 animate-fade-up">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-extrabold text-[#1C1B18]">Tap the spark</h3>
                <span className="rounded-full bg-[#1C1B18] px-3 py-1 text-xs font-bold text-white tabular-nums">
                  {sparkScore}
                </span>
              </div>
              <div className="relative h-36 w-full rounded-[1.5rem] bg-white/60 border border-white/85 overflow-hidden">
                <button
                  type="button"
                  onClick={handleTapSpark}
                  aria-label="Tap the spark"
                  style={{ top: `${sparkPos.top}%`, left: `${sparkPos.left}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-[#E85D3F] text-white shadow-[0_8px_24px_rgba(232,93,63,0.45)] transition-all duration-200 hover:scale-110 active:scale-90"
                >
                  <Sparkles className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {activeMode === 'game' && sessionPlan.game === 'odd' && (
            <div key={oddIdx} className="space-y-4 animate-fade-up">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-extrabold text-[#1C1B18]">{currentOdd.prompt}</h3>
                <span className="rounded-full bg-[#1C1B18] px-3 py-1 text-xs font-bold text-white tabular-nums">
                  {oddScore}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {currentOdd.items.map((emoji, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePickOdd(idx)}
                    className={`flex h-16 items-center justify-center rounded-2xl text-2xl transition-all hover:-translate-y-0.5 active:scale-95 ${
                      oddFlash === 'right' && idx === currentOdd.oddIndex
                        ? 'bg-[#E9F4EF] border-2 border-[#1F6E52]'
                        : oddFlash === 'wrong'
                          ? 'bg-red-50/80 border border-red-200'
                          : 'bg-white/85 border border-white hover:border-[#E85D3F]/50 shadow-sm'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeMode === 'game' && sessionPlan.game === 'lucky' && (
            <div className="space-y-4 animate-fade-up">
              <h3 className="text-xl font-extrabold text-[#1C1B18]">Pick a lucky card</h3>
              <div className="grid grid-cols-2 gap-3">
                {sessionPlan.fortunes.map((fortune, idx) => {
                  const open = revealedTile === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setRevealedTile(idx)}
                      className={`min-h-[72px] rounded-2xl px-4 py-3 text-left transition-all ${
                        open
                          ? 'bg-[#1C1B18] text-white shadow-md animate-chip-pop'
                          : 'bg-white/85 hover:bg-white border border-white hover:border-[#E85D3F]/45 text-[#E85D3F] shadow-sm'
                      }`}
                    >
                      {open ? (
                        <span className="text-xs font-semibold leading-snug">{fortune}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                          <Sparkles className="h-4 w-4" />
                          Card {idx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
