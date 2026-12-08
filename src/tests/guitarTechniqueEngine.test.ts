// =============================================================
// GUITAR ACADEMY — PATCH V3.3 TEST SUITE
// src/tests/guitarTechniqueEngine.test.ts
// Valida: 6 módulos × 3 níveis, DSP real (bends +100/+200c, vibrato,
// onset/latência, rejeição de silêncio/ruído), separação honesta
// audio_measured vs guided_evaluation, gating adaptativo e persistência.
// =============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessTechniqueLevel,
  computeAdaptiveBpmRecommendation,
  evaluateTechniqueExerciseMastery,
  getTechniqueExerciseById,
  getTechniqueExercisesByModule,
  GUITAR_TECHNIQUE_EXERCISES,
  GUITAR_TECHNIQUE_MODULES,
} from '../academia/tecnica/guitarTechniqueEngine';
import {
  GuitarTechniqueAudioAnalyzer,
  TECHNIQUE_METRIC_LABELS,
} from '../academia/tecnica/guitarTechniqueAudioAnalyzer';
import {
  createDefaultProgress,
  mergeProgressStates,
  storageService,
  validateBackupData,
} from '../services/storageService';
import { GuitarTechniqueMetricId } from '../types';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function generateToneBuffer(
  freqHz: number,
  sampleRate = 44100,
  bufferSize = 4096,
  options?: { amplitude?: number; centsOffset?: number; harmonics?: number[] }
): Float32Array {
  const buf = new Float32Array(bufferSize);
  const amp = options?.amplitude ?? 0.55;
  const cents = options?.centsOffset ?? 0;
  const actualFreq = freqHz * Math.pow(2, cents / 1200);
  const harmonics = options?.harmonics ?? [1.0, 0.35, 0.15];

  for (let i = 0; i < bufferSize; i++) {
    let val = 0;
    for (let h = 0; h < harmonics.length; h++) {
      val += amp * harmonics[h] * Math.sin((2 * Math.PI * actualFreq * (h + 1) * i) / sampleRate);
    }
    buf[i] = val;
  }
  return buf;
}

test('V3.3 — 6 módulos completos × 3 níveis com exercícios e áudios válidos', () => {
  assert.strictEqual(GUITAR_TECHNIQUE_MODULES.length, 6);
  const expectedIds = [
    'picking',
    'legato',
    'bends_vibrato',
    'slides_articulation',
    'speed_endurance',
    'expressiveness',
  ];
  assert.deepStrictEqual(
    GUITAR_TECHNIQUE_MODULES.map((m) => m.id),
    expectedIds
  );

  for (const modId of expectedIds) {
    const exs = getTechniqueExercisesByModule(modId as (typeof GUITAR_TECHNIQUE_MODULES)[number]['id']);
    assert.strictEqual(exs.length, 3, `Módulo ${modId} deve ter 3 níveis`);
    assert.deepStrictEqual(
      exs.map((e) => e.level),
      ['iniciante', 'intermediario', 'avancado']
    );
    for (const ex of exs) {
      assert.ok(ex.tablature.length > 20, `${ex.id} deve conter tablatura`);
      assert.ok(ex.notesSequence.length >= 4, `${ex.id} deve conter sequência de notas`);
      assert.ok(ex.startBpm < ex.targetBpm, `${ex.id} deve ter meta de BPM > início`);
      for (const n of ex.notesSequence) {
        assert.ok(n.frequencyHz >= 75 && n.frequencyHz <= 1400, `${ex.id} freq válida (${n.frequencyHz})`);
      }
    }
  }
  assert.strictEqual(GUITAR_TECHNIQUE_EXERCISES.length, 18);
});

