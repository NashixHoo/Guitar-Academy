import test from 'node:test';
import assert from 'node:assert/strict';

import {
  areEarNotesEnharmonic,
  CANONICAL_EAR_INTERVALS,
  canAccessEarLevel,
  computeNextSpacedItemState,
  EAR_TRAINING_EXERCISES,
  EAR_TRAINING_MODULES,
  evaluateEarChallengeAnswer,
  getAllEarChallenges,
  getDueEarReviewItems,
  resolveEarNoteFrequency,
} from '../academia/ouvido/earTrainingEngine';
import {
  EarTranscriptionAudioMatcher,
  evaluateRhythmTapExecution,
} from '../academia/ouvido/earTrainingAudioAdapter';
import {
  createDefaultProgress,
  mergeProgressStates,
  storageService,
  validateBackupData,
} from '../services/storageService';
import { verifyCurriculumIntegrity } from '../academia/curriculum/masterCurriculumRegistry';

function ensureMockStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as Record<string, unknown>).localStorage = mockStorage;
  return mockStorage;
}

function synthTone(freqHz: number, sampleRate = 44100, length = 4096, amplitude = 0.55): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    buf[i] =
      amplitude *
      (Math.sin(2 * Math.PI * freqHz * t) + 0.25 * Math.sin(2 * Math.PI * freqHz * 2 * t));
  }
  return buf;
}

function synthWhiteNoise(length = 4096, amplitude = 0.2): Float32Array {
  const buf = new Float32Array(length);
  let seed = 98765;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    buf[i] = ((seed / 0xffffffff) * 2 - 1) * amplitude;
  }
  return buf;
}

test('V3.4 — Precisão exata de frequências (A4=440Hz), enarmonia e cobertura completa dos 6 módulos', () => {
  assert.equal(EAR_TRAINING_MODULES.length, 6);
  assert.equal(EAR_TRAINING_EXERCISES.length, 18); // 6 módulos × 3 níveis
  const allChallenges = getAllEarChallenges();
  assert.equal(allChallenges.length, 54); // 18 exercícios × 3 desafios cada
  assert.equal(CANONICAL_EAR_INTERVALS.length, 13); // Uníssono (0) a Oitava (12)

  // Frequências de referência exatas
  assert.equal(resolveEarNoteFrequency('A', 4).frequencyHz, 440);
  assert.equal(resolveEarNoteFrequency('C', 4).frequencyHz, 261.63);
  assert.equal(resolveEarNoteFrequency('E', 2).frequencyHz, 82.41);
  assert.equal(resolveEarNoteFrequency('D', 5).frequencyHz, 587.33);

  // Enarmonia rigorosa
  assert.equal(areEarNotesEnharmonic('C#', 'Db'), true);
  assert.equal(areEarNotesEnharmonic('F#', 'Gb'), true);
  assert.equal(areEarNotesEnharmonic('Bb', 'A#'), true);
  assert.equal(areEarNotesEnharmonic('C', 'C#'), false);

  // Avaliação de resposta enarmônica no Módulo 1
  const accChallenge = allChallenges.find((c) => c.id === 'note-inter-2')!; // Bb3
  assert.equal(evaluateEarChallengeAnswer(accChallenge, 'A#').isCorrect, true);
  assert.equal(evaluateEarChallengeAnswer(accChallenge, 'Bb').isCorrect, true);
  assert.equal(evaluateEarChallengeAnswer(accChallenge, 'B').isCorrect, false);
});

test('V3.4 — Correspondência rigorosa entre áudio (intervalos, acordes, inversões, progressões) e resposta correta', () => {
  const allChallenges = getAllEarChallenges();

  // Intervalos: verificar razão matemática f2/f1 para ascendente, descendente e simultâneo
  const intervalChallenges = allChallenges.filter((c) => c.moduleId === 'intervals');
  assert.ok(intervalChallenges.some((c) => c.intervalDirection === 'ascending'));
  assert.ok(intervalChallenges.some((c) => c.intervalDirection === 'descending'));
  assert.ok(intervalChallenges.some((c) => c.intervalDirection === 'harmonic'));

  for (const ch of intervalChallenges) {
    assert.ok(ch.notes && ch.notes.length === 2);
    const f1 = ch.notes[0].frequencyHz;
    const f2 = ch.notes[1].frequencyHz;
    const semitones = ch.intervalSemitones!;
    const expectedRatio =
      ch.intervalDirection === 'descending'
        ? Math.pow(2, -semitones / 12)
        : Math.pow(2, semitones / 12);
    assert.ok(Math.abs(f2 / f1 - expectedRatio) < 0.002, `Razão incorreta em ${ch.id}`);
  }

  // Acordes & Inversões do catálogo oficial da guitarra
  const chordChallenges = allChallenges.filter((c) => c.moduleId === 'chord_recognition');
  const firstInv = chordChallenges.find((c) => c.id === 'chord-inter-2')!; // C/E (1ª inversão)
  assert.ok(firstInv.chordStep);
  assert.equal(firstInv.chordStep.inversion, '1ª Inversão');
  assert.ok(firstInv.chordStep.frequenciesHz.length >= 3);
  // A nota mais grave deve ser E (3ª maior de C)
  assert.equal(areEarNotesEnharmonic(firstInv.chordStep.notes[0], 'E'), true);

  const secondInv = chordChallenges.find((c) => c.id === 'chord-adv-3')!; // G/D (2ª inversão)
  assert.ok(secondInv.chordStep);
  assert.equal(secondInv.chordStep.inversion, '2ª Inversão');
  assert.equal(areEarNotesEnharmonic(secondInv.chordStep.notes[0], 'D'), true);

  // Progressões harmônicas têm acordes reais com frequências válidas
  const progChallenges = allChallenges.filter((c) => c.moduleId === 'progressions');
  assert.ok(progChallenges.length === 9);
  for (const p of progChallenges) {
    assert.ok(p.progression && p.progression.chords.length >= 3);
    for (const c of p.progression.chords) {
      assert.ok(c.frequenciesHz.every((f) => f > 60 && f < 2000));
    }
  }
});

