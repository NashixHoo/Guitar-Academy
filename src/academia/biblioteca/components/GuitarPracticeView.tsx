import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GuitarChordPracticeModeId,
  GuitarCompetencyId,
  UserProgress,
} from '../../../types';
import { GuitarChordPosition, GuitarChordFamilyId } from '../instruments/guitarra/guitarTypes';
import {
  getPositionsForGuitarChord,
  GUITAR_FAMILY_LIST,
  TWELVE_GUITAR_ROOTS,
} from '../instruments/guitarra/guitarLibrary';
import { resolveGuitarNoteAtFret, GUITAR_CHORD_FORMULAS } from '../instruments/guitarra/guitarChordEngine';
import {
  buildAdvancedCagedMap,
  buildSpacedReviewQueue,
  evaluateGuitarChordMastery,
  evaluateGuitarCompetencies,
  generateChordFormationDrills,
  generateChordTransitionSequences,
  generateEarProgressionDrills,
  generateHarmonicSubstitutions,
  generateMemorizationDrills,
  generateNeckMasteryDrills,
  generateRhythmPrograms,
  getDefaultPracticePosition,
  GUITAR_PRACTICE_MODE_META,
  PRACTICE_CURRICULUM_LEVELS,
} from '../instruments/guitarra/guitarPracticeEngine';
import { GuitarChordDiagram, GuitarDiagramLabelMode } from './GuitarChordDiagram';
import { GuitarWholeNeckView } from './GuitarWholeNeckView';
import { audioEngine } from '../../../audio/audioEngine';
import { storageService } from '../../../services/storageService';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Ear,
  Eye,
  EyeOff,
  GraduationCap,
  Guitar,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';

interface GuitarPracticeViewProps {
  progress: UserProgress;
  onUpdateProgress: (updated: UserProgress) => void;
  initialPosition?: GuitarChordPosition | null;
  hasLibraryOrigin?: boolean;
  onConsultInLibrary: (position: GuitarChordPosition) => void;
  onReturnToLibrary?: () => void;
}