test('V3.3 — Analisador DSP real detecta bend de +100 cents (1/2 tom) e +200 cents (1 tom) com baixa latência', () => {
  // 1. Half-step bend: F#4 (369.99 Hz) -> G4 (391.995 Hz, +100 cents)
  const halfAnalyzer = new GuitarTechniqueAudioAnalyzer();
  const halfEx = getTechniqueExerciseById('tech-bends-init')!;
  const fSharp4 = 369.9944;

  // Primeiros frames na origem, depois subida sustentada até +100 cents
  for (let i = 0; i < 3; i++) {
    const buf = generateToneBuffer(fSharp4, 44100, 4096, { centsOffset: 0 });
    halfAnalyzer.processBufferFrame(buf, 44100, 100 + i * 35, {
      originNote: halfEx.audioSpec.originNote,
      originOctave: halfEx.audioSpec.originOctave,
    });
  }
  for (let i = 0; i < 5; i++) {
    const buf = generateToneBuffer(fSharp4, 44100, 4096, { centsOffset: 100 });
    halfAnalyzer.processBufferFrame(buf, 44100, 220 + i * 35, {
      originNote: halfEx.audioSpec.originNote,
      originOctave: halfEx.audioSpec.originOctave,
    });
  }

  const halfEval = halfAnalyzer.evaluateSession(halfEx.audioSpec);
  assert.strictEqual(halfEval.hasReliableAudio, true);
  assert.ok(halfEval.peakBendCents !== null && Math.abs(halfEval.peakBendCents - 100) <= 10, `Peak bend (+100c) medido: ${halfEval.peakBendCents}`);
  assert.ok((halfEval.intonationScore ?? 0) >= 85, `Score de afinação do bend deve ser >= 85 (obtido ${halfEval.intonationScore})`);
  assert.ok(halfEval.meanProcessingTimeMs < 50, `Latência DSP por frame deve ser < 50ms (obtido ${halfEval.meanProcessingTimeMs}ms)`);

  // 2. Whole-step bend: G4 (391.995 Hz) -> A4 (440 Hz, +200 cents)
  const fullAnalyzer = new GuitarTechniqueAudioAnalyzer();
  const fullEx = getTechniqueExerciseById('tech-bends-inter')!;
  const g4 = 391.9954;

  for (let i = 0; i < 6; i++) {
    const buf = generateToneBuffer(g4, 44100, 4096, { centsOffset: 200 });
    fullAnalyzer.processBufferFrame(buf, 44100, 100 + i * 35, {
      originNote: fullEx.audioSpec.originNote,
      originOctave: fullEx.audioSpec.originOctave,
    });
  }
  const fullEval = fullAnalyzer.evaluateSession(fullEx.audioSpec);
  assert.strictEqual(fullEval.hasReliableAudio, true);
  assert.ok(fullEval.peakBendCents !== null && Math.abs(fullEval.peakBendCents - 200) <= 10, `Peak bend (+200c) medido: ${fullEval.peakBendCents}`);
  assert.ok((fullEval.intonationScore ?? 0) >= 85);
});

test('V3.3 — Analisador DSP detecta vibrato cíclico e precisão rítmica contra grade do metrônomo', () => {
  const analyzer = new GuitarTechniqueAudioAnalyzer();
  const vibEx = getTechniqueExerciseById('tech-bends-adv')!;
  const a4 = 440.0;

  // Simula 16 frames com modulação senoidal de vibrato (±30 cents, ~3 ciclos)
  const modPattern = [0, 22, 32, 18, -8, -28, -22, 4, 28, 30, 10, -18, -30, -10, 16, 28];
  for (let i = 0; i < modPattern.length; i++) {
    const buf = generateToneBuffer(a4, 44100, 4096, { centsOffset: modPattern[i] });
    analyzer.processBufferFrame(buf, 44100, 100 + i * 40, {
      originNote: 'A',
      originOctave: 4,
    });
  }

  const vibEval = analyzer.evaluateSession(vibEx.audioSpec);
  assert.strictEqual(vibEval.hasReliableAudio, true);
  assert.ok(vibEval.vibratoOscillationCycles >= 2, `Ciclos de vibrato esperados >= 2, obtido ${vibEval.vibratoOscillationCycles}`);
  assert.ok(
    vibEval.vibratoExcursionCents !== null && vibEval.vibratoExcursionCents >= 40 && vibEval.vibratoExcursionCents <= 80,
    `Excursão de vibrato esperada 40..80c, obtido ${vibEval.vibratoExcursionCents}`
  );
  assert.ok((vibEval.stabilityScore ?? 0) >= 75);

  // Teste de onset rítmico contra grade de batidas (500ms, 1000ms, 1500ms)
  const rhythmAnalyzer = new GuitarTechniqueAudioAnalyzer();
  const beatTimes = [500, 1000, 1500];
  const silenceBuf = new Float32Array(4096);
  const noteBuf = generateToneBuffer(110.0, 44100, 4096, { amplitude: 0.65 });

  // Dispara ataques alinhados ~30ms após batida (com compensação de 25ms -> ~5ms erro líquido)
  for (const beatTs of beatTimes) {
    rhythmAnalyzer.processBufferFrame(silenceBuf, 44100, beatTs - 120);
    rhythmAnalyzer.processBufferFrame(noteBuf, 44100, beatTs + 30);
  }
  const rhythmEval = rhythmAnalyzer.evaluateSession({
    mode: 'rhythm_onset',
    expectedNotes: ['A'],
    expectedBeatTimestampsMs: beatTimes,
    latencyCompensationMs: 25,
  });
  assert.strictEqual(rhythmEval.hasReliableAudio, true);
  assert.ok(rhythmEval.meanTimingOffsetMs !== null && rhythmEval.meanTimingOffsetMs <= 20, `Offset líquido esperado <= 20ms, obtido ${rhythmEval.meanTimingOffsetMs}ms`);
  assert.ok((rhythmEval.rhythmicPrecisionScore ?? 0) >= 90);
});

