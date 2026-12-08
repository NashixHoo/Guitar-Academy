// =============================================================
// GUITAR ACADEMY — PATCH V3.4: ADAPTADOR DE ÁUDIO & DSP AUDITIVO
// src/academia/ouvido/earTrainingAudioAdapter.ts
//
// Reutiliza integralmente audioEngine, GuitarPitchDetector e TunerSmoother.
// - Reprodução controlada de notas, intervalos, acordes do catálogo oficial,
//   progressões, frases de transcrição e padrões rítmicos.
// - Comparação acústica real de transcrição via microfone (DSP).
// - Medição temporal real (ms) de reprodução rítmica por Tap.
// =============================================================

import { audioEngine, AudioInstrumentType } from '../../audio/audioEngine';
import { GuitarPitchDetector, PitchDetectionResult } from '../../audio/guitarPitchDetector';
import { TunerSmoother } from '../../audio/tunerSmoother';
import { EarEvaluationSource } from '../../types';
import {
  areEarNotesEnharmonic,
  EarChordStep,
  EarNoteStep,
  EarTrainingChallenge,
  normalizeEarNoteName,
} from './earTrainingEngine';

export interface PlaybackTimerHandle {
  cancel: () => void;
}

export function playEarNoteSequence(
  notes: EarNoteStep[],
  instrument: AudioInstrumentType = 'guitar',
  tempoBpm: number = 84,
  onStepIndex?: (idx: number | null) => void
): PlaybackTimerHandle {
  const timers: number[] = [];
  const stepMs = Math.round((60000 / Math.max(40, tempoBpm)) * 0.9);
  const ctx = audioEngine.getContext();

  if (ctx && ctx.state === 'running') {
    const startT = ctx.currentTime + 0.04;
    let accumSec = 0;
    notes.forEach((n, idx) => {
      const durSec = ((n.durationBeats ?? 1) * 60) / Math.max(40, tempoBpm);
      audioEngine.playNote(n.frequencyHz, Math.max(0.45, durSec * 0.95), 0.72, instrument, startT + accumSec);
      const uiTimer = window.setTimeout(() => {
        onStepIndex?.(idx);
      }, Math.round(accumSec * 1000));
      timers.push(uiTimer);
      accumSec += durSec;
    });
    const endTimer = window.setTimeout(() => onStepIndex?.(null), Math.round(accumSec * 1000) + 120);
    timers.push(endTimer);
  } else {
    notes.forEach((n, idx) => {
      const timer = window.setTimeout(() => {
        onStepIndex?.(idx);
        audioEngine.playNote(n.frequencyHz, Math.max(0.6, (stepMs / 1000) * 0.95), 0.72, instrument);
        if (idx === notes.length - 1) {
          const endTimer = window.setTimeout(() => onStepIndex?.(null), stepMs + 100);
          timers.push(endTimer);
        }
      }, idx * stepMs);
      timers.push(timer);
    });
  }

  return {
    cancel: () => {
      timers.forEach((t) => window.clearTimeout(t));
      onStepIndex?.(null);
    },
  };
}

