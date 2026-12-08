import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EarEvaluationSource,
  EarTrainingIndicatorId,
  EarTrainingLevel,
  EarTrainingModuleId,
  UserProgress,
} from '../../types';
import { AudioInstrumentType, audioEngine } from '../../audio/audioEngine';
import { PitchDetectionResult } from '../../audio/guitarPitchDetector';
import { storageService } from '../../services/storageService';
import {
  canAccessEarLevel,
  EAR_INDICATOR_LABELS,
  EAR_LEVEL_META,
  EAR_TRAINING_MODULES,
  EarTrainingChallenge,
  EarTrainingExercise,
  evaluateEarChallengeAnswer,
  evaluateEarExerciseMastery,
  getDueEarReviewItems,
  getEarExercisesByModule,
  getEarModuleProgress,
} from './earTrainingEngine';
import {
  EarTranscriptionAudioMatcher,
  EarTranscriptionMatchResult,
  evaluateRhythmTapExecution,
  PlaybackTimerHandle,
  playEarChallengeAudio,
  playEarComparisonChord,
  RhythmTapEvaluation,
} from './earTrainingAudioAdapter';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Guitar,
  Headphones,
  Lock,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';

interface EarTrainingLabViewProps {
  progress: UserProgress;
  onUpdateProgress: (updated: UserProgress) => void;
}

const LEVELS_ORDER: EarTrainingLevel[] = ['iniciante', 'intermediario', 'avancado'];
const INDICATOR_ORDER: EarTrainingIndicatorId[] = [
  'note_recognition',
  'intervals',
  'chords',
  'progressions',
  'transcription',
  'rhythm',
];

const SOURCE_LABELS: Record<EarEvaluationSource, string> = {
  audio_measured: 'Medição Real (Áudio / Timestamps)',
  ear_quiz_verified: 'Verificação Auditiva Objetiva',
  guided_evaluation: 'Avaliação Guiada (Sem Microfone)',
};