test('V3.3 — Honestidade científica: nunca inventa medição acústica sobre silêncio/ruído e separa 7 métricas', () => {
  const analyzer = new GuitarTechniqueAudioAnalyzer();
  const silenceBuf = new Float32Array(4096);
  const noiseBuf = new Float32Array(4096);
  for (let i = 0; i < noiseBuf.length; i++) {
    noiseBuf[i] = (Math.random() * 2 - 1) * 0.35;
  }

  analyzer.processBufferFrame(silenceBuf, 44100, 100);
  analyzer.processBufferFrame(noiseBuf, 44100, 140);
  analyzer.processBufferFrame(noiseBuf, 44100, 180);

  const evalRes = analyzer.evaluateSession({
    mode: 'pitch_sequence',
    expectedNotes: ['E', 'F'],
  });
  assert.strictEqual(evalRes.hasReliableAudio, false);
  assert.strictEqual(evalRes.noteAccuracyScore, null);
  assert.strictEqual(evalRes.intonationScore, null);
  assert.strictEqual(evalRes.stabilityScore, null);

  // Sem áudio confiável, todas as 7 métricas DEVEM ser marcadas como guided_evaluation
  const guidedOnlyReport = analyzer.buildSevenMetricsReport(evalRes, {
    handSynchronizationScore: 82,
    cleanlinessAndNoiseControlScore: 80,
    enduranceAndTensionControlScore: 78,
    fluidityAndArticulationScore: 84,
    rhythmFeelScore: 76,
    pitchClarityScore: 79,
    intonationFeelScore: 81,
  });

  assert.strictEqual(guidedOnlyReport.metrics.length, 7);
  const metricIds = guidedOnlyReport.metrics.map((m) => m.metricId);
  const expectedMetrics: GuitarTechniqueMetricId[] = [
    'rhythmic_precision',
    'note_accuracy',
    'synchronization',
    'intonation',
    'stability',
    'fluidity',
    'endurance',
  ];
  assert.deepStrictEqual(metricIds, expectedMetrics);
  for (const id of expectedMetrics) {
    assert.ok(TECHNIQUE_METRIC_LABELS[id]);
  }
  assert.strictEqual(guidedOnlyReport.audioMeasuredCount, 0);
  assert.ok(guidedOnlyReport.metrics.every((m) => m.measurementSource === 'guided_evaluation'));
});