export const GuitarPracticeView: React.FC<GuitarPracticeViewProps> = ({
  progress,
  onUpdateProgress,
  initialPosition,
  hasLibraryOrigin = false,
  onConsultInLibrary,
  onReturnToLibrary,
}) => {
  const [activePosition, setActivePosition] = useState<GuitarChordPosition>(
    () => initialPosition || getDefaultPracticePosition('standard')
  );
  const [activeLevel, setActiveLevel] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [activeMode, setActiveMode] = useState<GuitarChordPracticeModeId>('chord_formation');
  const [labelMode, setLabelMode] = useState<GuitarDiagramLabelMode>('fingers');
  const [showWholeNeck, setShowWholeNeck] = useState(false);

  // Sync when arriving from Biblioteca Musical with a specific position
  useEffect(() => {
    if (initialPosition) {
      setActivePosition(initialPosition);
    }
  }, [initialPosition]);

  // Quick Chord & Position Selector (uses Single Source of Truth)
  const positionsForCurrentChord = useMemo(
    () =>
      getPositionsForGuitarChord(
        activePosition.root,
        activePosition.familyId,
        activePosition.tuningId
      ),
    [activePosition.root, activePosition.familyId, activePosition.tuningId]
  );

  const spacedReviewQueue = useMemo(
    () => buildSpacedReviewQueue(progress, activePosition.tuningId),
    [progress, activePosition.tuningId]
  );

  const competencySummary = useMemo(
    () => evaluateGuitarCompetencies(progress),
    [progress]
  );

  const currentStats = progress.guitarChordPractice?.positions?.[activePosition.id];
  const masteryEval = useMemo(
    () => evaluateGuitarChordMastery(currentStats),
    [currentStats]
  );

  // Feedback state shared across active drill
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
  } | null>(null);

  // --- Mode A: Formação de Acordes ---
  const formationDrills = useMemo(
    () => generateChordFormationDrills(activePosition),
    [activePosition]
  );
  const [formationIdx, setFormationIdx] = useState(0);
  const [selectedNoteChips, setSelectedNoteChips] = useState<string[]>([]);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

  // --- Mode B: Trocas & CAGED Avançado ---
  const transitionSequences = useMemo(
    () => generateChordTransitionSequences(activePosition),
    [activePosition]
  );
  const cagedCards = useMemo(
    () =>
      buildAdvancedCagedMap(
        activePosition.root,
        activePosition.familyId,
        activePosition.tuningId
      ),
    [activePosition]
  );
  const [transitionSeqIdx, setTransitionSeqIdx] = useState(0);
  const [transitionStepIdx, setTransitionStepIdx] = useState(0);

  // --- Mode C: Domínio do Braço ---
  const neckDrills = useMemo(
    () => generateNeckMasteryDrills(activePosition),
    [activePosition]
  );
  const [neckIdx, setNeckIdx] = useState(0);
  const [selectedRootFrets, setSelectedRootFrets] = useState<number[]>([]);

  // --- Mode D: Memorização & Ouvido (Visual, Acordes, Progressões Nível 4) ---
  const memorizationDrills = useMemo(
    () => generateMemorizationDrills(activePosition),
    [activePosition]
  );
  const earProgressionDrills = useMemo(
    () => generateEarProgressionDrills(activePosition),
    [activePosition]
  );
  const [memoSubMode, setMemoSubMode] = useState<'chord' | 'progression'>('chord');
  const [memoIdx, setMemoIdx] = useState(0);
  const [earProgIdx, setEarProgIdx] = useState(0);
  const [isPlayingEarProg, setIsPlayingEarProg] = useState(false);
  const earProgTimersRef = useRef<number[]>([]);

  // --- Mode E: Prática Rítmica & Substituições Harmônicas (Nível 5) ---
  const substitutions = useMemo(
    () => generateHarmonicSubstitutions(activePosition),
    [activePosition]
  );
  const rhythmPrograms = useMemo(
    () => generateRhythmPrograms(activePosition),
    [activePosition]
  );
  const [rhythmProgramIdx, setRhythmProgramIdx] = useState(0);
  const activeRhythmProgram = rhythmPrograms[rhythmProgramIdx] || rhythmPrograms[0];

  const [bpm, setBpm] = useState<number>(72);
  const [isMetronomeRunning, setIsMetronomeRunning] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [currentChordBeatIndex, setCurrentChordBeatIndex] = useState(0);
  const [autoSpeedIncrement, setAutoSpeedIncrement] = useState(true);
  const [playChordOnBeatOne, setPlayChordOnBeatOne] = useState(true);

  const beatCounterRef = useRef(0);
  const rhythmConfigRef = useRef({
    positions: activeRhythmProgram?.positions || [activePosition],
    beatsPerChord: activeRhythmProgram?.beatsPerChord || 4,
    autoAdvanceBars: activeRhythmProgram?.autoAdvanceBars || 4,
    bpmStep: activeRhythmProgram?.bpmStep || 5,
    targetBpm: activeRhythmProgram?.targetBpm || 115,
    autoSpeedIncrement,
    playChordOnBeatOne,
  });

  useEffect(() => {
    rhythmConfigRef.current = {
      positions: activeRhythmProgram?.positions || [activePosition],
      beatsPerChord: activeRhythmProgram?.beatsPerChord || 4,
      autoAdvanceBars: activeRhythmProgram?.autoAdvanceBars || 4,
      bpmStep: activeRhythmProgram?.bpmStep || 5,
      targetBpm: activeRhythmProgram?.targetBpm || 115,
      autoSpeedIncrement,
      playChordOnBeatOne,
    };
  }, [activeRhythmProgram, activePosition, autoSpeedIncrement, playChordOnBeatOne]);

  // Reset drill states whenever chord/position changes
  useEffect(() => {
    setFeedback(null);
    setFormationIdx(0);
    setSelectedNoteChips([]);
    setSelectedOptionId(null);
    setTransitionSeqIdx(0);
    setTransitionStepIdx(0);
    setNeckIdx(0);
    setSelectedRootFrets([]);
    setMemoIdx(0);
    setEarProgIdx(0);
    setRhythmProgramIdx(0);
    setCurrentChordBeatIndex(0);
    beatCounterRef.current = 0;
  }, [activePosition.id]);

  useEffect(() => {
    return () => {
      audioEngine.stopMetronome();
      earProgTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const stopMetronomeSafely = () => {
    audioEngine.stopMetronome();
    setIsMetronomeRunning(false);
    setCurrentBeat(0);
  };

  const toggleMetronome = () => {
    if (isMetronomeRunning) {
      stopMetronomeSafely();
      return;
    }

    beatCounterRef.current = 0;
    setCurrentChordBeatIndex(0);
    audioEngine.startMetronome(bpm, 4, 'quarter', true, (beatIdx) => {
      setCurrentBeat(beatIdx);
      const cfg = rhythmConfigRef.current;
      const totalChords = Math.max(1, cfg.positions.length);
      const totalBeatsPlayed = beatCounterRef.current;
      const activeChordPosIdx =
        Math.floor(totalBeatsPlayed / cfg.beatsPerChord) % totalChords;
      setCurrentChordBeatIndex(activeChordPosIdx);

      if (cfg.playChordOnBeatOne && totalBeatsPlayed % cfg.beatsPerChord === 0) {
        const chordObj = cfg.positions[activeChordPosIdx];
        if (chordObj) {
          const freqs = chordObj.stringNotes.map((sn) => sn.frequencyHz);
          if (freqs.length > 0) {
            audioEngine.playChord(freqs, false, 26, 'guitar');
          }
        }
      }

      beatCounterRef.current = totalBeatsPlayed + 1;

      const cycleBeats = cfg.beatsPerChord * totalChords * cfg.autoAdvanceBars;
      if (
        cfg.autoSpeedIncrement &&
        cycleBeats > 0 &&
        beatCounterRef.current > 0 &&
        beatCounterRef.current % cycleBeats === 0
      ) {
        setBpm((prev) => {
          const next = Math.min(cfg.targetBpm, prev + cfg.bpmStep);
          if (next !== prev) {
            audioEngine.updateMetronomeParams(next);
          }
          return next;
        });
      }
    });
    setIsMetronomeRunning(true);
  };

  const handleAdjustBpm = (delta: number) => {
    setBpm((prev) => {
      const next = Math.max(40, Math.min(200, prev + delta));
      if (isMetronomeRunning) {
        audioEngine.updateMetronomeParams(next);
      }
      return next;
    });
  };

  const recordDrillResult = (
    mode: GuitarChordPracticeModeId,
    isCorrect: boolean,
    durationSeconds: number = 20,
    posOverride?: GuitarChordPosition,
    competencyOverride?: GuitarCompetencyId,
    levelOverride?: number
  ) => {
    const target = posOverride || activePosition;
    const updated = storageService.recordGuitarChordPracticeAttempt({
      positionId: target.id,
      chordKey: `${target.root}:${target.familyId}`,
      symbol: target.symbol,
      mode,
      competency: competencyOverride,
      level: levelOverride || activeLevel,
      isCorrect,
      bpm: isMetronomeRunning ? bpm : undefined,
      durationSeconds,
    });
    onUpdateProgress(updated);
  };

  const handleSelectCurriculumLevel = (levelNum: 1 | 2 | 3 | 4 | 5) => {
    const def = PRACTICE_CURRICULUM_LEVELS.find((l) => l.level === levelNum);
    if (!def) return;
    if (activeMode === 'rhythm_practice' && def.targetMode !== 'rhythm_practice') {
      stopMetronomeSafely();
    }
    setActiveLevel(levelNum);
    setActiveMode(def.targetMode);
    setFeedback(null);
    setSelectedOptionId(null);
    if (levelNum === 1) {
      setMemoSubMode('chord');
      setMemoIdx(0);
    } else if (levelNum === 4) {
      setMemoSubMode('progression');
      setEarProgIdx(0);
    }
  };

  const playProgressionSequence = (positions: GuitarChordPosition[]) => {
    earProgTimersRef.current.forEach((t) => window.clearTimeout(t));
    earProgTimersRef.current = [];
    if (positions.length === 0) return;

    setIsPlayingEarProg(true);
    positions.forEach((pos, idx) => {
      const timer = window.setTimeout(() => {
        const freqs = pos.stringNotes.map((sn) => sn.frequencyHz);
        if (freqs.length > 0) {
          audioEngine.playChord(freqs, false, 28, 'guitar');
        }
        if (idx === positions.length - 1) {
          const endTimer = window.setTimeout(() => setIsPlayingEarProg(false), 950);
          earProgTimersRef.current.push(endTimer);
        }
      }, idx * 1050);
      earProgTimersRef.current.push(timer);
    });
  };

  const handleSwitchChord = (root: string, familyId: GuitarChordFamilyId) => {
    const candidates = getPositionsForGuitarChord(root, familyId, activePosition.tuningId);
    if (candidates.length > 0) {
      setActivePosition(candidates[0]);
    }
  };

  const playPositionAudio = (pos: GuitarChordPosition, arpeggio: boolean = false) => {
    const freqs = pos.stringNotes.map((sn) => sn.frequencyHz);
    if (freqs.length > 0) {
      audioEngine.playChord(freqs, arpeggio, arpeggio ? 150 : 28, 'guitar');
    }
  };

  const activeFormationDrill = formationDrills[formationIdx] || formationDrills[0];
  const activeTransitionSeq = transitionSequences[transitionSeqIdx] || transitionSequences[0];
  const activeNeckDrill = neckDrills[neckIdx] || neckDrills[0];
  const activeMemoDrill = memorizationDrills[memoIdx] || memorizationDrills[0];
  const activeEarProgDrill = earProgressionDrills[earProgIdx] || earProgressionDrills[0];

  const handleVerifyFormationDrill = () => {
    if (!activeFormationDrill) return;
    if (activeFormationDrill.kind === 'notes_selection') {
      const expected = [...(activeFormationDrill.expectedNotes || [])].sort();
      const chosen = [...selectedNoteChips].sort();
      const isCorrect =
        expected.length === chosen.length &&
        expected.every((val, i) => val === chosen[i]);
      setFeedback({
        isCorrect,
        message: isCorrect
          ? `Correto! ${activeFormationDrill.explanation}`
          : `Revise as notas selecionadas. ${activeFormationDrill.explanation}`,
      });
      recordDrillResult('chord_formation', isCorrect, 20);
      return;
    }

    if (!selectedOptionId) return;
    const isCorrect = selectedOptionId === activeFormationDrill.correctOptionId;
    setFeedback({
      isCorrect,
      message: isCorrect
        ? `Exato! ${activeFormationDrill.explanation}`
        : `Resposta incorreta. ${activeFormationDrill.explanation}`,
    });
    recordDrillResult('chord_formation', isCorrect, 18);
  };

  const handleVerifyNeckDrill = () => {
    if (!activeNeckDrill) return;
    if (activeNeckDrill.kind === 'locate_root_frets') {
      const expected = [...(activeNeckDrill.expectedFrets || [])].sort((a, b) => a - b);
      const chosen = [...selectedRootFrets].sort((a, b) => a - b);
      const isCorrect =
        expected.length === chosen.length &&
        expected.every((val, i) => val === chosen[i]);
      setFeedback({
        isCorrect,
        message: isCorrect
          ? `Perfeito! ${activeNeckDrill.explanation}`
          : `Confira o mapa do braço. ${activeNeckDrill.explanation}`,
      });
      recordDrillResult('neck_mastery', isCorrect, 22);
      return;
    }

    if (!selectedOptionId) return;
    const isCorrect = selectedOptionId === activeNeckDrill.correctOptionId;
    setFeedback({
      isCorrect,
      message: isCorrect
        ? `Correto! ${activeNeckDrill.explanation}`
        : `Atenção ao desenho do diagrama. ${activeNeckDrill.explanation}`,
    });
    recordDrillResult('neck_mastery', isCorrect, 18);
  };

  const handleVerifyMemoOption = (optionId: string) => {
    if (!activeMemoDrill) return;
    setSelectedOptionId(optionId);
    const isCorrect = optionId === activeMemoDrill.correctOptionId;
    const isEar = activeMemoDrill.kind === 'ear_quiz';
    setFeedback({
      isCorrect,
      message: isCorrect
        ? `Excelente reconhecimento! ${activeMemoDrill.explanation}`
        : `Não foi esse acorde. ${activeMemoDrill.explanation}`,
    });
    recordDrillResult(
      'memorization',
      isCorrect,
      20,
      undefined,
      isEar ? 'ear_perception' : 'visual_recognition',
      isEar ? 4 : 1
    );
  };

  const handleVerifyEarProgOption = (optionId: string) => {
    if (!activeEarProgDrill) return;
    setSelectedOptionId(optionId);
    const isCorrect = optionId === activeEarProgDrill.correctOptionId;
    setFeedback({
      isCorrect,
      message: isCorrect
        ? `Ouvido afinado! ${activeEarProgDrill.explanation}`
        : `Confira os movimentos harmônicos. ${activeEarProgDrill.explanation}`,
    });
    recordDrillResult('memorization', isCorrect, 25, undefined, 'ear_perception', 4);
  };

  const handleResetCurrentDrill = () => {
    setFeedback(null);
    setSelectedNoteChips([]);
    setSelectedOptionId(null);
    setSelectedRootFrets([]);
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Return Context Bar */}
      <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5E8EA] text-[#7B1E2B] text-xs font-bold">
                <Guitar className="w-3.5 h-3.5" />
                Laboratório de Prática de Guitarra
              </span>
              <span className="text-xs font-mono-code font-bold px-2.5 py-1 rounded-lg bg-[#F8F7F4] text-[#25252A] border border-[#D9D9D9]">
                {activePosition.symbol} · Casa {activePosition.baseFret}ª · {activePosition.inversion}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                  masteryEval.mastered
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : masteryEval.attempts > 0
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-[#F8F7F4] text-[#666672] border-[#D9D9D9]'
                }`}
              >
                {masteryEval.statusLabel}
              </span>
            </div>
            <p className="text-xs text-[#666672] font-medium">
              Fonte única integrada à Biblioteca Musical (0–17 casas). Avaliações exigem acertos consistentes para registrar domínio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasLibraryOrigin && onReturnToLibrary && (
              <button
                type="button"
                onClick={() => {
                  stopMetronomeSafely();
                  onReturnToLibrary();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#F5E8EA] border border-[#D9D9D9] text-xs font-bold text-[#25252A] transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#7B1E2B]" />
                Voltar à Biblioteca
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopMetronomeSafely();
                onConsultInLibrary(activePosition);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25252A] hover:bg-[#3A3A42] text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Consultar Acorde na Biblioteca
            </button>
          </div>
        </div>

        {/* Chord / Position Picker (reads directly from canonical catalog) */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-3 border-t border-[#EFEFF2]">
          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Tônica
            </label>
            <select
              aria-label="Selecionar Tônica para Prática"
              value={activePosition.root}
              onChange={(e) => handleSwitchChord(e.target.value, activePosition.familyId)}
              className="w-full px-3 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              {TWELVE_GUITAR_ROOTS.map((r) => (
                <option key={r.id} value={r.cipher}>
                  {r.cipher}{r.enharmonic ? ` / ${r.enharmonic}` : ''} ({r.pt})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Família Harmônica
            </label>
            <select
              aria-label="Selecionar Família Harmônica"
              value={activePosition.familyId}
              onChange={(e) =>
                handleSwitchChord(activePosition.root, e.target.value as GuitarChordFamilyId)
              }
              className="w-full px-3 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              {GUITAR_FAMILY_LIST.map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {fam.symbolSuffix || 'Maior'} — {fam.namePt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Posição no Braço ({positionsForCurrentChord.length})
            </label>
            <select
              aria-label="Selecionar Posição Específica no Braço"
              value={activePosition.id}
              onChange={(e) => {
                const chosen = positionsForCurrentChord.find((p) => p.id === e.target.value);
                if (chosen) setActivePosition(chosen);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              {positionsForCurrentChord.map((p) => (
                <option key={p.id} value={p.id}>
                  Casa {p.baseFret}ª ({p.voicingType}{p.cagedForm ? ` CAGED ${p.cagedForm}` : ''}) · {p.inversion}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Evolução da Posição
            </label>
            <div className="px-3 py-2 rounded-xl border border-[#E5E5EA] bg-[#F8F7F4] flex items-center justify-between text-xs font-bold text-[#25252A]">
              <span>{masteryEval.attempts} treinos</span>
              <span className="text-[#7B1E2B]">{masteryEval.accuracyPercent}% acerto</span>
              {currentStats?.bestBpm ? (
                <span className="font-mono-code text-[11px] text-[#4D4D54]">{currentStats.bestBpm} BPM</span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Spaced Review Alert Strip if user has pending/missed positions */}
        {spacedReviewQueue.length > 0 && (
          <div className="pt-2 border-t border-[#EFEFF2] flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-[#7B1E2B] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Revisão Espaçada Sugerida:
            </span>
            {spacedReviewQueue.slice(0, 4).map((item) => (
              <button
                key={item.position.id}
                type="button"
                onClick={() => {
                  setActivePosition(item.position);
                  setActiveMode('memorization');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#F5E8EA] hover:bg-[#EBD5D9] text-[#7B1E2B] text-[11px] font-bold transition cursor-pointer"
                title={item.priorityReason}
              >
                {item.position.symbol} (Casa {item.position.baseFret}ª · {item.stats.accuracyPercent}%)
              </button>
            ))}
          </div>
        )}

        {/* V3.2 — 6 Indicadores Independentes de Domínio */}
        <div className="pt-3 border-t border-[#EFEFF2] space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[11px] font-mono-code font-bold uppercase text-[#666672] inline-flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#7B1E2B]" />
              Indicadores de Domínio Harmônico ({competencySummary.masteredCount}/6 pilares consolidados)
            </span>
            <span className="text-[11px] font-mono-code font-bold text-[#25252A]">
              Precisão Global: {competencySummary.overallAccuracy}%
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {competencySummary.pillars.map((pillar) => (
              <div
                key={pillar.competencyId}
                className={`p-2 rounded-xl border text-left ${
                  pillar.mastered
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : pillar.attempts > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-[#F8F7F4] border-[#E5E5EA] text-[#4D4D54]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black truncate">{pillar.shortLabel}</span>
                  <span className="text-[10px] font-mono-code font-bold">
                    {pillar.mastered ? 'Dominado' : `${pillar.accuracyPercent}%`}
                  </span>
                </div>
                <div className="text-[10px] opacity-80 mt-0.5">
                  {pillar.attempts} {pillar.attempts === 1 ? 'validação' : 'validações'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* V3.2 — 5 Níveis Progressivos */}
      <div className="bg-white border border-[#D9D9D9] rounded-2xl p-3 shadow-xs space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-mono-code font-bold uppercase text-[#666672]">
            Trilha Progressiva de Domínio (5 Níveis)
          </span>
          <span className="text-[11px] font-bold text-[#7B1E2B]">
            {PRACTICE_CURRICULUM_LEVELS[activeLevel - 1]?.focusSummary}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PRACTICE_CURRICULUM_LEVELS.map((lvl) => {
            const isActiveLvl = activeLevel === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                onClick={() => handleSelectCurriculumLevel(lvl.level)}
                className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                  isActiveLvl
                    ? 'bg-[#25252A] text-white border-[#25252A]'
                    : 'bg-[#F8F7F4] text-[#25252A] border-[#E5E5EA] hover:border-[#7B1E2B]'
                }`}
              >
                <span className="block text-[11px] font-black">{lvl.title}</span>
                <span
                  className={`block text-[10px] mt-0.5 ${
                    isActiveLvl ? 'text-white/80' : 'text-[#666672]'
                  }`}
                >
                  {lvl.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Training Modes Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {GUITAR_PRACTICE_MODE_META.map((mode) => {
          const isActive = activeMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                if (activeMode === 'rhythm_practice' && mode.id !== 'rhythm_practice') {
                  stopMetronomeSafely();
                }
                setActiveMode(mode.id);
                handleResetCurrentDrill();
              }}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                isActive
                  ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-xs'
                  : 'bg-white text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
              }`}
            >
              <span className="block text-xs font-black">{mode.shortLabel}</span>
              <span className={`block text-[10px] mt-0.5 leading-snug ${isActive ? 'text-white/85' : 'text-[#666672]'}`}>
                {mode.description}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Workspace: Active Chord Reference + Interactive Drill Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Diagram Reference & Quick Metronome */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-mono-code font-bold uppercase text-[#666672]">
              Referência Visual
            </span>
            <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-[#D9D9D9]">
              {(
                [
                  { id: 'fingers', label: 'Dedos' },
                  { id: 'notes', label: 'Notas' },
                  { id: 'intervals', label: 'Graus' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLabelMode(m.id)}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer ${
                    labelMode === m.id ? 'bg-[#25252A] text-white' : 'text-[#4D4D54]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <GuitarChordDiagram
            position={activePosition}
            labelMode={labelMode}
            hideSymbol={
              activeMode === 'memorization' &&
              Boolean(activeMemoDrill?.hideSymbolInDiagram) &&
              feedback === null
            }
          />

          {/* Compact Metronome Bar */}
          <div className="bg-[#25252A] text-white rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Pulso & Metrônomo</span>
              <span className="text-sm font-mono-code font-black text-[#F5C542]">
                {bpm} BPM
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMetronome}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  isMetronomeRunning
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-[#7B1E2B] hover:bg-[#9E2838] text-white'
                }`}
              >
                {isMetronomeRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isMetronomeRunning ? 'Pausar Pulso' : 'Ligar Metrônomo'}
              </button>
              <button
                type="button"
                onClick={() => handleAdjustBpm(-5)}
                aria-label="Diminuir 5 BPM"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAdjustBpm(5)}
                aria-label="Aumentar 5 BPM"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              {[0, 1, 2, 3].map((b) => (
                <span
                  key={b}
                  className={`w-3 h-3 rounded-full transition-transform ${
                    isMetronomeRunning && currentBeat === b
                      ? b === 0
                        ? 'bg-[#F5C542] scale-125'
                        : 'bg-emerald-400 scale-110'
                      : 'bg-white/20'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowWholeNeck((v) => !v)}
            className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#D9D9D9] hover:border-[#7B1E2B] text-xs font-bold text-[#25252A] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            {showWholeNeck ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showWholeNeck ? 'Ocultar Mapa 0–17 Casas' : 'Ver Mapa Completo do Braço (0–17)'}
          </button>
        </div>

        {/* Right Column: Interactive Mode Engine */}
        <div className="lg:col-span-8 bg-white border border-[#D9D9D9] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          {/* MODE A: FORMAÇÃO DE ACORDES */}
          {activeMode === 'chord_formation' && activeFormationDrill && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFF2] pb-3">
                <div>
                  <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                    Formação de Acordes · Desafio {formationIdx + 1} de {formationDrills.length}
                  </span>
                  <h3 className="text-lg font-black text-[#25252A] mt-0.5">
                    {activeFormationDrill.prompt}
                  </h3>
                  <p className="text-xs text-[#666672] mt-0.5">
                    {activeFormationDrill.helperText}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {formationDrills.map((_, i) => (
                    <button
                      key={`f-step-${i}`}
                      type="button"
                      onClick={() => {
                        setFormationIdx(i);
                        handleResetCurrentDrill();
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        formationIdx === i
                          ? 'bg-[#25252A] text-white'
                          : 'bg-[#F8F7F4] text-[#4D4D54] border border-[#D9D9D9]'
                      }`}
                    >
                      #{i + 1}
                    </button>
                  ))}
                </div>
              </div>

              {activeFormationDrill.kind === 'notes_selection' && activeFormationDrill.notePool && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {activeFormationDrill.notePool.map((note) => {
                      const isPicked = selectedNoteChips.includes(note);
                      return (
                        <button
                          key={note}
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setSelectedNoteChips((prev) =>
                              prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
                            );
                          }}
                          className={`px-4 py-2.5 rounded-xl text-sm font-mono-code font-black border transition cursor-pointer ${
                            isPicked
                              ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                              : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
                          }`}
                        >
                          {note}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeFormationDrill.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeFormationDrill.options.map((opt) => {
                    const isPicked = selectedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOptionId(opt.id);
                          setFeedback(null);
                        }}
                        className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                          isPicked
                            ? 'bg-[#F5E8EA] border-[#7B1E2B] text-[#7B1E2B]'
                            : 'bg-[#F8F7F4] border-[#D9D9D9] text-[#25252A] hover:border-[#7B1E2B]'
                        }`}
                      >
                        <span className="block text-sm font-black">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="block text-[11px] text-[#666672] mt-0.5">{opt.sublabel}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleVerifyFormationDrill}
                  disabled={
                    activeFormationDrill.kind === 'notes_selection'
                      ? selectedNoteChips.length === 0
                      : !selectedOptionId
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#641722] disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
                >
                  Verificar Resposta
                </button>
                <button
                  type="button"
                  onClick={handleResetCurrentDrill}
                  className="px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Repetir
                </button>
                <button
                  type="button"
                  onClick={() => playPositionAudio(activePosition, true)}
                  className="px-4 py-2.5 rounded-xl bg-[#F5E8EA] text-[#7B1E2B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Ouvir Arpejo Real
                </button>
              </div>
            </div>
          )}

          {/* MODE B: TROCA DE ACORDES & CAGED */}
          {activeMode === 'chord_transitions' && activeTransitionSeq && (
            <div className="space-y-4">
              <div className="border-b border-[#EFEFF2] pb-3 space-y-2">
                <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                  Treino de Trocas, Progressões & Sistema CAGED
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {transitionSequences.map((seq, idx) => (
                    <button
                      key={seq.id}
                      type="button"
                      onClick={() => {
                        setTransitionSeqIdx(idx);
                        setTransitionStepIdx(0);
                        setFeedback(null);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        transitionSeqIdx === idx
                          ? 'bg-[#25252A] text-white border-[#25252A]'
                          : 'bg-[#F8F7F4] text-[#4D4D54] border-[#D9D9D9] hover:border-[#7B1E2B]'
                      }`}
                    >
                      {seq.transitionType === 'two_chords'
                        ? '2 Acordes'
                        : seq.transitionType === 'progression'
                          ? 'Progressão'
                          : seq.transitionType === 'same_chord_positions'
                            ? 'Regiões do Acorde'
                            : 'Ciclo CAGED'}
                    </button>
                  ))}
                </div>
                <h3 className="text-lg font-black text-[#25252A] pt-1">
                  {activeTransitionSeq.title}
                </h3>
                <p className="text-xs text-[#666672]">{activeTransitionSeq.subtitle}</p>
              </div>

              {/* Chord Sequence Chain */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeTransitionSeq.positions.map((pos, idx) => {
                  const isFocused = transitionStepIdx === idx;
                  return (
                    <div
                      key={`${pos.id}-${idx}`}
                      onClick={() => {
                        setTransitionStepIdx(idx);
                        playPositionAudio(pos, false);
                      }}
                      className={`cursor-pointer rounded-2xl transition ${
                        isFocused ? 'ring-2 ring-[#7B1E2B]' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <GuitarChordDiagram position={pos} labelMode={labelMode} />
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E5E5EA] text-xs text-[#4D4D54] font-medium">
                <strong className="text-[#7B1E2B]">Dica técnica:</strong> {activeTransitionSeq.tip}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFeedback({
                      isCorrect: true,
                      message: `Ciclo de troca "${activeTransitionSeq.title}" registrado (${bpm} BPM).`,
                    });
                    recordDrillResult('chord_transitions', true, 30, undefined, 'practical_execution', 3);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#641722] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Registrar Troca Limpa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (transitionStepIdx + 1) % activeTransitionSeq.positions.length;
                    setTransitionStepIdx(nextIdx);
                    playPositionAudio(activeTransitionSeq.positions[nextIdx], false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Próximo Acorde da Sequência
                </button>
              </div>

              {/* V3.2 — CAGED Avançado Integrado (5 Formas Interligadas) */}
              {cagedCards.length > 0 && (
                <div className="pt-4 border-t border-[#EFEFF2] space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-[#25252A] inline-flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-[#7B1E2B]" />
                      CAGED Avançado — 5 Formas Conectadas para {activePosition.root}
                    </span>
                    <span className="text-[11px] text-[#666672]">
                      Clique para ouvir e carregar a forma no braço
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {cagedCards.map((card) => (
                      <div
                        key={`prac-caged-${card.form}-${card.position.id}`}
                        className={`p-2.5 rounded-xl border text-left space-y-1.5 ${
                          activePosition.id === card.position.id
                            ? 'bg-[#F5E8EA] border-[#7B1E2B]'
                            : 'bg-[#F8F7F4] border-[#E5E5EA]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-[#7B1E2B]">
                            Forma {card.form}
                          </span>
                          <span className="text-[10px] font-mono-code font-bold text-[#4D4D54]">
                            {card.fretSpanLabel}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#4D4D54] leading-snug">
                          Tônica na {card.rootStrings.join('ª/')}ª · {card.connectionExplanation}
                        </p>
                        <div className="flex gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => playPositionAudio(card.position, false)}
                            className="px-2 py-1 rounded bg-white border border-[#D9D9D9] text-[10px] font-bold cursor-pointer"
                          >
                            Ouvir
                          </button>
                          <button
                            type="button"
                            onClick={() => setActivePosition(card.position)}
                            className="flex-1 px-2 py-1 rounded bg-[#25252A] text-white text-[10px] font-bold cursor-pointer"
                          >
                            Selecionar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE C: DOMÍNIO DO BRAÇO */}
          {activeMode === 'neck_mastery' && activeNeckDrill && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFF2] pb-3">
                <div>
                  <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                    Domínio do Braço (0–17 casas) · Exercício {neckIdx + 1} de {neckDrills.length}
                  </span>
                  <h3 className="text-lg font-black text-[#25252A] mt-0.5">
                    {activeNeckDrill.prompt}
                  </h3>
                  <p className="text-xs text-[#666672] mt-0.5">{activeNeckDrill.helperText}</p>
                </div>
                <div className="flex gap-1.5">
                  {neckDrills.map((_, i) => (
                    <button
                      key={`n-step-${i}`}
                      type="button"
                      onClick={() => {
                        setNeckIdx(i);
                        handleResetCurrentDrill();
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        neckIdx === i
                          ? 'bg-[#25252A] text-white'
                          : 'bg-[#F8F7F4] text-[#4D4D54] border border-[#D9D9D9]'
                      }`}
                    >
                      #{i + 1}
                    </button>
                  ))}
                </div>
              </div>

              {activeNeckDrill.kind === 'locate_root_frets' && activeNeckDrill.targetStringNumber && (
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#4D4D54] block">
                    Toque nas casas da {activeNeckDrill.targetStringNumber}ª corda onde está a nota {activePosition.root}:
                  </span>
                  <div className="overflow-x-auto pb-2">
                    <div className="inline-flex gap-1.5 min-w-max">
                      {Array.from({ length: 18 }).map((_, fret) => {
                        const isPicked = selectedRootFrets.includes(fret);
                        const stringIndex = 6 - (activeNeckDrill.targetStringNumber || 6);
                        const resolved = resolveGuitarNoteAtFret(
                          stringIndex,
                          fret,
                          activePosition.tuningId
                        );
                        return (
                          <button
                            key={fret}
                            type="button"
                            onClick={() => {
                              audioEngine.playNote(resolved.frequencyHz, 1.2, 0.7, 'guitar');
                              setFeedback(null);
                              setSelectedRootFrets((prev) =>
                                prev.includes(fret) ? prev.filter((f) => f !== fret) : [...prev, fret]
                              );
                            }}
                            className={`w-10 h-12 rounded-xl border text-xs font-mono-code font-bold flex flex-col items-center justify-center transition cursor-pointer ${
                              isPicked
                                ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                                : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
                            }`}
                          >
                            <span>{fret}</span>
                            {feedback && (
                              <span className="text-[9px] opacity-80">{resolved.note}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeNeckDrill.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeNeckDrill.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedOptionId(opt.id);
                        setFeedback(null);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        selectedOptionId === opt.id
                          ? 'bg-[#F5E8EA] border-[#7B1E2B] text-[#7B1E2B]'
                          : 'bg-[#F8F7F4] border-[#D9D9D9] text-[#25252A] hover:border-[#7B1E2B]'
                      }`}
                    >
                      <span className="text-sm font-black">{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleVerifyNeckDrill}
                  disabled={
                    activeNeckDrill.kind === 'locate_root_frets'
                      ? selectedRootFrets.length === 0
                      : !selectedOptionId
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#641722] disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
                >
                  Validar Localização
                </button>
                <button
                  type="button"
                  onClick={handleResetCurrentDrill}
                  className="px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpar
                </button>
              </div>
            </div>
          )}

          {/* MODE D: MEMORIZAÇÃO & OUVIDO (Nível 1 Visual + Nível 4 Percepção Auditiva) */}
          {activeMode === 'memorization' && activeMemoDrill && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFF2] pb-3">
                <div>
                  <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                    {memoSubMode === 'progression'
                      ? 'Nível 4 — Reconhecimento Auditivo de Progressões'
                      : 'Memorização Visual & Reconhecimento Auditivo'}
                  </span>
                  <h3 className="text-lg font-black text-[#25252A] mt-0.5">
                    {memoSubMode === 'progression' && activeEarProgDrill
                      ? activeEarProgDrill.prompt
                      : activeMemoDrill.prompt}
                  </h3>
                  <p className="text-xs text-[#666672] mt-0.5">
                    {memoSubMode === 'progression' && activeEarProgDrill
                      ? activeEarProgDrill.helperText
                      : activeMemoDrill.helperText}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {memorizationDrills.map((d, i) => (
                    <button
                      key={`memo-${i}`}
                      type="button"
                      onClick={() => {
                        setMemoSubMode('chord');
                        setMemoIdx(i);
                        handleResetCurrentDrill();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        memoSubMode === 'chord' && memoIdx === i
                          ? 'bg-[#25252A] text-white'
                          : 'bg-[#F8F7F4] text-[#4D4D54] border border-[#D9D9D9]'
                      }`}
                    >
                      {d.kind === 'ear_quiz' ? 'Ouvido (Acordes)' : 'Visual'}
                    </button>
                  ))}
                  {earProgressionDrills.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMemoSubMode('progression');
                        setEarProgIdx(0);
                        handleResetCurrentDrill();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        memoSubMode === 'progression'
                          ? 'bg-[#7B1E2B] text-white'
                          : 'bg-[#F8F7F4] text-[#4D4D54] border border-[#D9D9D9]'
                      }`}
                    >
                      Ouvido (Progressões)
                    </button>
                  )}
                </div>
              </div>

              {memoSubMode === 'chord' ? (
                <>
                  {activeMemoDrill.kind === 'ear_quiz' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => playPositionAudio(activePosition, false)}
                        className="px-4 py-2.5 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Ear className="w-4 h-4" />
                        Ouvir Acorde (Batida)
                      </button>
                      <button
                        type="button"
                        onClick={() => playPositionAudio(activePosition, true)}
                        className="px-4 py-2.5 rounded-xl bg-[#F5E8EA] text-[#7B1E2B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        Ouvir Nota por Nota (Arpejo)
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeMemoDrill.options.map((opt) => {
                      const isPicked = selectedOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleVerifyMemoOption(opt.id)}
                          className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                            isPicked
                              ? opt.id === activeMemoDrill.correctOptionId
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                : 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-[#F8F7F4] border-[#D9D9D9] text-[#25252A] hover:border-[#7B1E2B]'
                          }`}
                        >
                          <span className="block text-base font-black">{opt.label}</span>
                          {opt.sublabel && (
                            <span className="block text-xs text-[#666672]">{opt.sublabel}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                activeEarProgDrill && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isPlayingEarProg}
                        onClick={() =>
                          playProgressionSequence(activeEarProgDrill.targetPositions)
                        }
                        className="px-4 py-2.5 rounded-xl bg-[#7B1E2B] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Ear className="w-4 h-4" />
                        {isPlayingEarProg
                          ? 'Executando Progressão...'
                          : `Ouvir Progressão Real (${activeEarProgDrill.targetPositions.length} acordes)`}
                      </button>
                      {earProgressionDrills.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setEarProgIdx((prev) => (prev + 1) % earProgressionDrills.length);
                            handleResetCurrentDrill();
                          }}
                          className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] cursor-pointer"
                        >
                          Trocar Cadência ({earProgIdx + 1}/{earProgressionDrills.length})
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeEarProgDrill.options.map((opt) => {
                        const isPicked = selectedOptionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleVerifyEarProgOption(opt.id)}
                            className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                              isPicked
                                ? opt.id === activeEarProgDrill.correctOptionId
                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                  : 'bg-rose-50 border-rose-400 text-rose-900'
                                : 'bg-[#F8F7F4] border-[#D9D9D9] text-[#25252A] hover:border-[#7B1E2B]'
                            }`}
                          >
                            <span className="block text-sm font-black">{opt.label}</span>
                            <span className="block text-xs font-mono-code text-[#666672] mt-0.5">
                              {opt.chordsLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* MODE E: PRÁTICA RÍTMICA */}
          {activeMode === 'rhythm_practice' && activeRhythmProgram && (
            <div className="space-y-4">
              <div className="border-b border-[#EFEFF2] pb-3 space-y-2">
                <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                  Prática Rítmica Sincronizada com Metrônomo
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {rhythmPrograms.map((prog, idx) => (
                    <button
                      key={prog.id}
                      type="button"
                      onClick={() => {
                        setRhythmProgramIdx(idx);
                        setBpm(prog.initialBpm);
                        beatCounterRef.current = 0;
                        setCurrentChordBeatIndex(0);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        rhythmProgramIdx === idx
                          ? 'bg-[#25252A] text-white border-[#25252A]'
                          : 'bg-[#F8F7F4] text-[#4D4D54] border-[#D9D9D9]'
                      }`}
                    >
                      {prog.feel} ({prog.positions.length}{' '}
                      {prog.positions.length === 1 ? 'acorde' : 'acordes'})
                    </button>
                  ))}
                </div>
                <h3 className="text-lg font-black text-[#25252A]">{activeRhythmProgram.title}</h3>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#4D4D54] bg-[#F8F7F4] p-3.5 rounded-xl border border-[#E5E5EA]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSpeedIncrement}
                    onChange={(e) => setAutoSpeedIncrement(e.target.checked)}
                    className="accent-[#7B1E2B]"
                  />
                  Aumentar +{activeRhythmProgram.bpmStep} BPM automaticamente a cada{' '}
                  {activeRhythmProgram.autoAdvanceBars} ciclos
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={playChordOnBeatOne}
                    onChange={(e) => setPlayChordOnBeatOne(e.target.checked)}
                    className="accent-[#7B1E2B]"
                  />
                  Tocar referência do acorde na troca
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeRhythmProgram.positions.map((pos, idx) => {
                  const isLiveNow = isMetronomeRunning && currentChordBeatIndex === idx;
                  return (
                    <div
                      key={`${pos.id}-r-${idx}`}
                      className={`rounded-2xl transition ${
                        isLiveNow ? 'ring-2 ring-[#7B1E2B] scale-[1.01]' : ''
                      }`}
                    >
                      <GuitarChordDiagram position={pos} labelMode={labelMode} />
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMetronome}
                  className="px-5 py-2.5 rounded-xl bg-[#25252A] hover:bg-[#3A3A42] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isMetronomeRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isMetronomeRunning ? 'Pausar Ciclo Rítmico' : 'Iniciar Ciclo no Metrônomo'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback({
                      isCorrect: true,
                      message: `Execução rítmica registrada a ${bpm} BPM para ${activePosition.symbol}.`,
                    });
                    recordDrillResult('rhythm_practice', true, 30, undefined, 'musical_application', 5);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#641722] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" />
                  Concluir Série Rítmica ({bpm} BPM)
                </button>
              </div>

              {/* V3.2 — Nível 5: Substituições Harmônicas Compatíveis */}
              {substitutions.length > 0 && (
                <div className="pt-4 border-t border-[#EFEFF2] space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-[#25252A] inline-flex items-center gap-1.5">
                      <Shuffle className="w-4 h-4 text-[#7B1E2B]" />
                      Substituições Harmônicas Compatíveis para {activePosition.symbol}
                    </span>
                    <span className="text-[11px] text-[#666672]">
                      Compare o timbre original com opções de rearmonização na mesma região
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {substitutions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 rounded-xl bg-[#F8F7F4] border border-[#E5E5EA] flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                              {sub.categoryLabel}
                            </span>
                            <span className="text-sm font-black text-[#25252A]">
                              {sub.targetPosition.symbol}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4D4D54] mt-1 leading-snug">
                            {sub.theoryRationale}
                          </p>
                          {sub.sharedNotes.length > 0 && (
                            <p className="text-[10px] font-mono-code font-bold text-[#25252A] mt-1">
                              Notas em comum: {sub.sharedNotes.join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => playPositionAudio(sub.targetPosition, false)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#D9D9D9] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3 text-[#7B1E2B]" />
                            Ouvir
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback({
                                isCorrect: true,
                                message: `Substituição aplicada: ${activePosition.symbol} → ${sub.targetPosition.symbol}.`,
                              });
                              recordDrillResult(
                                'rhythm_practice',
                                true,
                                20,
                                sub.targetPosition,
                                'musical_application',
                                5
                              );
                              setActivePosition(sub.targetPosition);
                            }}
                            className="flex-1 px-2.5 py-1 rounded-lg bg-[#25252A] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Aplicar Substituto
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Unified Corrective Feedback Banner */}
          {feedback && (
            <div
              className={`p-4 rounded-xl border flex items-start gap-2.5 text-xs font-semibold ${
                feedback.isCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.isCorrect ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p>{feedback.message}</p>
                {!masteryEval.mastered && masteryEval.remainingAttemptsToMaster > 0 && (
                  <p className="text-[11px] opacity-80">
                    Para atingir domínio desta posição: mantenha ≥ 80% de acerto (faltam{' '}
                    {masteryEval.remainingAttemptsToMaster} validações consistentes).
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Optional Full-Neck View (0..17 frets + Note Explorer) inside Practice */}
      {showWholeNeck && (
        <GuitarWholeNeckView
          root={activePosition.root}
          formula={GUITAR_CHORD_FORMULAS[activePosition.familyId]}
          tuningId={activePosition.tuningId}
          activePosition={activePosition}
          onSelectChordTarget={(targetRoot, targetFamily, targetPosId) => {
            const candidates = getPositionsForGuitarChord(
              targetRoot,
              targetFamily,
              activePosition.tuningId
            );
            const matched =
              (targetPosId ? candidates.find((c) => c.id === targetPosId) : undefined) ||
              candidates[0];
            if (matched) {
              setActivePosition(matched);
            }
          }}
        />
      )}
    </div>
  );
};
