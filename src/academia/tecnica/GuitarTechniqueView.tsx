import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GuitarTechniqueLevel,
  GuitarTechniqueModuleId,
  GuitarTechniqueMetricResult,
  UserProgress,
} from '../../types';
import {
  canAccessTechniqueLevel,
  computeAdaptiveBpmRecommendation,
  evaluateTechniqueExerciseMastery,
  getModuleProgress,
  getTechniqueExercisesByModule,
  GUITAR_TECHNIQUE_MODULES,
  GuitarTechniqueExercise,
  TECHNIQUE_LEVEL_META,
} from './guitarTechniqueEngine';
import {
  GuitarTechniqueAudioAnalyzer,
  TECHNIQUE_METRIC_LABELS,
  TechniqueAudioSessionAnalysis,
} from './guitarTechniqueAudioAnalyzer';
import { PitchDetectionResult } from '../../audio/guitarPitchDetector';
import { audioEngine } from '../../audio/audioEngine';
import { storageService } from '../../services/storageService';
import {
  Activity,
  AlertCircle,
  Award,
  CheckCircle2,
  Flame,
  Gauge,
  Lock,
  Mic,
  MicOff,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  Volume2,
  Waves,
} from 'lucide-react';

interface GuitarTechniqueViewProps {
  progress: UserProgress;
  onUpdateProgress: (updated: UserProgress) => void;
  onOpenMetronomeAtBpm?: (bpm: number) => void;
}

const LEVELS_ORDER: GuitarTechniqueLevel[] = ['iniciante', 'intermediario', 'avancado'];