test('V3.3 — Persistência isolada, gating estrito de nível adaptativo e preservação de acordes/aulas', () => {
  (globalThis as unknown as { localStorage: Storage }).localStorage = createMemoryStorage();
  storageService.setCurrentUser('test-student-v33');

  const initial = createDefaultProgress();
  initial.completedLessons = ['lesson-1', 'lesson-2'];
  initial.guitarChordPractice = {
    positions: {
      'c-major-open': {
        positionId: 'c-major-open',
        chordKey: 'C:major',
        symbol: 'C',
        attempts: 4,
        correct: 4,
        accuracyPercent: 100,
        bestBpm: 90,
        lastPracticedDate: '2026-12-08',
        nextReviewDate: '2026-12-15',
        modesCompleted: ['chord_formation'],
        mastered: true,
      },
    },
    recentSessions: [],
    totalDrillsCompleted: 4,
    globalCompetencies: {},
    completedLevels: [1],
  };
  storageService.saveProgress(initial);

  // Inicialmente apenas 'iniciante' está liberado
  assert.strictEqual(canAccessTechniqueLevel(initial, 'picking', 'iniciante'), true);
  assert.strictEqual(canAccessTechniqueLevel(initial, 'picking', 'intermediario'), false);
  assert.strictEqual(canAccessTechniqueLevel(initial, 'picking', 'avancado'), false);

  const analyzer = new GuitarTechniqueAudioAnalyzer();
  const sampleReport = analyzer.buildSevenMetricsReport(null, {
    handSynchronizationScore: 86,
    cleanlinessAndNoiseControlScore: 85,
    enduranceAndTensionControlScore: 84,
    fluidityAndArticulationScore: 85,
    rhythmFeelScore: 86,
    pitchClarityScore: 88,
    intonationFeelScore: 85,
  });

  // 1ª tentativa aprovada: ainda NÃO deve desbloquear 'intermediario' nem marcar como dominado
  const after1 = storageService.recordGuitarTechniqueAttempt({
    exerciseId: 'tech-picking-init',
    moduleId: 'picking',
    level: 'iniciante',
    bpm: 70,
    durationSeconds: 30,
    overallScore: sampleReport.overallScore,
    isPassed: true,
    metrics: sampleReport.metrics,
    skillId: 'skill-alternate-picking',
  });
  assert.strictEqual(canAccessTechniqueLevel(after1, 'picking', 'intermediario'), false);
  assert.strictEqual(
    evaluateTechniqueExerciseMastery(after1.guitarTechniquePractice?.exercises['tech-picking-init']).mastered,
    false
  );

  // 2ª tentativa aprovada: desbloqueia 'intermediario', mas 'avancado' continua bloqueado
  const after2 = storageService.recordGuitarTechniqueAttempt({
    exerciseId: 'tech-picking-init',
    moduleId: 'picking',
    level: 'iniciante',
    bpm: 80,
    durationSeconds: 30,
    overallScore: sampleReport.overallScore,
    isPassed: true,
    metrics: sampleReport.metrics,
    skillId: 'skill-alternate-picking',
  });
  assert.strictEqual(canAccessTechniqueLevel(after2, 'picking', 'intermediario'), true);
  assert.strictEqual(canAccessTechniqueLevel(after2, 'picking', 'avancado'), false);
  assert.strictEqual(
    evaluateTechniqueExerciseMastery(after2.guitarTechniquePractice?.exercises['tech-picking-init']).mastered,
    true
  );

  // Preserva integralmente aulas e biblioteca de acordes V3.2
  assert.deepStrictEqual(after2.completedLessons, ['lesson-1', 'lesson-2']);
  assert.strictEqual(after2.guitarChordPractice?.totalDrillsCompleted, 4);
  assert.ok(after2.guitarChordPractice?.positions['c-major-open']?.mastered);
  assert.ok((after2.pedagogicalProfile?.skills['skill-alternate-picking']?.attemptsCount || 0) >= 2);

  // Validação de backup e merge preserva guitarTechniquePractice
  const validated = validateBackupData(after2);
  assert.strictEqual(validated.isValid, true);
  assert.strictEqual(validated.progress?.guitarTechniquePractice?.totalDrillsCompleted, 2);

  const merged = mergeProgressStates(createDefaultProgress(), after2);
  assert.strictEqual(merged.guitarTechniquePractice?.modules?.picking?.unlockedLevel, 'intermediario');
  assert.strictEqual(merged.guitarChordPractice?.totalDrillsCompleted, 4);

  // Adaptação de BPM
  const ex = getTechniqueExerciseById('tech-picking-init')!;
  const up = computeAdaptiveBpmRecommendation(70, ex, 90);
  assert.strictEqual(up.action, 'increase');
  assert.strictEqual(up.recommendedBpm, 75);

  const down = computeAdaptiveBpmRecommendation(70, ex, 55);
  assert.strictEqual(down.action, 'decrease');
  assert.strictEqual(down.recommendedBpm, 65);
});