export function playEarChallengeAudio(
  challenge: EarTrainingChallenge,
  options?: {
    instrument?: AudioInstrumentType;
    arpeggioChord?: boolean;
    includeReference?: boolean;
    tempoScale?: number;
    onStepHighlight?: (idx: number | null) => void;
  }
): PlaybackTimerHandle {
  const instrument = options?.instrument ?? 'guitar';
  const tempoScale = options?.tempoScale ?? 1.0;
  const timers: number[] = [];
  let subHandle: PlaybackTimerHandle | null = null;

  const cancelAll = () => {
    timers.forEach((t) => window.clearTimeout(t));
    subHandle?.cancel();
    options?.onStepHighlight?.(null);
  };

  if (challenge.moduleId === 'note_recognition') {
    const target = challenge.notes?.[0];
    if (!target) return { cancel: cancelAll };
    if (options?.includeReference && challenge.referenceNote) {
      audioEngine.playNote(challenge.referenceNote.frequencyHz, 0.95, 0.55, instrument);
      const t1 = window.setTimeout(() => {
        options?.onStepHighlight?.(0);
        audioEngine.playNote(target.frequencyHz, 1.5, 0.78, instrument);
      }, 950);
      const t2 = window.setTimeout(() => options?.onStepHighlight?.(null), 2400);
      timers.push(t1, t2);
    } else {
      options?.onStepHighlight?.(0);
      audioEngine.playNote(target.frequencyHz, 1.6, 0.78, instrument);
      timers.push(window.setTimeout(() => options?.onStepHighlight?.(null), 1600));
    }
    return { cancel: cancelAll };
  }

  if (challenge.moduleId === 'intervals' && challenge.notes && challenge.notes.length >= 2) {
    const [n1, n2] = challenge.notes;
    if (challenge.intervalDirection === 'harmonic') {
      options?.onStepHighlight?.(0);
      audioEngine.playNote(n1.frequencyHz, 1.8, 0.68, instrument);
      audioEngine.playNote(n2.frequencyHz, 1.8, 0.68, instrument);
      timers.push(window.setTimeout(() => options?.onStepHighlight?.(null), 1850));
    } else {
      const gapMs = Math.round(620 / tempoScale);
      options?.onStepHighlight?.(0);
      audioEngine.playNote(n1.frequencyHz, 0.95, 0.72, instrument);
      timers.push(
        window.setTimeout(() => {
          options?.onStepHighlight?.(1);
          audioEngine.playNote(n2.frequencyHz, 1.25, 0.72, instrument);
        }, gapMs),
        window.setTimeout(() => options?.onStepHighlight?.(null), gapMs + 1250)
      );
    }
    return { cancel: cancelAll };
  }

  if (challenge.moduleId === 'chord_recognition' && challenge.chordStep) {
    options?.onStepHighlight?.(0);
    audioEngine.playChord(
      challenge.chordStep.frequenciesHz,
      Boolean(options?.arpeggioChord),
      options?.arpeggioChord ? 180 : 32,
      instrument
    );
    timers.push(window.setTimeout(() => options?.onStepHighlight?.(null), options?.arpeggioChord ? 1900 : 1400));
    return { cancel: cancelAll };
  }

  if (challenge.moduleId === 'progressions' && challenge.progression) {
    const chords = challenge.progression.chords;
    const stepMs = Math.round(1150 / tempoScale);
    chords.forEach((chord: EarChordStep, idx: number) => {
      timers.push(
        window.setTimeout(() => {
          options?.onStepHighlight?.(idx);
          audioEngine.playChord(chord.frequenciesHz, false, 28, instrument);
          if (idx === chords.length - 1) {
            timers.push(window.setTimeout(() => options?.onStepHighlight?.(null), stepMs));
          }
        }, idx * stepMs)
      );
    });
    return { cancel: cancelAll };
  }

  if (challenge.moduleId === 'transcription' && challenge.notes) {
    const bpm = Math.round(84 * tempoScale);
    subHandle = playEarNoteSequence(challenge.notes, instrument, bpm, options?.onStepHighlight);
    return { cancel: cancelAll };
  }

  if (challenge.moduleId === 'rhythm' && challenge.rhythmPattern) {
    const { bpm, beatsPerMeasure, beatOffsetsBeats, measureCount } = challenge.rhythmPattern;
    const effectiveBpm = Math.max(45, Math.round(bpm * tempoScale));
    const msPerBeat = 60000 / effectiveBpm;

    // 1 compasso de contagem + execução do padrão rítmico
    const leadBeats = Math.min(beatsPerMeasure, 4);
    for (let b = 0; b < leadBeats; b++) {
      timers.push(
        window.setTimeout(() => {
          audioEngine.playMetronomeClick(b === 0, true);
        }, Math.round(b * msPerBeat))
      );
    }

    const patternStartOffsetMs = leadBeats * msPerBeat;
    const totalPatternBeats = beatsPerMeasure * measureCount;

    // Pulso guia suave por baixo
    for (let b = 0; b < totalPatternBeats; b++) {
      timers.push(
        window.setTimeout(() => {
          audioEngine.playMetronomeClick(b % beatsPerMeasure === 0, true);
        }, Math.round(patternStartOffsetMs + b * msPerBeat))
      );
    }

    // Ataques percussivos/guitarra do padrão rítmico real
    beatOffsetsBeats.forEach((beatPos, idx) => {
      const delayMs = Math.round(patternStartOffsetMs + beatPos * msPerBeat);
      timers.push(
        window.setTimeout(() => {
          options?.onStepHighlight?.(idx);
          audioEngine.playNote(beatPos % beatsPerMeasure === 0 ? 329.63 : 246.94, 0.22, 0.85, 'drums');
        }, delayMs)
      );
    });

    const endMs = Math.round(patternStartOffsetMs + totalPatternBeats * msPerBeat + 200);
    timers.push(window.setTimeout(() => options?.onStepHighlight?.(null), endMs));
    return { cancel: cancelAll };
  }

  return { cancel: cancelAll };
}