export const GuitarTechniqueView: React.FC<GuitarTechniqueViewProps> = ({
  progress,
  onUpdateProgress,
  onOpenMetronomeAtBpm,
}) => {
  const [selectedModuleId, setSelectedModuleId] = useState<GuitarTechniqueModuleId>('picking');
  const [selectedLevel, setSelectedLevel] = useState<GuitarTechniqueLevel>('iniciante');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const moduleExercises = useMemo(
    () => getTechniqueExercisesByModule(selectedModuleId),
    [selectedModuleId]
  );

  const activeExercise: GuitarTechniqueExercise = useMemo(() => {
    return (
      moduleExercises.find((ex) => ex.level === selectedLevel) ||
      moduleExercises[0]
    );
  }, [moduleExercises, selectedLevel]);

  const moduleMeta = useMemo(
    () => GUITAR_TECHNIQUE_MODULES.find((m) => m.id === selectedModuleId) || GUITAR_TECHNIQUE_MODULES[0],
    [selectedModuleId]
  );

  const moduleProgress = useMemo(
    () => getModuleProgress(progress, selectedModuleId),
    [progress, selectedModuleId]
  );

  const exerciseStats = progress.guitarTechniquePractice?.exercises?.[activeExercise.id];
  const masteryInfo = useMemo(
    () => evaluateTechniqueExerciseMastery(exerciseStats),
    [exerciseStats]
  );

  // Metrônomo & Speed Trainer
  const [bpm, setBpm] = useState<number>(activeExercise.startBpm);
  const [isMetronomeRunning, setIsMetronomeRunning] = useState(false);
  const [speedTrainerEnabled, setSpeedTrainerEnabled] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const beatTimestampsRef = useRef<number[]>([]);

  // Demo áudio playback
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const [activeNoteStepIdx, setActiveNoteStepIdx] = useState<number | null>(null);
  const demoTimersRef = useRef<number[]>([]);

  // Analisador DSP de Áudio Real
  const analyzerRef = useRef<GuitarTechniqueAudioAnalyzer | null>(null);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [livePitch, setLivePitch] = useState<PitchDetectionResult | null>(null);
  const [liveBendCents, setLiveBendCents] = useState<number | null>(null);
  const [capturedFramesCount, setCapturedFramesCount] = useState(0);
  const [audioAnalysis, setAudioAnalysis] = useState<TechniqueAudioSessionAnalysis | null>(null);
  const sessionStartTimeRef = useRef<number>(Date.now());

  // Avaliação orientada (aspectos não mensuráveis via microfone)
  const [syncScore, setSyncScore] = useState<number>(80);
  const [fluidityScore, setFluidityScore] = useState<number>(80);
  const [cleanlinessScore, setCleanlinessScore] = useState<number>(82);
  const [enduranceScore, setEnduranceScore] = useState<number>(80);
  const [rhythmFeelScore, setRhythmFeelScore] = useState<number>(78);
  const [pitchClarityScore, setPitchClarityScore] = useState<number>(78);
  const [intonationFeelScore, setIntonationFeelScore] = useState<number>(78);
  const [guidedChecked, setGuidedChecked] = useState<Record<string, boolean>>({});

  // Resultado da última submissão
  const [lastReport, setLastReport] = useState<{
    overallScore: number;
    isPassed: boolean;
    metrics: GuitarTechniqueMetricResult[];
    bpmAdvice: ReturnType<typeof computeAdaptiveBpmRecommendation>;
    unlockedNextLevel?: GuitarTechniqueLevel;
  } | null>(null);

  const stopDemoPlayback = () => {
    demoTimersRef.current.forEach((t) => window.clearTimeout(t));
    demoTimersRef.current = [];
    setIsPlayingDemo(false);
    setActiveNoteStepIdx(null);
  };

  const stopMetronomeSafely = () => {
    audioEngine.configureSpeedTrainer(false, activeExercise.bpmStep, 4, activeExercise.targetBpm);
    audioEngine.stopMetronome();
    setIsMetronomeRunning(false);
    setCurrentBeat(0);
  };

  const stopMicrophoneAnalysis = () => {
    if (analyzerRef.current) {
      analyzerRef.current.getPitchDetector().stopListening();
      if (analyzerRef.current.getSamples().length > 0) {
        const evalRes = analyzerRef.current.evaluateSession({
          ...activeExercise.audioSpec,
          expectedBeatTimestampsMs: beatTimestampsRef.current,
        });
        setAudioAnalysis(evalRes);
      }
    }
    setIsListeningMic(false);
  };

  // Sincroniza quando troca de exercício
  useEffect(() => {
    stopDemoPlayback();
    stopMetronomeSafely();
    if (analyzerRef.current) {
      analyzerRef.current.getPitchDetector().stopListening();
      analyzerRef.current.resetSession();
    }
    setIsListeningMic(false);
    setMicError(null);
    setLivePitch(null);
    setLiveBendCents(null);
    setCapturedFramesCount(0);
    setAudioAnalysis(null);
    setLastReport(null);
    setGuidedChecked({});
    beatTimestampsRef.current = [];
    setBpm(activeExercise.startBpm);
  }, [activeExercise.id]);

  useEffect(() => {
    return () => {
      stopDemoPlayback();
      stopMetronomeSafely();
      if (analyzerRef.current) {
        analyzerRef.current.getPitchDetector().stopListening();
      }
    };
  }, []);

  const handleSelectModule = (modId: GuitarTechniqueModuleId) => {
    setSelectedModuleId(modId);
    setLockedNotice(null);
    const unlocked = getModuleProgress(progress, modId).unlockedLevel;
    // Mantém o nível se acessível no novo módulo, caso contrário volta ao maior desbloqueado
    const nextExercises = getTechniqueExercisesByModule(modId);
    if (!canAccessTechniqueLevel(progress, modId, selectedLevel) && nextExercises.length > 0) {
      setSelectedLevel(unlocked);
    }
  };

  const handleSelectLevel = (lvl: GuitarTechniqueLevel) => {
    if (!canAccessTechniqueLevel(progress, selectedModuleId, lvl)) {
      setLockedNotice(TECHNIQUE_LEVEL_META[lvl].requirementHint);
      return;
    }
    setLockedNotice(null);
    setSelectedLevel(lvl);
  };

  const handleToggleMetronome = () => {
    if (isMetronomeRunning) {
      stopMetronomeSafely();
      return;
    }

    beatTimestampsRef.current = [];
    audioEngine.configureSpeedTrainer(
      speedTrainerEnabled,
      activeExercise.bpmStep,
      4,
      activeExercise.targetBpm
    );
    audioEngine.startMetronome(
      bpm,
      activeExercise.beatsPerMeasure,
      activeExercise.subdivision,
      true,
      (beatIdx) => {
        setCurrentBeat(beatIdx);
        beatTimestampsRef.current.push(performance.now());
        if (beatTimestampsRef.current.length > 128) {
          beatTimestampsRef.current.shift();
        }
      },
      (newBpm) => setBpm(newBpm)
    );
    setIsMetronomeRunning(true);
  };

  const handleAdjustBpm = (delta: number) => {
    setBpm((prev) => {
      const next = Math.max(40, Math.min(210, prev + delta));
      if (isMetronomeRunning) {
        audioEngine.updateMetronomeParams(next, activeExercise.beatsPerMeasure, activeExercise.subdivision);
      }
      return next;
    });
  };

  const handlePlayDemo = () => {
    if (isPlayingDemo) {
      stopDemoPlayback();
      return;
    }
    const seq = activeExercise.notesSequence;
    if (seq.length === 0) return;

    setIsPlayingDemo(true);
    const stepMs = Math.max(160, Math.round((60000 / Math.max(45, bpm)) * (activeExercise.subdivision === 'quarter' ? 1 : 0.55)));
    seq.forEach((step, idx) => {
      const timer = window.setTimeout(() => {
        setActiveNoteStepIdx(idx);
        audioEngine.playNote(step.frequencyHz, stepMs / 1000, 0.72, 'guitar');
        if (idx === seq.length - 1) {
          const endTimer = window.setTimeout(() => {
            setIsPlayingDemo(false);
            setActiveNoteStepIdx(null);
          }, stepMs + 120);
          demoTimersRef.current.push(endTimer);
        }
      }, idx * stepMs);
      demoTimersRef.current.push(timer);
    });
  };

  const handleToggleMicrophone = async () => {
    if (isListeningMic) {
      stopMicrophoneAnalysis();
      return;
    }

    if (!analyzerRef.current) {
      analyzerRef.current = new GuitarTechniqueAudioAnalyzer();
    }
    const analyzer = analyzerRef.current;
    analyzer.resetSession();
    if (activeExercise.audioSpec.originNote && activeExercise.audioSpec.originOctave !== undefined) {
      analyzer.setOriginNote(
        activeExercise.audioSpec.originNote,
        activeExercise.audioSpec.originOctave
      );
    }

    setMicError(null);
    setAudioAnalysis(null);
    setCapturedFramesCount(0);
    sessionStartTimeRef.current = Date.now();

    const startRes = await analyzer.getPitchDetector().startListening((pitch) => {
      if (!pitch) return;
      const sample = analyzer.ingestLivePitchResult(pitch, performance.now(), {
        originNote: activeExercise.audioSpec.originNote,
        originOctave: activeExercise.audioSpec.originOctave,
      });
      setLivePitch(pitch);
      setLiveBendCents(sample.bendCentsFromOrigin);
      setCapturedFramesCount(analyzer.getSamples().length);
    });

    if (!startRes.success) {
      setMicError(
        startRes.error ||
          'Não foi possível acessar o microfone. Você pode continuar praticando com o metrônomo e registrar via Avaliação Orientada.'
      );
      setIsListeningMic(false);
      return;
    }

    setIsListeningMic(true);
  };

  const handleResetAudioSession = () => {
    if (analyzerRef.current) {
      analyzerRef.current.resetSession();
    }
    beatTimestampsRef.current = [];
    setLivePitch(null);
    setLiveBendCents(null);
    setCapturedFramesCount(0);
    setAudioAnalysis(null);
    setLastReport(null);
  };

  const handleSubmitEvaluation = () => {
    let finalAudioEval = audioAnalysis;
    if (isListeningMic && analyzerRef.current) {
      analyzerRef.current.getPitchDetector().stopListening();
      setIsListeningMic(false);
    }
    if (analyzerRef.current && analyzerRef.current.getSamples().length > 0) {
      finalAudioEval = analyzerRef.current.evaluateSession({
        ...activeExercise.audioSpec,
        expectedBeatTimestampsMs: beatTimestampsRef.current,
      });
      setAudioAnalysis(finalAudioEval);
    }

    const analyzer = analyzerRef.current || new GuitarTechniqueAudioAnalyzer();
    const checkedRatio =
      activeExercise.guidedQuestions.length > 0
        ? Object.values(guidedChecked).filter(Boolean).length /
          activeExercise.guidedQuestions.length
        : 1;
    // Bônus sutil apenas se confirmou os pontos biomecânicos objetivos
    const checklistAdjustment = Math.round((checkedRatio - 0.5) * 8);

    const report = analyzer.buildSevenMetricsReport(finalAudioEval, {
      handSynchronizationScore: syncScore + checklistAdjustment,
      cleanlinessAndNoiseControlScore: cleanlinessScore,
      enduranceAndTensionControlScore: enduranceScore,
      fluidityAndArticulationScore: fluidityScore + checklistAdjustment,
      rhythmFeelScore,
      pitchClarityScore,
      intonationFeelScore,
    });

    const isPassed = report.overallScore >= activeExercise.passScoreThreshold;
    const prevUnlocked = moduleProgress.unlockedLevel;
    const elapsedSec = Math.max(
      15,
      Math.round((Date.now() - sessionStartTimeRef.current) / 1000)
    );

    const updated = storageService.recordGuitarTechniqueAttempt({
      exerciseId: activeExercise.id,
      moduleId: activeExercise.moduleId,
      level: activeExercise.level,
      bpm,
      durationSeconds: Math.min(900, elapsedSec),
      overallScore: report.overallScore,
      isPassed,
      metrics: report.metrics,
      skillId: activeExercise.skillId,
      audioLatencyMs: finalAudioEval?.meanProcessingTimeMs,
      detectedNotesCount: finalAudioEval?.validFramesCount,
    });

    onUpdateProgress(updated);
    const nextUnlocked = getModuleProgress(updated, activeExercise.moduleId).unlockedLevel;
    const bpmAdvice = computeAdaptiveBpmRecommendation(bpm, activeExercise, report.overallScore);

    setLastReport({
      overallScore: report.overallScore,
      isPassed,
      metrics: report.metrics,
      bpmAdvice,
      unlockedNextLevel: nextUnlocked !== prevUnlocked ? nextUnlocked : undefined,
    });
  };

  // Cálculo de progresso visual do bend no SVG
  const bendTarget = activeExercise.audioSpec.targetBendCents || 0;
  const bendCurrentDisplay =
    liveBendCents !== null ? Math.max(-50, Math.min(260, Math.round(liveBendCents))) : null;

  return (
    <div className="space-y-5">
      {/* Top Header & Global Technique Readiness */}
      <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5E8EA] text-[#7B1E2B] text-xs font-bold">
                <Activity className="w-3.5 h-3.5" />
                Motor de Técnica & Performance (6 Módulos)
              </span>
              <span className="text-xs font-mono-code font-bold px-2.5 py-1 rounded-lg bg-[#F8F7F4] text-[#25252A] border border-[#D9D9D9]">
                {moduleMeta.shortTitle} · {TECHNIQUE_LEVEL_META[activeExercise.level].label} · Meta {activeExercise.targetBpm} BPM
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                  masteryInfo.mastered
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : masteryInfo.attempts > 0
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-[#F8F7F4] text-[#666672] border-[#D9D9D9]'
                }`}
              >
                {masteryInfo.statusLabel}
              </span>
            </div>
            <p className="text-xs text-[#666672] font-medium">
              Treino motor com metrônomo adaptativo, análise DSP real via microfone (afinação, bends, vibrato e ataques) e avaliação orientada transparente.
            </p>
          </div>

          {onOpenMetronomeAtBpm && (
            <button
              type="button"
              onClick={() => {
                stopMetronomeSafely();
                onOpenMetronomeAtBpm(bpm);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25252A] hover:bg-[#3A3A42] text-white text-xs font-bold transition cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-[#F5C542]" />
              Abrir no Metrônomo Pro ({bpm} BPM)
            </button>
          )}
        </div>

        {/* Seletor dos 6 Módulos Técnicos */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-3 border-t border-[#EFEFF2]">
          {GUITAR_TECHNIQUE_MODULES.map((mod) => {
            const isActive = mod.id === selectedModuleId;
            const modStat = getModuleProgress(progress, mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => handleSelectModule(mod.id)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-xs'
                    : 'bg-[#F8F7F4] text-[#25252A] border-[#E5E5EA] hover:border-[#7B1E2B]'
                }`}
              >
                <span className="block text-xs font-black truncate">{mod.shortTitle}</span>
                <span
                  className={`block text-[10px] font-mono-code mt-0.5 ${
                    isActive ? 'text-white/85' : 'text-[#666672]'
                  }`}
                >
                  Nível: {TECHNIQUE_LEVEL_META[modStat.unlockedLevel].label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Trilha Progressiva por Nível (Iniciante -> Intermediário -> Avançado) */}
        <div className="pt-2 border-t border-[#EFEFF2] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono-code font-bold uppercase text-[#666672]">
              Trilha Adaptativa do Módulo: {moduleMeta.title}
            </span>
            <span className="text-[11px] font-mono-code text-[#4D4D54]">
              Recorde: <strong className="text-[#7B1E2B]">{moduleProgress.bestBpm || activeExercise.startBpm} BPM</strong> ·{' '}
              {moduleProgress.hits}/{moduleProgress.attempts} aprovações
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {LEVELS_ORDER.map((lvl) => {
              const unlocked = canAccessTechniqueLevel(progress, selectedModuleId, lvl);
              const isCompleted = moduleProgress.completedLevels.includes(lvl);
              const isActive = selectedLevel === lvl;
              const ex = moduleExercises.find((e) => e.level === lvl);
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleSelectLevel(lvl)}
                  className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 cursor-pointer ${
                    isActive
                      ? 'bg-[#25252A] text-white border-[#25252A]'
                      : unlocked
                        ? 'bg-white text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
                        : 'bg-[#F3F3F5] text-[#666672] border-[#E5E5EA] opacity-80'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-black">
                      {TECHNIQUE_LEVEL_META[lvl].label}
                    </span>
                    <span
                      className={`block text-[11px] truncate mt-0.5 ${
                        isActive ? 'text-white/80' : 'text-[#666672]'
                      }`}
                    >
                      {ex?.subFocus || moduleMeta.shortTitle}
                    </span>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    {!unlocked ? (
                      <Lock className="w-4 h-4 text-[#7B1E2B]" />
                    ) : isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {lockedNotice && (
            <div
              role="status"
              className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2"
            >
              <Lock className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{lockedNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Two-Zone Sandbox: Interactive Stage (Left) + Metronome & Evaluation Deck (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT ZONE: Palco Interativo (Tablatura, Sequência de Notas, DSP Microfone & Biomecânica) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#D9D9D9] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFEFF2] pb-3">
              <div>
                <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                  {activeExercise.subFocus} · Subdivisão {activeExercise.subdivision}
                </span>
                <h2 className="text-lg sm:text-xl font-black text-[#25252A] mt-0.5">
                  {activeExercise.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={handlePlayDemo}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isPlayingDemo
                    ? 'bg-amber-600 text-white'
                    : 'bg-[#F5E8EA] hover:bg-[#EBD4D8] text-[#7B1E2B]'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                {isPlayingDemo ? 'Parar Demonstração' : 'Ouvir Demonstração Real'}
              </button>
            </div>

            {/* Sequência Interativa de Passos / Articulações */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono-code font-bold uppercase text-[#666672]">
                Sequência Guiada no Braço (clique em uma nota para ouvir)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeExercise.notesSequence.map((step, idx) => {
                  const isActiveStep = activeNoteStepIdx === idx;
                  const artBadge =
                    step.articulation === 'down'
                      ? '↓'
                      : step.articulation === 'up'
                        ? '↑'
                        : step.articulation === 'hammer'
                          ? 'h'
                          : step.articulation === 'pull'
                            ? 'p'
                            : step.articulation === 'bend_half'
                              ? '½b'
                              : step.articulation === 'bend_full'
                                ? '1b'
                                : step.articulation === 'slide_up'
                                  ? '/'
                                  : step.articulation === 'slide_down'
                                    ? '\\'
                                    : step.articulation === 'vibrato'
                                      ? '~'
                                      : step.articulation === 'accent'
                                        ? '>'
                                        : '';
                  return (
                    <button
                      key={`${step.stringNumber}-${step.fret}-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveNoteStepIdx(idx);
                        audioEngine.playNote(step.frequencyHz, 0.55, 0.78, 'guitar');
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-left transition cursor-pointer ${
                        isActiveStep
                          ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                          : 'bg-[#F8F7F4] text-[#25252A] border-[#E5E5EA] hover:border-[#7B1E2B]'
                      }`}
                    >
                      <span className="block text-[11px] font-mono-code font-black">
                        {step.stringNumber}ª:{step.fret} {artBadge}
                      </span>
                      <span
                        className={`block text-[10px] ${
                          isActiveStep ? 'text-white/85' : 'text-[#666672]'
                        }`}
                      >
                        {step.label || `${step.noteCipher}${step.octave}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tablatura Oficial */}
            <pre className="bg-[#1A1A20] p-4 rounded-2xl text-xs sm:text-sm font-mono-code text-[#F8F7F4] overflow-x-auto border border-[#33333E] leading-relaxed">
              {activeExercise.tablature}
            </pre>

            {/* Painel de Medição Acústica Real (Microfone + YIN + TunerSmoother) */}
            <div className="rounded-2xl border border-[#D9D9D9] bg-[#F8F7F4] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Waves className="w-4 h-4 text-[#7B1E2B]" />
                    <span className="text-xs font-black text-[#25252A]">
                      Analisador DSP em Tempo Real
                    </span>
                    <span className="text-[10px] font-mono-code font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-200">
                      Medição Real por Áudio
                    </span>
                  </div>
                  <p className="text-[11px] text-[#666672] mt-0.5">
                    Usa o detector YIN e suavizador de precisão para medir afinação, alvo de bend, estabilidade/vibrato e ataques contra o metrônomo.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMicrophone}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isListeningMic
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-[#25252A] hover:bg-[#3A3A42] text-white'
                    }`}
                  >
                    {isListeningMic ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {isListeningMic ? 'Encerrar Captação' : 'Captar com Microfone'}
                  </button>
                  {capturedFramesCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetAudioSession}
                      className="p-2 rounded-xl bg-white border border-[#D9D9D9] text-[#4D4D54] hover:text-[#25252A] cursor-pointer"
                      aria-label="Limpar leitura de áudio"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {micError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {micError}
                </div>
              )}

              {/* Telemetria de áudio real */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-xl bg-white border border-[#E5E5EA]">
                  <span className="block text-[10px] font-mono-code uppercase text-[#666672]">
                    Nota Detectada
                  </span>
                  <span className="block text-base font-mono-code font-black text-[#25252A]">
                    {livePitch?.note ? `${livePitch.note}${livePitch.octave ?? ''}` : '—'}
                  </span>
                  <span className="block text-[10px] text-[#666672]">
                    {livePitch?.frequency ? `${livePitch.frequency.toFixed(1)} Hz` : 'Aguardando som'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-[#E5E5EA]">
                  <span className="block text-[10px] font-mono-code uppercase text-[#666672]">
                    {bendTarget > 0 ? `Bend (Alvo +${bendTarget}c)` : 'Desvio Afinação'}
                  </span>
                  <span className="block text-base font-mono-code font-black text-[#7B1E2B]">
                    {bendTarget > 0
                      ? bendCurrentDisplay !== null
                        ? `${bendCurrentDisplay > 0 ? '+' : ''}${bendCurrentDisplay}c`
                        : '—'
                      : livePitch?.note
                        ? `${livePitch.cents > 0 ? '+' : ''}${livePitch.cents}c`
                        : '—'}
                  </span>
                  <span className="block text-[10px] text-[#666672]">
                    {bendTarget > 0 ? 'Variação vs origem' : 'Tolerância ±15c'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-[#E5E5EA]">
                  <span className="block text-[10px] font-mono-code uppercase text-[#666672]">
                    Estabilidade
                  </span>
                  <span className="block text-base font-mono-code font-black text-[#25252A]">
                    {livePitch?.stability ? `${livePitch.stability}%` : '—'}
                  </span>
                  <span className="block text-[10px] text-[#666672]">
                    {livePitch?.stabilityLabel || 'Sem sinal'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-[#E5E5EA]">
                  <span className="block text-[10px] font-mono-code uppercase text-[#666672]">
                    Leituras DSP
                  </span>
                  <span className="block text-base font-mono-code font-black text-[#25252A]">
                    {capturedFramesCount}
                  </span>
                  <span className="block text-[10px] text-[#666672]">
                    {audioAnalysis?.hasReliableAudio
                      ? `${audioAnalysis.meanProcessingTimeMs} ms/frame`
                      : isListeningMic
                        ? 'Analisando...'
                        : 'Opcional'}
                  </span>
                </div>
              </div>

              {bendTarget > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[10px] font-mono-code text-[#4D4D54]">
                    <span>Nota de Origem (0c)</span>
                    <span>Alvo (+{bendTarget} cents)</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white border border-[#D9D9D9] overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        bendCurrentDisplay !== null && Math.abs(bendCurrentDisplay - bendTarget) <= 20
                          ? 'bg-emerald-600'
                          : 'bg-[#7B1E2B]'
                      }`}
                      style={{
                        width: `${
                          bendCurrentDisplay !== null
                            ? Math.max(0, Math.min(100, (bendCurrentDisplay / (bendTarget * 1.25)) * 100))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {audioAnalysis && (
                <div className="p-2.5 rounded-xl bg-white border border-[#D9D9D9] text-xs text-[#25252A]">
                  <strong>Resumo acústico:</strong> {audioAnalysis.diagnosticSummary}
                </div>
              )}
            </div>

            {/* Biomecânica e Erros Frequentes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E5E5EA] space-y-2">
                <h3 className="text-xs font-black text-[#25252A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Foco Biomecânico
                </h3>
                <ul className="space-y-1.5 text-xs text-[#4D4D54]">
                  {activeExercise.biomechanicalFocus.map((tip, i) => (
                    <li key={i} className="leading-snug">• {tip}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FFF7F8] border border-rose-200 space-y-2">
                <h3 className="text-xs font-black text-[#7B1E2B] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-[#B52A3A]" />
                  Erros a Evitar
                </h3>
                <ul className="space-y-1.5 text-xs text-[#4D4D54]">
                  {activeExercise.commonMistakes.map((err, i) => (
                    <li key={i} className="leading-snug">• {err}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Metrônomo Adaptativo, Avaliação Orientada & 7 Métricas */}
        <div className="lg:col-span-5 space-y-4">
          {/* Metrônomo Adaptativo */}
          <div className="bg-[#25252A] text-white rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black block">Metrônomo Adaptativo</span>
                <span className="text-[11px] text-white/70 font-mono-code">
                  Início {activeExercise.startBpm} → Meta {activeExercise.targetBpm} BPM
                </span>
              </div>
              <span className="text-lg font-mono-code font-black text-[#F5C542]">
                {bpm} BPM
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMetronome}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  isMetronomeRunning
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-[#7B1E2B] hover:bg-[#9E2838] text-white'
                }`}
              >
                {isMetronomeRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isMetronomeRunning ? 'Pausar Metrônomo' : 'Iniciar Pulso'}
              </button>
              <button
                type="button"
                onClick={() => handleAdjustBpm(-5)}
                aria-label="Diminuir 5 BPM"
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAdjustBpm(5)}
                aria-label="Aumentar 5 BPM"
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-[11px] text-white/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={speedTrainerEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSpeedTrainerEnabled(checked);
                    if (isMetronomeRunning) {
                      audioEngine.configureSpeedTrainer(
                        checked,
                        activeExercise.bpmStep,
                        4,
                        activeExercise.targetBpm
                      );
                    }
                  }}
                  className="rounded border-white/30"
                />
                <span>Speed Trainer (+{activeExercise.bpmStep} BPM a cada 4 compassos)</span>
              </label>

              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((b) => (
                  <span
                    key={b}
                    className={`w-2.5 h-2.5 rounded-full transition-transform ${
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
          </div>

          {/* Avaliação Orientada (Transparente sobre o que o microfone não mede) */}
          <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-[#EFEFF2] pb-2.5">
              <div className="flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#7B1E2B]" />
                <h3 className="text-xs font-black text-[#25252A]">
                  Avaliação Orientada & Registro Técnico
                </h3>
              </div>
              <span className="text-[10px] font-mono-code font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                Avaliação Orientada
              </span>
            </div>

            <div className="space-y-2">
              {activeExercise.guidedQuestions.map((q) => (
                <label
                  key={q.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E5EA] text-xs text-[#25252A] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(guidedChecked[q.id])}
                    onChange={(e) =>
                      setGuidedChecked((prev) => ({
                        ...prev,
                        [q.id]: e.target.checked,
                      }))
                    }
                    className="mt-0.5"
                  />
                  <span>{q.prompt}</span>
                </label>
              ))}
            </div>

            {/* Sliders rotulados para critérios biomecânicos */}
            <div className="space-y-2.5 pt-1">
              {[
                { label: 'Sincronização entre as mãos', value: syncScore, setter: setSyncScore },
                { label: 'Fluidez e articulação', value: fluidityScore, setter: setFluidityScore },
                { label: 'Limpeza e abafamento de ruído', value: cleanlinessScore, setter: setCleanlinessScore },
                { label: 'Resistência sem tensão muscular', value: enduranceScore, setter: setEnduranceScore },
              ].map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold text-[#4D4D54]">
                    <span>{item.label}</span>
                    <span className="font-mono-code text-[#7B1E2B]">{item.value}%</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={100}
                    step={5}
                    value={item.value}
                    onChange={(e) => item.setter(Number(e.target.value))}
                    className="w-full accent-[#7B1E2B]"
                  />
                </div>
              ))}

              {!audioAnalysis?.hasReliableAudio && (
                <div className="pt-2 border-t border-[#EFEFF2] space-y-2">
                  <span className="block text-[10px] font-mono-code text-[#666672]">
                    Sem captação de microfone ativa: informe percepção de ritmo, notas e afinação (marcados como Avaliação Orientada):
                  </span>
                  {[
                    { label: 'Precisão rítmica no pulso', value: rhythmFeelScore, setter: setRhythmFeelScore },
                    { label: 'Clareza das notas', value: pitchClarityScore, setter: setPitchClarityScore },
                    { label: 'Afinação / alvo de bend', value: intonationFeelScore, setter: setIntonationFeelScore },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-[#4D4D54]">
                        <span>{item.label}</span>
                        <span className="font-mono-code text-[#25252A]">{item.value}%</span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={100}
                        step={5}
                        value={item.value}
                        onChange={(e) => item.setter(Number(e.target.value))}
                        className="w-full accent-[#25252A]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleSubmitEvaluation}
              className="w-full py-3 px-4 rounded-xl bg-[#7B1E2B] hover:bg-[#641722] text-white text-xs font-black transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <Gauge className="w-4 h-4" />
              Registrar & Avaliar Execução ({bpm} BPM)
            </button>
          </div>

          {/* Relatório das 7 Métricas Independentes */}
          {lastReport && (
            <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#EFEFF2] pb-2.5">
                <div className="flex items-center gap-2">
                  <Award
                    className={`w-5 h-5 ${
                      lastReport.isPassed ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                  <div>
                    <span className="text-xs font-black text-[#25252A] block">
                      {lastReport.isPassed
                        ? 'Execução Aprovada no Critério Técnico'
                        : 'Em Consolidação — Abaixo do Critério'}
                    </span>
                    <span className="text-[11px] text-[#666672] font-mono-code">
                      Score Geral: {lastReport.overallScore}% (mínimo {activeExercise.passScoreThreshold}%)
                    </span>
                  </div>
                </div>
              </div>

              {lastReport.unlockedNextLevel && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                  Novo nível desbloqueado em {moduleMeta.shortTitle}:{' '}
                  {TECHNIQUE_LEVEL_META[lastReport.unlockedNextLevel].label}!
                </div>
              )}

              <div className="p-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E5EA] text-xs text-[#25252A]">
                <strong className="text-[#7B1E2B]">Adaptação de BPM:</strong>{' '}
                {lastReport.bpmAdvice.rationale}
                {lastReport.bpmAdvice.recommendedBpm !== bpm && (
                  <button
                    type="button"
                    onClick={() => setBpm(lastReport.bpmAdvice.recommendedBpm)}
                    className="ml-2 px-2 py-0.5 rounded bg-[#25252A] text-white text-[10px] font-bold cursor-pointer"
                  >
                    Aplicar {lastReport.bpmAdvice.recommendedBpm} BPM
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {lastReport.metrics.map((m) => {
                  const meta = TECHNIQUE_METRIC_LABELS[m.metricId];
                  const isRealAudio = m.measurementSource === 'audio_measured';
                  return (
                    <div
                      key={m.metricId}
                      className="p-2.5 rounded-xl border border-[#E5E5EA] bg-[#F8F7F4] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#25252A]">{meta.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded ${
                              isRealAudio
                                ? 'bg-sky-100 text-sky-900 border border-sky-200'
                                : 'bg-amber-50 text-amber-900 border border-amber-200'
                            }`}
                          >
                            {isRealAudio ? 'Áudio Real' : 'Orientada'}
                          </span>
                          <span className="text-xs font-mono-code font-black text-[#7B1E2B]">
                            {m.score}%
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#4D4D54] leading-snug">{m.details}</p>
                    </div>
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
