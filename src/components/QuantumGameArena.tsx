import React, { useState, useMemo, useRef, useCallback } from 'react';
import { QuantumEngineV76, SingleGateName } from '../lib/quantumEngine';
import quantumBannerImg from '../assets/images/quantum_lab_banner_1795973868474.jpg';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';
type ArenaMode = 'circuit' | 'theory';

interface CircuitChallenge {
  id: string;
  title: string;
  subtitle: string;
  numQubits: number;
  depolarizingProb: number;
  readoutErrorProb: number;
  targetProbs: Record<string, number>;
  parGates: number;
  hint: string;
  points: number;
}

const CHALLENGES: CircuitChallenge[] = [
  {
    id: 'superposition',
    title: 'Single-Qubit Superposition',
    subtitle: 'Create an equal 50% |00⟩ + 50% |01⟩ state by placing a Hadamard gate on q0.',
    numQubits: 2,
    depolarizingProb: 0,
    readoutErrorProb: 0,
    targetProbs: { '00': 0.5, '01': 0.5 },
    parGates: 1,
    hint: 'Apply H on Qubit q0.',
    points: 60,
  },
  {
    id: 'bell-pair',
    title: 'Bell Entanglement (Φ+)',
    subtitle: 'Entangle q0 and q1 so only |00⟩ (50%) and |11⟩ (50%) remain.',
    numQubits: 2,
    depolarizingProb: 0,
    readoutErrorProb: 0,
    targetProbs: { '00': 0.5, '11': 0.5 },
    parGates: 2,
    hint: 'Apply H on q0, then CNOT (ctrl q0 -> target q1).',
    points: 90,
  },
  {
    id: 'bell-anti',
    title: 'Anti-Correlated Bell (Ψ+)',
    subtitle: 'Prepare 50% |01⟩ and 50% |10⟩ using superposition, entanglement, and a bit flip.',
    numQubits: 2,
    depolarizingProb: 0,
    readoutErrorProb: 0,
    targetProbs: { '01': 0.5, '10': 0.5 },
    parGates: 3,
    hint: 'Apply H on q0, CNOT (q0 -> q1), then X on q1.',
    points: 110,
  },
  {
    id: 'ghz-3',
    title: '3-Qubit GHZ State',
    subtitle: 'Synchronize all 3 qubits into an entangled 50% |000⟩ + 50% |111⟩ GHZ cat state.',
    numQubits: 3,
    depolarizingProb: 0.01,
    readoutErrorProb: 0.01,
    targetProbs: { '000': 0.5, '111': 0.5 },
    parGates: 3,
    hint: 'Apply H on q0, CNOT (q0 -> q1), then CNOT (q0 -> q2).',
    points: 150,
  },
];

const THEORY_QUESTIONS = [
  {
    q: 'What is the Planck-Einstein relation for photon energy?',
    options: ['E = hf', 'E = mc²', 'F = ma', 'PV = nRT'],
    correct: 0,
    explanation: 'E = hf links photon energy linearly to electromagnetic frequency.',
  },
  {
    q: 'Which matrix gate places a |0⟩ qubit into equal superposition (|0⟩ + |1⟩)/√2?',
    options: ['Hadamard (H)', 'Pauli-Z (Z)', 'Identity (I)', 'Phase-S (S)'],
    correct: 0,
    explanation: 'The Hadamard gate H maps |0⟩ → (|0⟩ + |1⟩)/√2.',
  },
  {
    q: 'In QuantumEngineV76, what does a CNOT gate do when the control qubit is |1⟩?',
    options: [
      'Flips the target qubit amplitude between |0⟩ and |1⟩',
      'Measures and collapses all qubits to 0',
      'Applies a global phase of π/4 only',
      'Resets the statevector norm to 0',
    ],
    correct: 0,
    explanation: 'CNOT applies Pauli-X to the target qubit conditioned on control = |1⟩.',
  },
  {
    q: 'What does Heisenberg’s Uncertainty Principle fundamentally constrain?',
    options: [
      'Simultaneous precision of position Δx and momentum Δp (ΔxΔp ≥ ħ/2)',
      'Maximum voltage across a superconductor',
      'Conservation of angular momentum in closed orbits',
      'Thermal conductivity of silicon wafers',
    ],
    correct: 0,
    explanation: 'ΔxΔp ≥ ħ/2 sets a fundamental quantum limit on conjugate pairs.',
  },
];