export function playEarComparisonChord(
  frequenciesHz: number[],
  instrument: AudioInstrumentType = 'guitar'
): void {
  audioEngine.playChord(frequenciesHz, false, 30, instrument);
}

// =============================================================
// COMPARAÇÃO ACÚSTICA DE TRANSCRIÇÃO VIA MICROFONE (DSP REAL)
// =============================================================
export interface EarTranscriptionMatchResult {
  hasReliableAudio: boolean;
  detectedSequence: string[];
  expectedSequence: string[];
  matchedNotesCount: number;
  accuracyPercent: number | null;
  measurementSource: EarEvaluationSource;
  meanProcessingTimeMs: number;
  summary: string;
}

export class EarTranscriptionAudioMatcher {
  private detector: GuitarPitchDetector;
  private smoother: TunerSmoother;
  private detectedNotesRaw: string[] = [];
  private processingTimesMs: number[] = [];
  private validFramesCount = 0;

  constructor() {
    this.detector = new GuitarPitchDetector({
      lowCutoff: 70,
      highCutoff: 1500,
      confidenceThreshold: 0.6,
      a4Calibration: 440,
    });
    this.smoother = new TunerSmoother({
      confidenceThreshold: 0.58,
      inTuneTolerance: 14,
      nearTuneTolerance: 28,
      minStableReadingsForInTune: 2,
      medianWindowSize: 3,
      outlierThresholdCents: 38,
    });
  }

  getPitchDetector(): GuitarPitchDetector {
    return this.detector;
  }

  reset(): void {
    this.detectedNotesRaw = [];
    this.processingTimesMs = [];
    this.validFramesCount = 0;
    this.smoother.reset();
  }

  processBufferFrame(buffer: Float32Array, sampleRate: number, timestampMs: number): PitchDetectionResult | null {
    const t0 = performance.now();
    const raw = this.detector.detectPitchFromBuffer(buffer, sampleRate);
    this.processingTimesMs.push(Math.max(0, performance.now() - t0));
    if (!raw) return null;
    this.ingestLivePitchResult(raw, timestampMs);
    return raw;
  }

  ingestLivePitchResult(pitch: PitchDetectionResult, timestampMs: number): void {
    this.smoother.feedPitch(pitch, timestampMs);
    this.smoother.step(timestampMs);

    if (
      pitch.detectionType === 'monophonic_note' &&
      pitch.isReliable !== false &&
      pitch.note &&
      pitch.frequency > 0
    ) {
      this.validFramesCount += 1;
      const norm = normalizeEarNoteName(pitch.note);
      const last = this.detectedNotesRaw[this.detectedNotesRaw.length - 1];
      if (!last || !areEarNotesEnharmonic(last, norm)) {
        this.detectedNotesRaw.push(norm);
      }
    }
  }

  evaluateAgainstSequence(expectedSequence: string[]): EarTranscriptionMatchResult {
    const expectedNorm = expectedSequence.map(normalizeEarNoteName);
    const meanProcessingTimeMs =
      this.processingTimesMs.length > 0
        ? Number(
            (
              this.processingTimesMs.reduce((a, b) => a + b, 0) /
              this.processingTimesMs.length
            ).toFixed(3)
          )
        : 0;

    if (this.validFramesCount < 3 || this.detectedNotesRaw.length === 0) {
      return {
        hasReliableAudio: false,
        detectedSequence: [],
        expectedSequence: expectedNorm,
        matchedNotesCount: 0,
        accuracyPercent: null,
        measurementSource: 'guided_evaluation',
        meanProcessingTimeMs,
        summary: 'Nenhuma frase monofônica suficiente foi captada pelo microfone.',
      };
    }

    // Alinhamento ordenado preservando ordem melódica
    let cursor = 0;
    let matched = 0;
    for (const exp of expectedNorm) {
      for (let i = cursor; i < this.detectedNotesRaw.length; i++) {
        if (areEarNotesEnharmonic(this.detectedNotesRaw[i], exp)) {
          matched += 1;
          cursor = i + 1;
          break;
        }
      }
    }

    const extraPenalty = Math.max(0, this.detectedNotesRaw.length - expectedNorm.length) * 8;
    const rawAcc = expectedNorm.length > 0 ? Math.round((matched / expectedNorm.length) * 100) : 0;
    const accuracyPercent = Math.max(0, Math.min(100, rawAcc - extraPenalty));

    return {
      hasReliableAudio: true,
      detectedSequence: [...this.detectedNotesRaw],
      expectedSequence: expectedNorm,
      matchedNotesCount: matched,
      accuracyPercent,
      measurementSource: 'audio_measured',
      meanProcessingTimeMs,
      summary: `Microfone captou ${this.detectedNotesRaw.join(' → ')} (${matched}/${expectedNorm.length} notas da frase em ordem).`,
    };
  }
}