test('V3.4 — Transcrição DSP via microfone valida melodia real em PCM e rejeita silêncio/ruído', () => {
  const matcher = new EarTranscriptionAudioMatcher();
  const phrase = ['A', 'C', 'D', 'E'];
  const freqs = [
    resolveEarNoteFrequency('A', 3).frequencyHz,
    resolveEarNoteFrequency('C', 4).frequencyHz,
    resolveEarNoteFrequency('D', 4).frequencyHz,
    resolveEarNoteFrequency('E', 4).frequencyHz,
  ];

  let ts = 0;
  for (const f of freqs) {
    const pcm = synthTone(f);
    matcher.processBufferFrame(pcm, 44100, ts);
    ts += 150;
    matcher.processBufferFrame(pcm, 44100, ts);
    ts += 150;
  }

  const okRes = matcher.evaluateAgainstSequence(phrase);
  assert.equal(okRes.hasReliableAudio, true);
  assert.equal(okRes.measurementSource, 'audio_measured');
  assert.equal(okRes.matchedNotesCount, 4);
  assert.equal(okRes.accuracyPercent, 100);
  assert.ok(okRes.meanProcessingTimeMs < 50);

  // Ruído branco e silêncio nunca produzem falsa medição positiva
  const noiseMatcher = new EarTranscriptionAudioMatcher();
  noiseMatcher.processBufferFrame(new Float32Array(4096), 44100, 0);
  noiseMatcher.processBufferFrame(synthWhiteNoise(), 44100, 100);
  const badRes = noiseMatcher.evaluateAgainstSequence(phrase);
  assert.equal(badRes.hasReliableAudio, false);
  assert.equal(badRes.accuracyPercent, null);
  assert.equal(badRes.measurementSource, 'guided_evaluation');
});

test('V3.4 — Percepção Rítmica mede precisão temporal em ms e rejeita pulso fora da grade', () => {
  const syncopated = getAllEarChallenges().find((c) => c.id === 'rhy-adv-1')!.rhythmPattern!;
  const msPerBeat = 60000 / syncopated.bpm;
  const base = 1000;
  const accurateTaps = syncopated.beatOffsetsBeats.map((b) => base + b * msPerBeat + 8); // +8ms dentro da tolerância

  const goodTapEval = evaluateRhythmTapExecution(accurateTaps, syncopated);
  assert.equal(goodTapEval.hasValidTaps, true);
  assert.equal(goodTapEval.measurementSource, 'audio_measured');
  assert.equal(goodTapEval.isPassed, true);
  assert.ok(goodTapEval.accuracyPercent >= 90);
  assert.ok((goodTapEval.meanOffsetMs ?? 999) <= 15);

  // Taps completamente fora da subdivisão
  const offTaps = [1000, 1180, 1340, 2900, 4100];
  const badTapEval = evaluateRhythmTapExecution(offTaps, syncopated);
  assert.equal(badTapEval.isPassed, false);
  assert.ok(badTapEval.accuracyPercent < 70);
});