interface QuantumGameArenaProps {
  emaxLevel: number;
  emaxScore: number;
  onAwardPoints: (points: number, sourceLabel: string) => void;
}

export const QuantumGameArena: React.FC<QuantumGameArenaProps> = ({
  emaxLevel,
  emaxScore,
  onAwardPoints,
}) => {
  const [arenaMode, setArenaMode] = useState<ArenaMode>('circuit');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [selectedQubit, setSelectedQubit] = useState(0);
  const [cnotTarget, setCnotTarget] = useState(1);
  const [gateSequence, setGateSequence] = useState<
    Array<{ type: 'single'; gate: SingleGateName; target: number } | { type: 'rz'; target: number; angle: number } | { type: 'cnot'; control: number; target: number }>
  >([]);
  const [shotResults, setShotResults] = useState<Record<string, number> | null>(null);
  const [muted, setMuted] = useState(false);
  const [roundOutcome, setRoundOutcome] = useState<{ fidelity: number; earned: number; passed: boolean } | null>(null);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [theoryIdx, setTheoryIdx] = useState(0);
  const [theorySelected, setTheorySelected] = useState<number | null>(null);
  const [theoryFeedback, setTheoryFeedback] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const challenge = CHALLENGES[challengeIdx % CHALLENGES.length];

  const playTone = useCallback(
    (freq: number, duration = 0.08, type: OscillatorType = 'sine') => {
      if (muted) return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // ignore audio errors
      }
    },
    [muted]
  );

  // Compute deterministic ideal statevector & noisy preview via QuantumEngineV76
  const simulation = useMemo(() => {
    const idealEngine = new QuantumEngineV76(challenge.numQubits);
    for (const op of gateSequence) {
      if (op.type === 'single') {
        const method = op.gate.toLowerCase() as 'h' | 'x' | 'y' | 'z' | 's' | 't';
        idealEngine[method](op.target);
      } else if (op.type === 'rz') {
        idealEngine.rz(op.target, op.angle);
      } else if (op.type === 'cnot' && op.control !== op.target) {
        idealEngine.cnot(op.control, op.target);
      }
    }

    const probs = idealEngine.probabilities();
    const stateEntries = probs.map((p, idx) => ({
      bits: idealEngine.formatBitstring(idx),
      prob: p,
      re: idealEngine.state[idx].re,
      im: idealEngine.state[idx].im,
    }));

    // Classical fidelity (Bhattacharyya overlap) against target probability distribution
    let overlap = 0;
    for (const entry of stateEntries) {
      const targetP = challenge.targetProbs[entry.bits] ?? 0;
      overlap += Math.sqrt(entry.prob * targetP);
    }
    const fidelity = Math.min(100, Math.round(overlap * overlap * 100));

    return {
      engine: idealEngine,
      stateEntries,
      normSq: idealEngine.normSquared(),
      fidelity,
    };
  }, [challenge, gateSequence]);

  const startCircuitGame = () => {
    setChallengeIdx(0);
    setStreak(0);
    setLives(3);
    setGateSequence([]);
    setShotResults(null);
    setRoundOutcome(null);
    setSelectedQubit(0);
    setCnotTarget(1);
    setGameState('PLAYING');
    playTone(520, 0.12);
  };

  const applySingleGate = (gate: SingleGateName) => {
    if (gameState !== 'PLAYING') return;
    setGateSequence((prev) => [...prev, { type: 'single', gate, target: selectedQubit }]);
    setShotResults(null);
    playTone(gate === 'H' ? 660 : 480, 0.06);
  };

  const applyRzGate = () => {
    if (gameState !== 'PLAYING') return;
    setGateSequence((prev) => [...prev, { type: 'rz', target: selectedQubit, angle: Math.PI / 2 }]);
    setShotResults(null);
    playTone(587, 0.06);
  };

  const applyCnotGate = () => {
    if (gameState !== 'PLAYING') return;
    if (selectedQubit === cnotTarget) {
      playTone(220, 0.12, 'sawtooth');
      return;
    }
    setGateSequence((prev) => [...prev, { type: 'cnot', control: selectedQubit, target: cnotTarget }]);
    setShotResults(null);
    playTone(784, 0.08);
  };

  const loadPreset = (preset: 'bell' | 'ghz') => {
    if (preset === 'bell') {
      setGateSequence([
        { type: 'single', gate: 'H', target: 0 },
        { type: 'cnot', control: 0, target: 1 },
      ]);
    } else {
      const seq: typeof gateSequence = [{ type: 'single', gate: 'H', target: 0 }];
      for (let q = 1; q < challenge.numQubits; q++) {
        seq.push({ type: 'cnot', control: 0, target: q });
      }
      setGateSequence(seq);
    }
    setShotResults(null);
    playTone(640, 0.08);
  };

  const handleRunShots = () => {
    // Run NISQ noisy engine for sampling shots
    const noisyEngine = new QuantumEngineV76(challenge.numQubits, {
      depolarizingProb: challenge.depolarizingProb,
      readoutErrorProb: challenge.readoutErrorProb,
    });
    for (const op of gateSequence) {
      if (op.type === 'single') {
        const method = op.gate.toLowerCase() as 'h' | 'x' | 'y' | 'z' | 's' | 't';
        noisyEngine[method](op.target);
      } else if (op.type === 'rz') {
        noisyEngine.rz(op.target, op.angle);
      } else if (op.type === 'cnot' && op.control !== op.target) {
        noisyEngine.cnot(op.control, op.target);
      }
    }
    setShotResults(noisyEngine.sample(1024));
    playTone(880, 0.07);
  };

  const handleVerifyCircuit = () => {
    const passed = simulation.fidelity >= 95;
    if (passed) {
      const efficiencyBonus = gateSequence.length <= challenge.parGates ? 25 : 0;
      const earned = challenge.points + efficiencyBonus;
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setRoundOutcome({ fidelity: simulation.fidelity, earned, passed: true });
      onAwardPoints(earned, `Quantum Circuit: ${challenge.title}`);
      playTone(880, 0.16);
      setGameState('ROUND_SUMMARY');
    } else {
      const nextLives = lives - 1;
      setLives(nextLives);
      setStreak(0);
      setRoundOutcome({ fidelity: simulation.fidelity, earned: 0, passed: false });
      playTone(190, 0.18, 'sawtooth');
      if (nextLives <= 0) {
        setGameState('GAME_OVER');
      } else {
        setGameState('ROUND_SUMMARY');
      }
    }
  };

  const handleNextChallenge = () => {
    if (roundOutcome?.passed) {
      setChallengeIdx((i) => (i + 1) % CHALLENGES.length);
      setGateSequence([]);
    }
    setShotResults(null);
    setRoundOutcome(null);
    setSelectedQubit(0);
    setCnotTarget(1);
    setGameState('PLAYING');
  };

  const handleTheorySubmit = () => {
    if (theorySelected === null) return;
    const current = THEORY_QUESTIONS[theoryIdx % THEORY_QUESTIONS.length];
    if (theorySelected === current.correct) {
      playTone(760, 0.12);
      setTheoryFeedback(`Correct (+50 pts): ${current.explanation}`);
      onAwardPoints(50, 'EMAX Quantum Theory');
    } else {
      playTone(210, 0.14, 'sawtooth');
      setTheoryFeedback(`Not quite. ${current.explanation}`);
    }
    setTheorySelected(null);
    setTheoryIdx((i) => (i + 1) % THEORY_QUESTIONS.length);
  };

  return (
    <section className="mt-4 space-y-4">
      <div className="glass-card rounded-3xl overflow-hidden border border-cyan-500/20">
        {/* Header Bar */}
        <div className="p-5 md:p-6 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold text-cyan-400 tracking-wider uppercase">
              QuantumEngine v7.6 • Statevector Arena
            </p>
            <h2 className="text-xl md:text-2xl font-extrabold text-white mt-0.5">
              Quantum Circuit &amp; EMAX Mastery
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setArenaMode('circuit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  arenaMode === 'circuit' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Circuit Puzzle
              </button>
              <button
                onClick={() => setArenaMode('theory')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  arenaMode === 'theory' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                EMAX Theory
              </button>
            </div>

            <button
              onClick={() => setMuted(!muted)}
              className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
              title={muted ? 'Unmute synth audio' : 'Mute synth audio'}
            >
              <i className={`fa-solid ${muted ? 'fa-volume-xmark text-rose-400' : 'fa-volume-high text-cyan-400'}`} />
            </button>

            <div className="bg-slate-950 border border-cyan-500/30 px-4 py-2 rounded-xl flex items-center gap-4 tabular-nums">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Level</span>
                <span className="text-sm font-bold text-cyan-300">LVL {emaxLevel}</span>
              </div>
              <div className="border-l border-slate-800 pl-4">
                <span className="text-[10px] text-slate-400 block uppercase">Score</span>
                <span className="text-sm font-bold text-emerald-300">{emaxScore} pts</span>
              </div>
            </div>
          </div>
        </div>

        {/* Circuit Game State Machine */}
        {arenaMode === 'circuit' && (
          <div className="p-5 md:p-6">
            {gameState === 'TITLE_MENU' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 aspect-video">
                  <img
                    src={quantumBannerImg}
                    alt="Optical quantum processor table"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white">
                    Synthesize Superposition &amp; Entanglement
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Place Hadamard, Pauli, Phase, and CNOT gates onto real multi-qubit statevectors powered by QuantumEngine v7.6. Match target probability distributions under NISQ noise to level up your EMAX rank.
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs bg-slate-950/80 p-3 rounded-xl border border-slate-800 tabular-nums">
                    <div>
                      <span className="text-slate-400 block">Stages</span>
                      <strong className="text-white">{CHALLENGES.length}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Qubits</span>
                      <strong className="text-cyan-300">2 – 3</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Target</span>
                      <strong className="text-emerald-300">≥ 95%</strong>
                    </div>
                  </div>
                  <button
                    onClick={startCircuitGame}
                    className="w-full min-h-[48px] bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm rounded-xl transition active:scale-[0.99]"
                  >
                    Start Quantum Circuit Challenge
                  </button>
                </div>
              </div>
            )}

            {gameState === 'PLAYING' && (
              <div className="space-y-5">
                {/* Mission Strip */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-3 text-xs text-cyan-400 font-mono">
                      <span>STAGE {(challengeIdx % CHALLENGES.length) + 1}/{CHALLENGES.length}</span>
                      <span>•</span>
                      <span className="tabular-nums">LIVES: {'♥'.repeat(lives)}{'♡'.repeat(Math.max(0, 3 - lives))}</span>
                      <span>•</span>
                      <span className="tabular-nums">STREAK: {streak}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">{challenge.title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5">{challenge.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setGameState('PAUSED')}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                    >
                      Pause
                    </button>
                    <button
                      onClick={() => {
                        setGateSequence([]);
                        setShotResults(null);
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                    >
                      Clear Circuit
                    </button>
                  </div>
                </div>

                {/* Two-Zone Circuit Stage */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Gate Palette & Qubit Wires */}
                  <div className="lg:col-span-7 space-y-4 bg-slate-950/75 p-4 rounded-2xl border border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                        1. Select Target Qubit
                      </span>
                      <div className="flex gap-2">
                        {Array.from({ length: challenge.numQubits }, (_, q) => (
                          <button
                            key={q}
                            onClick={() => setSelectedQubit(q)}
                            className={`min-w-[52px] min-h-[44px] px-3 rounded-xl font-mono text-xs font-bold border transition ${
                              selectedQubit === q
                                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-500/40'
                            }`}
                          >
                            q{q}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Gate Buttons (>= 44px touch targets) */}
                    <div>
                      <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                        2. Apply Quantum Gates
                      </span>
                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                        {(['H', 'X', 'Y', 'Z', 'S', 'T'] as SingleGateName[]).map((g) => (
                          <button
                            key={g}
                            onClick={() => applySingleGate(g)}
                            className="min-h-[48px] rounded-xl bg-slate-900 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-400 text-white font-mono font-bold text-sm transition active:scale-95"
                          >
                            {g}
                          </button>
                        ))}
                        <button
                          onClick={applyRzGate}
                          className="min-h-[48px] rounded-xl bg-slate-900 hover:bg-indigo-500/20 border border-slate-700 hover:border-indigo-400 text-indigo-300 font-mono font-bold text-xs transition active:scale-95"
                        >
                          RZ(π/2)
                        </button>
                      </div>
                    </div>

                    {/* CNOT & Presets */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 font-mono">CNOT ctrl q{selectedQubit} →</span>
                        <select
                          value={cnotTarget}
                          onChange={(e) => setCnotTarget(Number(e.target.value))}
                          className="min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 text-xs text-white font-mono"
                        >
                          {Array.from({ length: challenge.numQubits }, (_, q) => (
                            <option key={q} value={q}>
                              q{q}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={applyCnotGate}
                          className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-mono font-bold text-xs transition"
                        >
                          + CNOT
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => loadPreset('bell')}
                          className="min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs text-cyan-300 font-semibold"
                        >
                          Bell Preset
                        </button>
                        <button
                          onClick={() => loadPreset('ghz')}
                          className="min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs text-purple-300 font-semibold"
                        >
                          GHZ Preset
                        </button>
                      </div>
                    </div>

                    {/* Qubit Wire Visualizer */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                        <span>CIRCUIT WIRES ({gateSequence.length} gates • Par {challenge.parGates})</span>
                        <span>‖ψ‖² = {simulation.normSq.toFixed(4)}</span>
                      </div>
                      <div className="space-y-2 bg-slate-900/90 p-3 rounded-xl border border-slate-800 overflow-x-auto">
                        {Array.from({ length: challenge.numQubits }, (_, q) => (
                          <div key={q} className="flex items-center gap-2 min-w-[320px]">
                            <span className="text-xs font-mono font-bold text-cyan-300 w-10">|0⟩ q{q}</span>
                            <div className="flex-1 h-9 bg-slate-950/70 rounded-lg border border-slate-800 flex items-center gap-1.5 px-2 overflow-x-auto">
                              {gateSequence.length === 0 ? (
                                <span className="text-[11px] text-slate-500 font-mono">─── wire idle ───</span>
                              ) : (
                                gateSequence.map((op, idx) => {
                                  if (op.type === 'cnot') {
                                    if (op.control === q) {
                                      return (
                                        <span key={idx} className="px-2 py-0.5 rounded bg-indigo-500/30 border border-indigo-400 text-[11px] font-mono text-indigo-200">
                                          ●→q{op.target}
                                        </span>
                                      );
                                    }
                                    if (op.target === q) {
                                      return (
                                        <span key={idx} className="px-2 py-0.5 rounded bg-indigo-500/30 border border-indigo-400 text-[11px] font-mono text-indigo-200">
                                          ⊕
                                        </span>
                                      );
                                    }
                                    return (
                                      <span key={idx} className="px-2 py-0.5 text-[11px] font-mono text-slate-600">
                                        │
                                      </span>
                                    );
                                  }
                                  if (op.target === q) {
                                    return (
                                      <span key={idx} className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400 text-[11px] font-mono text-cyan-200 font-bold">
                                        {op.type === 'rz' ? 'RZ' : op.gate}
                                      </span>
                                    );
                                  }
                                  return (
                                    <span key={idx} className="px-2 py-0.5 text-[11px] font-mono text-slate-700">
                                      ─
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right: Live Statevector Probabilities & Shot Sampler */}
                  <div className="lg:col-span-5 flex flex-col justify-between bg-slate-950/75 p-4 rounded-2xl border border-slate-800 space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                          Statevector Probabilities
                        </span>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            simulation.fidelity >= 95 ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          Fidelity: {simulation.fidelity}%
                        </span>
                      </div>

                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {simulation.stateEntries.map((entry) => {
                          const targetP = challenge.targetProbs[entry.bits] ?? 0;
                          const pct = Math.round(entry.prob * 100);
                          const shotCount = shotResults ? shotResults[entry.bits] || 0 : null;
                          return (
                            <div key={entry.bits} className="space-y-1 text-xs">
                              <div className="flex items-center justify-between font-mono tabular-nums">
                                <span className="text-slate-200">
                                  |{entry.bits}⟩
                                  {targetP > 0 && (
                                    <span className="ml-2 text-[10px] text-emerald-400">
                                      target {Math.round(targetP * 100)}%
                                    </span>
                                  )}
                                </span>
                                <span className="text-cyan-300">
                                  {pct}%{shotCount !== null ? ` (${shotCount}/1024)` : ''}
                                </span>
                              </div>
                              <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-200 ${
                                    targetP > 0 ? 'bg-emerald-400' : 'bg-cyan-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <p className="text-[11px] text-slate-400">
                        Hint: {challenge.hint}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={handleRunShots}
                        className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold border border-cyan-500/30 transition"
                      >
                        Sample 1024 Shots
                      </button>
                      <button
                        onClick={handleVerifyCircuit}
                        className="min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition"
                      >
                        Verify Target State
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {gameState === 'PAUSED' && (
              <div className="text-center py-10 space-y-4">
                <h3 className="text-xl font-bold text-white">Simulation Paused</h3>
                <p className="text-xs text-slate-400">
                  Current Stage: {challenge.title} • Current Fidelity: {simulation.fidelity}%
                </p>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={() => setGameState('PLAYING')}
                    className="min-h-[44px] px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
                  >
                    Resume Challenge
                  </button>
                  <button
                    onClick={() => setGameState('TITLE_MENU')}
                    className="min-h-[44px] px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs"
                  >
                    Exit to Menu
                  </button>
                </div>
              </div>
            )}

            {gameState === 'ROUND_SUMMARY' && roundOutcome && (
              <div className="text-center py-8 space-y-4 max-w-md mx-auto">
                <h3 className={`text-xl font-extrabold ${roundOutcome.passed ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {roundOutcome.passed ? 'Quantum Target Matched!' : 'State Fidelity Below 95%'}
                </h3>
                <p className="text-xs text-slate-300 tabular-nums">
                  Measured Fidelity: <strong>{roundOutcome.fidelity}%</strong>
                  {roundOutcome.passed ? ` • Earned +${roundOutcome.earned} EMAX pts` : ` • Hint: ${challenge.hint}`}
                </p>
                <button
                  onClick={handleNextChallenge}
                  className="min-h-[46px] px-8 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs"
                >
                  {roundOutcome.passed ? 'Next Quantum Challenge' : 'Retry Stage'}
                </button>
              </div>
            )}

            {gameState === 'GAME_OVER' && (
              <div className="text-center py-8 space-y-4 max-w-md mx-auto">
                <h3 className="text-xl font-extrabold text-rose-400">Decoherence Limit Reached</h3>
                <p className="text-xs text-slate-300">
                  Your cumulative EMAX Level ({emaxLevel}) and score ({emaxScore} pts) are saved. Reset lives to run another quantum circuit set.
                </p>
                <button
                  onClick={startCircuitGame}
                  className="min-h-[46px] px-8 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs"
                >
                  Restart Quantum Arena
                </button>
              </div>
            )}
          </div>
        )}

        {/* EMAX Theory Mode */}
        {arenaMode === 'theory' && (
          <div className="p-5 md:p-6 space-y-4">
            <div className="bg-slate-950/90 p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between text-xs text-cyan-400 font-mono">
                <span>THEORY CHALLENGE #{theoryIdx + 1}</span>
                <span>+50 PTS PER MASTERY</span>
              </div>
              <p className="text-sm font-semibold text-white">
                {THEORY_QUESTIONS[theoryIdx % THEORY_QUESTIONS.length].q}
              </p>
              <div className="space-y-2">
                {THEORY_QUESTIONS[theoryIdx % THEORY_QUESTIONS.length].options.map((opt, idx) => (
                  <label
                    key={idx}
                    className={`flex items-center gap-3 min-h-[46px] p-3.5 rounded-xl border cursor-pointer text-xs transition ${
                      theorySelected === idx
                        ? 'bg-cyan-950/60 border-cyan-400 text-white'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="theory-opt"
                      checked={theorySelected === idx}
                      onChange={() => setTheorySelected(idx)}
                      className="accent-cyan-400"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
              {theoryFeedback && (
                <div className="p-3 rounded-xl bg-slate-900 border border-cyan-500/30 text-xs text-cyan-200">
                  {theoryFeedback}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  onClick={handleTheorySubmit}
                  className="min-h-[44px] px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
                >
                  Submit Quantum Answer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