// =============================================================
// AVALIAÇÃO DE REPRODUÇÃO RÍTMICA POR TIMESTAMPS REAIS (TAP)
// =============================================================
export interface RhythmTapEvaluation {
  hasValidTaps: boolean;
  tapsCount: number;
  expectedCount: number;
  matchedCount: number;
  meanOffsetMs: number | null;
  accuracyPercent: number;
  isPassed: boolean;
  measurementSource: EarEvaluationSource;
  diagnostic: string;
}

export function evaluateRhythmTapExecution(
  tapTimestampsMs: number[],
  pattern: NonNullable<EarTrainingChallenge['rhythmPattern']>,
  toleranceMs = 95
): RhythmTapEvaluation {
  const expectedOffsets = pattern.beatOffsetsBeats;
  if (!tapTimestampsMs || tapTimestampsMs.length < 2 || expectedOffsets.length === 0) {
    return {
      hasValidTaps: false,
      tapsCount: tapTimestampsMs?.length || 0,
      expectedCount: expectedOffsets.length,
      matchedCount: 0,
      meanOffsetMs: null,
      accuracyPercent: 0,
      isPassed: false,
      measurementSource: 'guided_evaluation',
      diagnostic: 'Registre pelo menos 2 toques no botão de Tap Rítmico para medir a subdivisão.',
    };
  }

  const msPerBeat = 60000 / Math.max(40, pattern.bpm);
  const baseTime = tapTimestampsMs[0];
  const baseBeatOffset = expectedOffsets[0];

  const expectedRelativeMs = expectedOffsets.map((b) => (b - baseBeatOffset) * msPerBeat);
  const actualRelativeMs = tapTimestampsMs.map((t) => t - baseTime);

  let matchedCount = 0;
  const absErrors: number[] = [];
  const usedTapIndices = new Set<number>();

  for (const expMs of expectedRelativeMs) {
    let bestIdx = -1;
    let bestErr = Infinity;
    for (let i = 0; i < actualRelativeMs.length; i++) {
      if (usedTapIndices.has(i)) continue;
      const err = Math.abs(actualRelativeMs[i] - expMs);
      if (err < bestErr) {
        bestErr = err;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1 && bestErr <= toleranceMs) {
      usedTapIndices.add(bestIdx);
      matchedCount += 1;
      absErrors.push(bestErr);
    }
  }

  const meanOffsetMs =
    absErrors.length > 0
      ? Number((absErrors.reduce((a, b) => a + b, 0) / absErrors.length).toFixed(1))
      : null;
  const hitRatio = matchedCount / expectedRelativeMs.length;
  const extraTapsPenalty = Math.max(0, actualRelativeMs.length - expectedRelativeMs.length) * 10;
  const timingBonus =
    meanOffsetMs !== null ? Math.max(0, Math.round((1 - meanOffsetMs / toleranceMs) * 20)) : 0;
  const accuracyPercent = Math.max(
    0,
    Math.min(100, Math.round(hitRatio * 80 + timingBonus - extraTapsPenalty))
  );
  const isPassed = accuracyPercent >= 70 && matchedCount >= Math.ceil(expectedRelativeMs.length * 0.65);

  return {
    hasValidTaps: true,
    tapsCount: actualRelativeMs.length,
    expectedCount: expectedRelativeMs.length,
    matchedCount,
    meanOffsetMs,
    accuracyPercent,
    isPassed,
    measurementSource: 'audio_measured',
    diagnostic: `${matchedCount}/${expectedRelativeMs.length} ataques dentro de ±${toleranceMs}ms (desvio médio: ${meanOffsetMs ?? '—'} ms).`,
  };
}