test('V3.4 — Persistência isolada, revisão espaçada, gating estrito e preservação de dados existentes', () => {
  ensureMockStorage();
  storageService.setCurrentUser('student-v34-test');

  const seed = createDefaultProgress();
  seed.completedLessons = ['violao-lesson-1', 'lesson-2'];
  seed.guitarChordPractice = {
    positions: {},
    recentSessions: [],
    totalDrillsCompleted: 4,
    globalCompetencies: {},
    completedLevels: [1],
  };
  seed.guitarTechniquePractice = {
    modules: {},
    exercises: {},
    globalMetrics: {},
    recentSessions: [],
    totalDrillsCompleted: 3,
  };
  storageService.saveProgress(seed);

  // Gating: intermediário bloqueado inicialmente
  assert.equal(canAccessEarLevel(storageService.loadProgress(), 'intervals', 'intermediario'), false);

  // 2 acertos não bastam para desbloquear (exige >= 3 acertos e >= 75%)
  for (let i = 0; i < 2; i++) {
    storageService.recordEarTrainingAttempt({
      moduleId: 'intervals',
      exerciseId: 'ear-intervals-iniciante',
      level: 'iniciante',
      indicatorId: 'intervals',
      spacedKey: 'interval:3M:ascending',
      promptLabel: 'Intervalos: 3ªM',
      selectedAnswer: '3ªM',
      expectedAnswer: '3ªM',
      isCorrect: true,
      score: 100,
      measurementSource: 'ear_quiz_verified',
    });
  }
  assert.equal(canAccessEarLevel(storageService.loadProgress(), 'intervals', 'intermediario'), false);

  // 3º acerto desbloqueia intermediário
  const afterThird = storageService.recordEarTrainingAttempt({
    moduleId: 'intervals',
    exerciseId: 'ear-intervals-iniciante',
    level: 'iniciante',
    indicatorId: 'intervals',
    spacedKey: 'interval:5J:ascending',
    promptLabel: 'Intervalos: 5ªJ',
    selectedAnswer: '5ªJ',
    expectedAnswer: '5ªJ',
    isCorrect: true,
    score: 100,
    measurementSource: 'ear_quiz_verified',
  });
  assert.equal(canAccessEarLevel(afterThird, 'intervals', 'intermediario'), true);
  assert.equal(canAccessEarLevel(afterThird, 'intervals', 'avancado'), false);

  // Registra 1 avaliação guiada e verifica separação real vs guiada no indicador
  const afterGuided = storageService.recordEarTrainingAttempt({
    moduleId: 'intervals',
    exerciseId: 'ear-intervals-intermediario',
    level: 'intermediario',
    indicatorId: 'intervals',
    spacedKey: 'interval:TT:ascending',
    promptLabel: 'Intervalos: Trítono',
    selectedAnswer: 'Prática física (75%)',
    expectedAnswer: 'Trítono',
    isCorrect: true,
    score: 75,
    measurementSource: 'guided_evaluation',
  });
  const ind = afterGuided.earTrainingProgress!.indicators.intervals!;
  assert.equal(ind.realMeasuredSamples, 3);
  assert.equal(ind.guidedSamples, 1);

  // Erro no spacedQueue coloca item como devido para revisão imediata
  const failedItem = computeNextSpacedItemState(undefined, {
    itemKey: 'interval:7M:harmonic',
    moduleId: 'intervals',
    level: 'avancado',
    label: '7ª Maior',
    isCorrect: false,
    todayIso: '2026-12-08',
  });
  assert.equal(failedItem.lastWasCorrect, false);
  assert.equal(failedItem.intervalDays, 1);

  const afterFail = storageService.recordEarTrainingAttempt({
    moduleId: 'intervals',
    exerciseId: 'ear-intervals-intermediario',
    level: 'intermediario',
    indicatorId: 'intervals',
    spacedKey: 'interval:7M:harmonic',
    promptLabel: '7ª Maior',
    selectedAnswer: '6ªM',
    expectedAnswer: '7ªM',
    isCorrect: false,
    score: 0,
    measurementSource: 'ear_quiz_verified',
  });
  const due = getDueEarReviewItems(afterFail, '2026-12-08');
  assert.ok(due.some((d) => d.itemKey === 'interval:7M:harmonic'));

  // Preservação absoluta das aulas, acordes e técnica
  const curriculumIntegrity = verifyCurriculumIntegrity();
  assert.equal(curriculumIntegrity.isValid, true);
  assert.equal(curriculumIntegrity.totalLessons, 300);
  assert.deepEqual(afterFail.completedLessons, ['violao-lesson-1', 'lesson-2']);
  assert.equal(afterFail.guitarChordPractice?.totalDrillsCompleted, 4);
  assert.equal(afterFail.guitarTechniquePractice?.totalDrillsCompleted, 3);

  // Backup validation & Cloud merge preservam earTrainingProgress
  const backupCheck = validateBackupData({ progress: afterFail });
  assert.equal(backupCheck.isValid, true);
  assert.equal(backupCheck.progress?.earTrainingProgress?.totalChallengesCompleted, 4);

  const emptyCloud = createDefaultProgress();
  const merged = mergeProgressStates(afterFail, emptyCloud);
  assert.equal(merged.earTrainingProgress?.modules.intervals?.unlockedLevel, 'intermediario');
  assert.equal(merged.earTrainingProgress?.indicators.intervals?.realMeasuredSamples, 4);
  assert.equal(merged.earTrainingProgress?.indicators.intervals?.guidedSamples, 1);
});