export const EarTrainingLabView: React.FC<EarTrainingLabViewProps> = ({
  progress,
  onUpdateProgress,
}) => {
  const [selectedModuleId, setSelectedModuleId] = useState<EarTrainingModuleId>(
    progress.earTrainingProgress?.lastPracticedModuleId || 'note_recognition'
  );
  const [selectedLevel, setSelectedLevel] = useState<EarTrainingLevel>('iniciante');
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  // Controles de áudio e dificuldade adaptativa
  const [instrument, setInstrument] = useState<AudioInstrumentType>('guitar');
  const [tempoScale, setTempoScale] = useState<0.75 | 1.0>(1.0);
  const [arpeggioChord, setArpeggioChord] = useState<boolean>(false);
  const [activeAudioStep, setActiveAudioStep] = useState<number | null>(null);
  const playbackHandleRef = useRef<PlaybackTimerHandle | null>(null);
  const questionStartTimeRef = useRef<number>(Date.now());

  // Estado da resposta atual
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [submissionFeedback, setSubmissionFeedback] = useState<{
    isCorrect: boolean;
    score: number;
    expectedLabel: string;
    source: EarEvaluationSource;
    unlockedLevel?: EarTrainingLevel;
  } | null>(null);

  // Microfone DSP para Módulo 5 (Transcrição)
  const matcherRef = useRef<EarTranscriptionAudioMatcher | null>(null);
  const [isMicListening, setIsMicListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveMicPitch, setLiveMicPitch] = useState<PitchDetectionResult | null>(null);
  const [micMatchResult, setMicMatchResult] = useState<EarTranscriptionMatchResult | null>(null);

  // Tap rítmico real para Módulo 6 (Ritmo)
  const [tapTimestamps, setTapTimestamps] = useState<number[]>([]);
  const [tapEvaluation, setTapEvaluation] = useState<RhythmTapEvaluation | null>(null);

  // Avaliação guiada (quando aluno pratica na guitarra física sem microfone/tap)
  const [guidedNoteConfidence, setGuidedNoteConfidence] = useState<number>(80);

  const moduleMeta = useMemo(
    () =>
      EAR_TRAINING_MODULES.find((m) => m.id === selectedModuleId) || EAR_TRAINING_MODULES[0],
    [selectedModuleId]
  );

  const moduleExercises = useMemo(
    () => getEarExercisesByModule(selectedModuleId),
    [selectedModuleId]
  );

  const activeExercise: EarTrainingExercise = useMemo(() => {
    return (
      moduleExercises.find((e) => e.level === selectedLevel) || moduleExercises[0]
    );
  }, [moduleExercises, selectedLevel]);

  const activeChallenge: EarTrainingChallenge = useMemo(() => {
    return (
      activeExercise.challenges[challengeIdx % activeExercise.challenges.length] ||
      activeExercise.challenges[0]
    );
  }, [activeExercise, challengeIdx]);

  const moduleProgress = useMemo(
    () => getEarModuleProgress(progress, selectedModuleId),
    [progress, selectedModuleId]
  );

  const exerciseStats = progress.earTrainingProgress?.exercises?.[activeExercise.id];
  const exerciseMastery = useMemo(
    () => evaluateEarExerciseMastery(exerciseStats),
    [exerciseStats]
  );

  const todayIso = storageService.getLocalDateString();
  const dueReviews = useMemo(
    () => getDueEarReviewItems(progress, todayIso),
    [progress, todayIso]
  );

  const stopAudioAndMic = () => {
    playbackHandleRef.current?.cancel();
    playbackHandleRef.current = null;
    audioEngine.stopAllSounds();
    if (matcherRef.current) {
      matcherRef.current.getPitchDetector().stopListening();
    }
    setIsMicListening(false);
    setActiveAudioStep(null);
  };

  useEffect(() => {
    stopAudioAndMic();
    setSelectedOptionId(null);
    setSubmissionFeedback(null);
    setMicMatchResult(null);
    setLiveMicPitch(null);
    setMicError(null);
    setTapTimestamps([]);
    setTapEvaluation(null);
    questionStartTimeRef.current = Date.now();
  }, [activeChallenge.id]);

  useEffect(() => {
    return () => {
      stopAudioAndMic();
    };
  }, []);

  const handleSelectModule = (modId: EarTrainingModuleId) => {
    setSelectedModuleId(modId);
    setLockedNotice(null);
    setChallengeIdx(0);
    const unlocked = getEarModuleProgress(progress, modId).unlockedLevel;
    if (!canAccessEarLevel(progress, modId, selectedLevel)) {
      setSelectedLevel(unlocked);
    }
  };

  const handleSelectLevel = (lvl: EarTrainingLevel) => {
    if (!canAccessEarLevel(progress, selectedModuleId, lvl)) {
      setLockedNotice(EAR_LEVEL_META[lvl].requirementHint);
      return;
    }
    setLockedNotice(null);
    setSelectedLevel(lvl);
    setChallengeIdx(0);
  };

  const handlePlayExample = (includeReference = true) => {
    playbackHandleRef.current?.cancel();
    playbackHandleRef.current = playEarChallengeAudio(activeChallenge, {
      instrument,
      arpeggioChord,
      includeReference,
      tempoScale,
      onStepHighlight: (idx) => setActiveAudioStep(idx),
    });
  };

  const handlePlayReferenceOnly = () => {
    if (!activeChallenge.referenceNote) return;
    audioEngine.playNote(activeChallenge.referenceNote.frequencyHz, 1.3, 0.72, instrument);
  };

  const persistAttempt = (params: {
    selectedAnswer: string;
    expectedAnswer: string;
    isCorrect: boolean;
    score: number;
    measurementSource: EarEvaluationSource;
  }) => {
    const durationSeconds = Math.max(
      3,
      Math.round((Date.now() - questionStartTimeRef.current) / 1000)
    );
    const prevUnlocked = getEarModuleProgress(progress, selectedModuleId).unlockedLevel;
    const updated = storageService.recordEarTrainingAttempt({
      moduleId: selectedModuleId,
      exerciseId: activeExercise.id,
      level: selectedLevel,
      indicatorId: moduleMeta.indicatorId,
      spacedKey: activeChallenge.spacedKey,
      promptLabel: `${moduleMeta.shortTitle}: ${activeChallenge.correctDisplayLabel}`,
      selectedAnswer: params.selectedAnswer,
      expectedAnswer: params.expectedAnswer,
      isCorrect: params.isCorrect,
      score: params.score,
      measurementSource: params.measurementSource,
      durationSeconds,
      skillId: moduleMeta.skillId,
    });
    const newUnlocked = getEarModuleProgress(updated, selectedModuleId).unlockedLevel;
    onUpdateProgress(updated);

    setSubmissionFeedback({
      isCorrect: params.isCorrect,
      score: params.score,
      expectedLabel: params.expectedAnswer,
      source: params.measurementSource,
      unlockedLevel: newUnlocked !== prevUnlocked ? newUnlocked : undefined,
    });
  };

  const handleSelectQuizOption = (optId: string, optLabel: string) => {
    if (submissionFeedback) return;
    setSelectedOptionId(optId);
    const res = evaluateEarChallengeAnswer(activeChallenge, optId);
    persistAttempt({
      selectedAnswer: optLabel,
      expectedAnswer: res.expectedLabel,
      isCorrect: res.isCorrect,
      score: res.score,
      measurementSource: 'ear_quiz_verified',
    });
  };

  const handleToggleMicComparison = async () => {
    if (isMicListening) {
      if (matcherRef.current) {
        matcherRef.current.getPitchDetector().stopListening();
        const evalResult = matcherRef.current.evaluateAgainstSequence(
          activeChallenge.expectedNoteSequence || []
        );
        setMicMatchResult(evalResult);
      }
      setIsMicListening(false);
      return;
    }

    setMicError(null);
    setMicMatchResult(null);
    if (!matcherRef.current) {
      matcherRef.current = new EarTranscriptionAudioMatcher();
    } else {
      matcherRef.current.reset();
    }

    try {
      await matcherRef.current.getPitchDetector().startListening((res) => {
        if (!res) return;
        setLiveMicPitch(res);
        matcherRef.current?.ingestLivePitchResult(res, performance.now());
      });
      setIsMicListening(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível acessar o microfone. Use os botões de resposta ou avaliação guiada.';
      setMicError(msg);
      setIsMicListening(false);
    }
  };

  const handleSubmitMicTranscription = () => {
    if (!micMatchResult || !micMatchResult.hasReliableAudio || micMatchResult.accuracyPercent === null) {
      return;
    }
    const passed = micMatchResult.accuracyPercent >= 75;
    persistAttempt({
      selectedAnswer: micMatchResult.detectedSequence.join(' → '),
      expectedAnswer: micMatchResult.expectedSequence.join(' → '),
      isCorrect: passed,
      score: micMatchResult.accuracyPercent,
      measurementSource: 'audio_measured',
    });
  };

  const handleRecordTap = () => {
    const now = performance.now();
    setTapTimestamps((prev) => {
      const next = [...prev, now];
      if (activeChallenge.rhythmPattern && next.length >= 2) {
        setTapEvaluation(evaluateRhythmTapExecution(next, activeChallenge.rhythmPattern));
      }
      return next;
    });
  };

  const handleSubmitTapRhythm = () => {
    if (!tapEvaluation || !tapEvaluation.hasValidTaps) return;
    persistAttempt({
      selectedAnswer: `Tap (${tapEvaluation.matchedCount}/${tapEvaluation.expectedCount}, desvio ${tapEvaluation.meanOffsetMs ?? '—'} ms)`,
      expectedAnswer: activeChallenge.correctDisplayLabel,
      isCorrect: tapEvaluation.isPassed,
      score: tapEvaluation.accuracyPercent,
      measurementSource: 'audio_measured',
    });
  };

  const handleSubmitGuidedEvaluation = () => {
    if (submissionFeedback) return;
    const passed = guidedNoteConfidence >= 70;
    persistAttempt({
      selectedAnswer: `Prática física na guitarra (${guidedNoteConfidence}%)`,
      expectedAnswer: activeChallenge.correctDisplayLabel,
      isCorrect: passed,
      score: guidedNoteConfidence,
      measurementSource: 'guided_evaluation',
    });
  };

  const handleNextChallenge = () => {
    setChallengeIdx((prev) => (prev + 1) % activeExercise.challenges.length);
  };

  const handleJumpToDueReview = (itemKey: string, modId: EarTrainingModuleId, lvl: EarTrainingLevel) => {
    setSelectedModuleId(modId);
    if (canAccessEarLevel(progress, modId, lvl)) {
      setSelectedLevel(lvl);
    }
    const modEx = getEarExercisesByModule(modId).find((e) => e.level === lvl);
    if (modEx) {
      const foundIdx = modEx.challenges.findIndex((c) => c.spacedKey === itemKey);
      if (foundIdx >= 0) {
        setChallengeIdx(foundIdx);
      }
    }
  };

  const indicatorsMap = progress.earTrainingProgress?.indicators || {};
  const recentSessions = progress.earTrainingProgress?.recentSessions || [];

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Seletor dos 6 Módulos */}
      <div className="bg-white dark:bg-[#22141A] border border-[#D9D9D9] dark:border-[#422933] rounded-3xl p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7B1E2B] dark:text-[#FF6B81]">
              <Headphones className="w-4 h-4 shrink-0" />
              <span>Central de Prática</span>
              <span aria-hidden="true">·</span>
              <span>Módulo Ouvido Musical</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {progress.earTrainingProgress?.totalChallengesCompleted || 0} desafios concluídos
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-black text-[#25252A] dark:text-[#F8F7F4] tracking-tight">
              Inteligência Auditiva e Percepção Musical
            </h1>
            <p className="text-xs sm:text-sm text-[#666672] dark:text-[#B8B3C0] leading-relaxed">
              Treine o ouvido por comparação real de alturas, intervalos, acordes do catálogo da guitarra, progressões, transcrição e ritmo com revisão espaçada.
            </p>
          </div>

          {/* Controles de Timbre e Velocidade */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-2 bg-[#F8F7F4] dark:bg-[#2D1A22] border border-[#D9D9D9] dark:border-[#422933] rounded-xl px-3 py-2 font-semibold text-[#25252A] dark:text-[#F8F7F4]">
              <span>Timbre:</span>
              <select
                value={instrument}
                onChange={(e) => setInstrument(e.target.value as AudioInstrumentType)}
                className="bg-transparent font-bold text-[#7B1E2B] dark:text-[#FF6B81] focus:outline-none cursor-pointer"
              >
                <option value="guitar">Guitarra Elétrica</option>
                <option value="violao">Violão Acústico</option>
                <option value="piano">Piano de Referência</option>
                <option value="bass">Contrabaixo</option>
              </select>
            </label>

            <div className="flex items-center gap-1 p-1 bg-[#F8F7F4] dark:bg-[#2D1A22] border border-[#D9D9D9] dark:border-[#422933] rounded-xl">
              <button
                type="button"
                onClick={() => setTempoScale(0.75)}
                className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition cursor-pointer ${
                  tempoScale === 0.75
                    ? 'bg-[#7B1E2B] text-white'
                    : 'text-[#666672] hover:text-[#25252A]'
                }`}
              >
                0.75× Lento
              </button>
              <button
                type="button"
                onClick={() => setTempoScale(1.0)}
                className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition cursor-pointer ${
                  tempoScale === 1.0
                    ? 'bg-[#7B1E2B] text-white'
                    : 'text-[#666672] hover:text-[#25252A]'
                }`}
              >
                1.0× Normal
              </button>
            </div>
          </div>
        </div>

        {/* Seletor dos 6 Módulos */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {EAR_TRAINING_MODULES.map((mod) => {
            const isActive = mod.id === selectedModuleId;
            const modProg = getEarModuleProgress(progress, mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => handleSelectModule(mod.id)}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-1 ${
                  isActive
                    ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-xs'
                    : 'bg-[#F8F7F4] dark:bg-[#2D1A22] text-[#25252A] dark:text-[#F8F7F4] border-[#D9D9D9] dark:border-[#422933] hover:border-[#7B1E2B]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums opacity-80">
                  <span>0{mod.order}</span>
                  <span>
                    {modProg.hits}/{modProg.attempts}
                  </span>
                </div>
                <span className="font-bold text-xs sm:text-sm truncate">{mod.title}</span>
              </button>
            );
          })}
        </div>

        {/* Trilha Adaptativa de Níveis (com Gating Estrito) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE6E8] dark:border-[#422933]">
          <div className="flex flex-wrap items-center gap-2">
            {LEVELS_ORDER.map((lvl) => {
              const unlocked = canAccessEarLevel(progress, selectedModuleId, lvl);
              const isSelected = selectedLevel === lvl;
              const completed = moduleProgress.completedLevels.includes(lvl);
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleSelectLevel(lvl)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#25252A] text-white border-[#25252A]'
                      : unlocked
                        ? 'bg-white dark:bg-[#2D1A22] text-[#25252A] dark:text-[#F8F7F4] border-[#D9D9D9] hover:border-[#7B1E2B]'
                        : 'bg-[#F8F7F4] dark:bg-[#1B1014] text-[#8E8E99] border-[#D9D9D9] opacity-75'
                  }`}
                >
                  {!unlocked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : null}
                  <span>{EAR_LEVEL_META[lvl].label}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs text-[#666672] dark:text-[#B8B3C0] tabular-nums">
            <span>{activeExercise.title}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-[#7B1E2B] dark:text-[#FF6B81]">
              {exerciseMastery.statusLabel}
            </span>
          </div>
        </div>

        {lockedNotice && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
            {lockedNotice}
          </div>
        )}
      </div>

      {/* Fila de Revisão Espaçada (quando houver itens devidos) */}
      {dueReviews.length > 0 && (
        <div className="bg-white dark:bg-[#22141A] border border-[#D9D9D9] dark:border-[#422933] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-[#7B1E2B] dark:text-[#FF6B81] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Revisão Espaçada Prioritária ({dueReviews.length} itens agendados)</span>
            </div>
            <p className="text-xs text-[#666672] dark:text-[#B8B3C0]">
              Próximo item recomendado: <strong className="text-[#25252A] dark:text-[#F8F7F4]">{dueReviews[0].label}</strong> ({dueReviews[0].correct}/{dueReviews[0].attempts} acertos)
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              handleJumpToDueReview(
                dueReviews[0].itemKey,
                dueReviews[0].moduleId,
                dueReviews[0].level
              )
            }
            className="px-4 py-2 rounded-xl bg-[#7B1E2B] hover:bg-[#B52A3A] text-white text-xs font-bold transition whitespace-nowrap cursor-pointer"
          >
            Praticar Item da Revisão
          </button>
        </div>
      )}

      {/* Layout Principal em 2 Zonas (Stage Auditivo + Painel de 6 Indicadores) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ZONA 1 (7 colunas): PALCO INTERATIVO DE AUDIÇÃO E RESPOSTA */}
        <div className="lg:col-span-7 bg-white dark:bg-[#22141A] border border-[#D9D9D9] dark:border-[#422933] rounded-3xl p-6 shadow-xs space-y-6">
          {/* Meta do desafio */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EAE6E8] dark:border-[#422933]">
            <div>
              <div className="text-xs text-[#666672] dark:text-[#B8B3C0] tabular-nums">
                <span>Desafio {(challengeIdx % activeExercise.challenges.length) + 1} de {activeExercise.challenges.length}</span>
                <span aria-hidden="true"> · </span>
                <span>{moduleMeta.title}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#25252A] dark:text-[#F8F7F4] mt-0.5">
                {activeChallenge.promptTitle}
              </h2>
            </div>

            {activeChallenge.moduleId === 'chord_recognition' && (
              <div className="flex items-center gap-1 p-1 bg-[#F8F7F4] rounded-xl border border-[#D9D9D9] text-xs">
                <button
                  type="button"
                  onClick={() => setArpeggioChord(false)}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    !arpeggioChord ? 'bg-[#7B1E2B] text-white' : 'text-[#666672]'
                  }`}
                >
                  Bloco
                </button>
                <button
                  type="button"
                  onClick={() => setArpeggioChord(true)}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    arpeggioChord ? 'bg-[#7B1E2B] text-white' : 'text-[#666672]'
                  }`}
                >
                  Dedilhado
                </button>
              </div>
            )}
          </div>

          <p className="text-xs sm:text-sm text-[#4D4D54] dark:text-[#D5D0DC] leading-relaxed">
            {activeChallenge.promptInstruction}
          </p>

          {/* Controles de Reprodução Auditiva */}
          <div className="p-5 rounded-2xl bg-[#25252A] text-white space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handlePlayExample(true)}
                className="px-5 py-3 rounded-xl bg-[#7B1E2B] hover:bg-[#B52A3A] text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Ouvir Exemplo</span>
              </button>

              {activeChallenge.referenceNote && (
                <button
                  type="button"
                  onClick={handlePlayReferenceOnly}
                  className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-2 transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    Referência ({activeChallenge.referenceNote.note}
                    {activeChallenge.referenceNote.octave})
                  </span>
                </button>
              )}

              {activeChallenge.moduleId === 'note_recognition' && activeChallenge.referenceNote && (
                <button
                  type="button"
                  onClick={() => handlePlayExample(false)}
                  className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-2 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Só Nota-Alvo</span>
                </button>
              )}

              <button
                type="button"
                onClick={stopAudioAndMic}
                className="px-3.5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer ml-auto"
                aria-label="Parar áudio"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Parar</span>
              </button>
            </div>

            {/* Visualização discreta de passos / batidas em execução */}
            {(activeChallenge.notes || activeChallenge.progression || activeChallenge.rhythmPattern) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 text-xs tabular-nums">
                <span className="text-white/60">Pulso / Eventos:</span>
                {activeChallenge.progression
                  ? activeChallenge.progression.chords.map((_, i) => (
                      <span
                        key={i}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                          activeAudioStep === i
                            ? 'bg-[#F5C542] text-[#25252A]'
                            : 'bg-white/10 text-white/75'
                        }`}
                      >
                        Acorde {i + 1}
                      </span>
                    ))
                  : activeChallenge.rhythmPattern
                    ? activeChallenge.rhythmPattern.beatOffsetsBeats.map((_, i) => (
                        <span
                          key={i}
                          className={`w-6 h-6 rounded-lg font-mono text-[11px] font-bold flex items-center justify-center transition ${
                            activeAudioStep === i
                              ? 'bg-[#F5C542] text-[#25252A]'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {i + 1}
                        </span>
                      ))
                    : activeChallenge.notes?.map((_, i) => (
                        <span
                          key={i}
                          className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                            activeAudioStep === i
                              ? 'bg-[#F5C542] text-[#25252A]'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          Nota {i + 1}
                        </span>
                      ))}
              </div>
            )}
          </div>

          {/* Opções Objetivas de Resposta */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-[#7B1E2B] dark:text-[#FF6B81]">
              Selecione a identificação auditiva correspondente:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeChallenge.options.map((opt) => {
                const isPicked = selectedOptionId === opt.id;
                const isAnswer = opt.id === activeChallenge.correctOptionId;
                let stateClass =
                  'bg-[#F8F7F4] dark:bg-[#2D1A22] border-[#D9D9D9] dark:border-[#422933] hover:border-[#7B1E2B] text-[#25252A] dark:text-[#F8F7F4]';
                if (submissionFeedback) {
                  if (isAnswer) {
                    stateClass =
                      'bg-emerald-50 border-emerald-400 text-emerald-950';
                  } else if (isPicked && !submissionFeedback.isCorrect) {
                    stateClass = 'bg-rose-50 border-rose-400 text-rose-950';
                  }
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(submissionFeedback)}
                    onClick={() => handleSelectQuizOption(opt.id, opt.label)}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer disabled:cursor-default flex flex-col gap-0.5 ${stateClass}`}
                  >
                    <span className="font-bold text-sm">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="text-[11px] opacity-75">{opt.sublabel}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ferramenta Adicional Módulo 5: Comparação Real por Microfone (DSP) */}
          {activeChallenge.moduleId === 'transcription' && (
            <div className="p-4 rounded-2xl border border-[#D9D9D9] dark:border-[#422933] bg-[#F8F7F4] dark:bg-[#2D1A22] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#25252A] dark:text-[#F8F7F4]">
                    Reproduzir na Guitarra via Microfone (Comparação DSP Real)
                  </div>
                  <p className="text-[11px] text-[#666672] dark:text-[#B8B3C0]">
                    Toque a frase uma nota por vez após iniciar a escuta para comparar sua execução com a referência.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMicComparison}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                      isMicListening
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#25252A] text-white hover:bg-[#3A3A42]'
                    }`}
                  >
                    {isMicListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{isMicListening ? 'Encerrar Captura' : 'Capturar Guitarra'}</span>
                  </button>
                </div>
              </div>

              {liveMicPitch && liveMicPitch.note && isMicListening && (
                <div className="text-xs font-mono tabular-nums text-[#7B1E2B] dark:text-[#FF6B81]">
                  Nota captada: <strong>{liveMicPitch.note}{liveMicPitch.octave ?? ''}</strong> ({Math.round(liveMicPitch.frequency)} Hz · confiança {Math.round(liveMicPitch.confidence * 100)}%)
                </div>
              )}

              {micError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                  {micError}
                </div>
              )}

              {micMatchResult && (
                <div className="p-3 rounded-xl bg-white dark:bg-[#22141A] border border-[#D9D9D9] space-y-2 text-xs">
                  <div className="font-bold text-[#25252A] dark:text-[#F8F7F4]">
                    {micMatchResult.summary}
                  </div>
                  {micMatchResult.hasReliableAudio && micMatchResult.accuracyPercent !== null && !submissionFeedback && (
                    <button
                      type="button"
                      onClick={handleSubmitMicTranscription}
                      className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white font-bold text-xs cursor-pointer"
                    >
                      Registrar Execução Medida ({micMatchResult.accuracyPercent}%)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Ferramenta Adicional Módulo 6: Tap Rítmico Real (Medição em ms) */}
          {activeChallenge.moduleId === 'rhythm' && activeChallenge.rhythmPattern && (
            <div className="p-4 rounded-2xl border border-[#D9D9D9] dark:border-[#422933] bg-[#F8F7F4] dark:bg-[#2D1A22] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#25252A] dark:text-[#F8F7F4]">
                    Reproduzir Padrão Rítmico por Tap (Medição em Milissegundos)
                  </div>
                  <p className="text-[11px] text-[#666672] dark:text-[#B8B3C0]">
                    Bata no ritmo a {activeChallenge.rhythmPattern.bpm} BPM ({activeChallenge.rhythmPattern.beatOffsetsBeats.length} ataques esperados).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRecordTap}
                    className="px-4 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#B52A3A] active:scale-95 text-white font-bold text-xs cursor-pointer transition"
                  >
                    TAP ({tapTimestamps.length}/{activeChallenge.rhythmPattern.beatOffsetsBeats.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTapTimestamps([]);
                      setTapEvaluation(null);
                    }}
                    className="p-2.5 rounded-xl bg-white border border-[#D9D9D9] text-[#666672] hover:text-[#25252A] cursor-pointer"
                    aria-label="Zerar taps"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {tapEvaluation && tapEvaluation.hasValidTaps && (
                <div className="p-3 rounded-xl bg-white dark:bg-[#22141A] border border-[#D9D9D9] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#25252A] dark:text-[#F8F7F4] tabular-nums">
                    {tapEvaluation.diagnostic} · Precisão: <strong>{tapEvaluation.accuracyPercent}%</strong>
                  </span>
                  {!submissionFeedback && (
                    <button
                      type="button"
                      onClick={handleSubmitTapRhythm}
                      className="px-3.5 py-2 rounded-xl bg-[#25252A] text-white font-bold text-xs cursor-pointer"
                    >
                      Registrar Tap Medido
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Autoavaliação Guiada (explícita, separada de medições reais) */}
          {!submissionFeedback && (
            <div className="pt-3 border-t border-[#EAE6E8] dark:border-[#422933] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 flex-1 min-w-[220px]">
                <label className="text-[#666672] dark:text-[#B8B3C0] whitespace-nowrap">
                  Prática guiada sem mic: <strong className="tabular-nums text-[#25252A] dark:text-[#F8F7F4]">{guidedNoteConfidence}%</strong>
                </label>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={guidedNoteConfidence}
                  onChange={(e) => setGuidedNoteConfidence(Number(e.target.value))}
                  className="flex-1 accent-[#7B1E2B]"
                  aria-label="Confiança na reprodução física na guitarra"
                />
              </div>
              <button
                type="button"
                onClick={handleSubmitGuidedEvaluation}
                className="px-3.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] hover:bg-[#EAE6E8] text-[#25252A] font-semibold text-xs whitespace-nowrap cursor-pointer"
              >
                Registrar Avaliação Guiada
              </button>
            </div>
          )}

          {/* Feedback Imediato + Comparação Auditiva + Próximo */}
          {submissionFeedback && (
            <div
              className={`p-4 rounded-2xl border space-y-3 ${
                submissionFeedback.isCorrect
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-rose-50 border-rose-300 text-rose-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {submissionFeedback.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                  <span>
                    {submissionFeedback.isCorrect
                      ? 'Identificação correta!'
                      : `Resposta esperada: ${submissionFeedback.expectedLabel}`}
                  </span>
                </div>
                <span className="text-xs font-semibold opacity-80">
                  {SOURCE_LABELS[submissionFeedback.source]} · {submissionFeedback.score}%
                </span>
              </div>

              <p className="text-xs leading-relaxed">{activeChallenge.explanation}</p>

              <div className="flex items-start gap-2 text-xs pt-1 opacity-90">
                <Guitar className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{activeChallenge.guitarApplicationTip}</span>
              </div>

              {submissionFeedback.unlockedLevel && (
                <div className="p-2.5 rounded-xl bg-white/80 border border-emerald-300 text-xs font-bold text-emerald-900">
                  Novo nível desbloqueado neste módulo: {EAR_LEVEL_META[submissionFeedback.unlockedLevel].label}!
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeChallenge.chordStep && (
                  <button
                    type="button"
                    onClick={() =>
                      playEarComparisonChord(activeChallenge.chordStep!.frequenciesHz, instrument)
                    }
                    className="px-3.5 py-2 rounded-xl bg-white border border-black/15 text-xs font-bold cursor-pointer"
                  >
                    Ouvir Acorde Novamente ({activeChallenge.chordStep.symbol})
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNextChallenge}
                  className="px-4 py-2 rounded-xl bg-[#7B1E2B] hover:bg-[#B52A3A] text-white text-xs font-bold flex items-center gap-1.5 ml-auto cursor-pointer"
                >
                  <span>Próximo Desafio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ZONA 2 (5 colunas): 6 INDICADORES INDEPENDENTES & HISTÓRICO */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-[#22141A] border border-[#D9D9D9] dark:border-[#422933] rounded-3xl p-6 shadow-xs space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-black text-[#25252A] dark:text-[#F8F7F4]">
                Indicadores Auditivos Independentes
              </h3>
              <p className="text-xs text-[#666672] dark:text-[#B8B3C0]">
                Resultados objetivos/medidos por áudio separados de autoavaliações guiadas.
              </p>
            </div>

            <div className="space-y-3">
              {INDICATOR_ORDER.map((indId) => {
                const bucket = indicatorsMap[indId];
                const scoreVal = bucket?.averageScore ?? 0;
                const realCount = bucket?.realMeasuredSamples ?? 0;
                const guidedCount = bucket?.guidedSamples ?? 0;

                return (
                  <div
                    key={indId}
                    className="p-3 rounded-2xl bg-[#F8F7F4] dark:bg-[#2D1A22] border border-[#EAE6E8] dark:border-[#422933] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#25252A] dark:text-[#F8F7F4]">
                        {EAR_INDICATOR_LABELS[indId]}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#7B1E2B] dark:text-[#FF6B81]">
                        {bucket ? `${scoreVal}%` : '—'}
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-[#E6E2E4] dark:bg-[#3A222C] overflow-hidden">
                      <div
                        className="h-full bg-[#7B1E2B] transition-all"
                        style={{ width: `${scoreVal}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#666672] dark:text-[#B8B3C0] tabular-nums">
                      <span>Reais/Objetivas: {realCount}</span>
                      <span>Guiadas: {guidedCount}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Histórico recente */}
          <div className="bg-white dark:bg-[#22141A] border border-[#D9D9D9] dark:border-[#422933] rounded-3xl p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-[#25252A] dark:text-[#F8F7F4]">
              Registros Auditivos Recentes
            </h3>
            {recentSessions.length === 0 ? (
              <p className="text-xs text-[#666672] dark:text-[#B8B3C0]">
                Conclua um desafio para registrar seu histórico e ativar a revisão espaçada.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {recentSessions.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-[#F8F7F4] dark:bg-[#2D1A22] border border-[#EAE6E8] dark:border-[#422933] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#25252A] dark:text-[#F8F7F4] truncate">
                        {item.promptLabel}
                      </div>
                      <div className="text-[11px] text-[#666672] dark:text-[#B8B3C0] truncate">
                        {SOURCE_LABELS[item.measurementSource]}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        item.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {item.score}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
