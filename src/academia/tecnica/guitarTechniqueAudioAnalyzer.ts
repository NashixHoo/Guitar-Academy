// =============================================================
// GUITAR ACADEMY — PATCH V3.3: ANALISADOR DE ÁUDIO & TÉCNICA DSP
// src/academia/tecnica/guitarTechniqueAudioAnalyzer.ts
//
// Reutiliza diretamente GuitarPitchDetector (YIN + FFT) e TunerSmoother.
// Mede com rigor acústico o que o microfone consegue comprovar
// (afinação, bends +100/+200 cents, estabilidade/vibrato, precisão rítmica
// de ataques vs grade do metrônomo e controle de ruído polifônico) e marca
// explicitamente aspectos biomecânicos como 'guided_evaluation'.
// =============================================================

import {
  GuitarPitchDetector,
  PitchDetectionResult,
  normalizeNoteName,
} from '../../audio/guitarPitchDetector';
import { TunerSmoother, TunerSmoothedOutput } from '../../audio/tunerSmoother';
import {
  EvaluationMeasurementSource,
  GuitarTechniqueMetricId,
  GuitarTechniqueMetricResult,
} from '../../types';

export type TechniqueAudioEvaluationMode =
  | 'pitch_sequence'
  | 'bend_target'
  | 'vibrato_sustain'
  | 'rhythm_onset';

export interface TechniqueFrameSample {
  timestampMs: number;
  pitch: PitchDetectionResult;
  smoothed: TunerSmoothedOutput;
  processingTimeMs: number;
  bendCentsFromOrigin: number | null;
}

export interface TechniqueAudioSessionAnalysis {
  hasReliableAudio: boolean;
  validFramesCount: number;
  totalFramesCount: number;
  detectedNotes: string[];
  noteAccuracyScore: number | null; // null quando não há amostra confiável suficiente
  intonationScore: number | null;
  stabilityScore: number | null;
  rhythmicPrecisionScore: number | null;
  noiseControlScore: number | null;
  peakBendCents: number | null;
  targetBendCents: number | null;
  bendErrorCents: number | null;
  vibratoExcursionCents: number | null;
  vibratoOscillationCycles: number;
  meanTimingOffsetMs: number | null;
  meanProcessingTimeMs: number;
  polyphonicNoiseFrames: number;
  diagnosticSummary: string;
}

export interface TechniqueAudioTargetSpec {
  mode: TechniqueAudioEvaluationMode;
  expectedNotes: string[]; // ex: ['E', 'F', 'F#', 'G']
  originNote?: string;
  originOctave?: number;
  targetBendCents?: number; // 100 = 1/2 tom, 200 = 1 tom
  bendToleranceCents?: number; // padrão ±20 cents
  expectedBeatTimestampsMs?: number[];
  latencyCompensationMs?: number; // compensação explícita de latência Web Audio / mic (padrão 25ms)
}

export interface GuidedSelfEvaluationInput {
  handSynchronizationScore: number; // 0..100
  cleanlinessAndNoiseControlScore: number; // 0..100
  enduranceAndTensionControlScore: number; // 0..100
  fluidityAndArticulationScore: number; // 0..100
  rhythmFeelScore?: number; // usado apenas quando microfone não está ativo
  pitchClarityScore?: number; // usado apenas quando microfone não está ativo
  intonationFeelScore?: number; // usado apenas quando microfone não está ativo
}

export class GuitarTechniqueAudioAnalyzer {
  private detector: GuitarPitchDetector;
  private smoother: TunerSmoother;
  private samples: TechniqueFrameSample[] = [];
  private originFreqHz: number | null = null;

  constructor(options?: {
    lowCutoff?: number;
    highCutoff?: number;
    confidenceThreshold?: number;
    a4Calibration?: number;
  }) {
    this.detector = new GuitarPitchDetector({
      lowCutoff: options?.lowCutoff ?? 70, // Mi grave da guitarra (E2 = 82.41 Hz)
      highCutoff: options?.highCutoff ?? 1500,
      confidenceThreshold: options?.confidenceThreshold ?? 0.58,
      a4Calibration: options?.a4Calibration ?? 440,
    });
    this.smoother = new TunerSmoother({
      confidenceThreshold: options?.confidenceThreshold ?? 0.56,
      inTuneTolerance: 10,
      nearTuneTolerance: 22,
      minStableReadingsForInTune: 2,
      medianWindowSize: 3, // resposta ágil para bends e vibrato
      outlierThresholdCents: 35,
    });
  }

  getPitchDetector(): GuitarPitchDetector {
    return this.detector;
  }

  resetSession(): void {
    this.samples = [];
    this.smoother.reset();
    this.originFreqHz = null;
  }

  setOriginNote(note?: string, octave?: number): number | null {
    if (!note || octave === undefined) {
      this.originFreqHz = null;
      return null;
    }
    try {
      this.originFreqHz = this.detector.noteToFrequency(note, octave);
      return this.originFreqHz;
    } catch {
      this.originFreqHz = null;
      return null;
    }
  }

  /**
   * Processa um frame PCM real usando GuitarPitchDetector + TunerSmoother e mede o tempo DSP em ms.
   */
  processBufferFrame(
    buffer: Float32Array,
    sampleRate: number,
    timestampMs: number,
    targetSpec?: Pick<TechniqueAudioTargetSpec, 'originNote' | 'originOctave'>
  ): TechniqueFrameSample {
    if (targetSpec?.originNote && targetSpec.originOctave !== undefined) {
      this.setOriginNote(targetSpec.originNote, targetSpec.originOctave);
    }

    const t0 = performance.now();
    const rawPitch = this.detector.detectPitchFromBuffer(buffer, sampleRate);
    const pitch: PitchDetectionResult = rawPitch ?? {
      frequency: 0,
      note: null,
      notePt: null,
      octave: null,
      cents: 0,
      confidence: 0,
      intensity: 0,
      isSilence: true,
      isWeakSignal: false,
      isOnset: false,
      detectionType: 'silence',
      isReliable: false,
      diagnosticMessage: 'Silêncio',
      stability: 0,
      stabilityLabel: 'Silêncio',
      expectedFreq: 0,
      diffHz: 0,
      timestamp: timestampMs,
    };
    this.smoother.feedPitch(pitch, timestampMs);
    const smoothed = this.smoother.step(timestampMs);
    const processingTimeMs = Math.max(0, performance.now() - t0);

    let bendCentsFromOrigin: number | null = null;
    if (
      this.originFreqHz &&
      this.originFreqHz > 0 &&
      pitch.frequency > 0 &&
      pitch.detectionType === 'monophonic_note' &&
      pitch.isReliable !== false
    ) {
      bendCentsFromOrigin = 1200 * Math.log2(pitch.frequency / this.originFreqHz);
    }

    const frame: TechniqueFrameSample = {
      timestampMs,
      pitch,
      smoothed,
      processingTimeMs,
      bendCentsFromOrigin,
    };
    this.samples.push(frame);
    return frame;
  }

  /**
   * Registra um resultado de pitch já capturado pelo loop startListening ao vivo.
   */
  ingestLivePitchResult(
    pitch: PitchDetectionResult,
    timestampMs: number,
    targetSpec?: Pick<TechniqueAudioTargetSpec, 'originNote' | 'originOctave'>
  ): TechniqueFrameSample {
    if (targetSpec?.originNote && targetSpec.originOctave !== undefined && !this.originFreqHz) {
      this.setOriginNote(targetSpec.originNote, targetSpec.originOctave);
    }
    const t0 = performance.now();
    this.smoother.feedPitch(pitch, timestampMs);
    const smoothed = this.smoother.step(timestampMs);
    const processingTimeMs = Math.max(0, performance.now() - t0);

    let bendCentsFromOrigin: number | null = null;
    if (
      this.originFreqHz &&
      this.originFreqHz > 0 &&
      pitch.frequency > 0 &&
      pitch.detectionType === 'monophonic_note' &&
      pitch.isReliable !== false
    ) {
      bendCentsFromOrigin = 1200 * Math.log2(pitch.frequency / this.originFreqHz);
    }

    const frame: TechniqueFrameSample = {
      timestampMs,
      pitch,
      smoothed,
      processingTimeMs,
      bendCentsFromOrigin,
    };
    this.samples.push(frame);
    return frame;
  }

  getSamples(): TechniqueFrameSample[] {
    return this.samples;
  }

  /**
   * Analisa os frames capturados contra a especificação pedagógica do exercício.
   * Nunca inventa medições acústicas: se não houver frames válidos suficientes, retorna null nas métricas acústicas.
   */
  evaluateSession(spec: TechniqueAudioTargetSpec): TechniqueAudioSessionAnalysis {
    const totalFrames = this.samples.length;
    const validFrames = this.samples.filter(
      (s) =>
        s.pitch.detectionType === 'monophonic_note' &&
        s.pitch.isReliable !== false &&
        s.pitch.frequency > 0 &&
        s.pitch.note !== null
    );
    const polyphonicNoiseFrames = this.samples.filter(
      (s) =>
        s.pitch.detectionType === 'polyphonic_ambiguous' ||
        s.pitch.detectionType === 'noise_or_unidentified'
    ).length;

    const meanProcessingTimeMs =
      totalFrames > 0
        ? Number(
            (
              this.samples.reduce((sum, s) => sum + s.processingTimeMs, 0) /
              totalFrames
            ).toFixed(3)
          )
        : 0;

    if (validFrames.length < 3) {
      return {
        hasReliableAudio: false,
        validFramesCount: validFrames.length,
        totalFramesCount: totalFrames,
        detectedNotes: Array.from(
          new Set(validFrames.map((v) => `${v.pitch.note}${v.pitch.octave ?? ''}`))
        ),
        noteAccuracyScore: null,
        intonationScore: null,
        stabilityScore: null,
        rhythmicPrecisionScore: null,
        noiseControlScore: null,
        peakBendCents: null,
        targetBendCents: spec.targetBendCents ?? null,
        bendErrorCents: null,
        vibratoExcursionCents: null,
        vibratoOscillationCycles: 0,
        meanTimingOffsetMs: null,
        meanProcessingTimeMs,
        polyphonicNoiseFrames,
        diagnosticSummary:
          totalFrames === 0
            ? 'Nenhuma amostra de microfone capturada.'
            : 'Poucas notas monofônicas válidas captadas pelo microfone para análise acústica conclusiva.',
      };
    }

    const expectedSet = new Set(spec.expectedNotes.map(normalizeNoteName).filter(Boolean));
    const detectedSequence = validFrames.map((s) => normalizeNoteName(s.pitch.note));
    const detectedUnique = Array.from(new Set(detectedSequence));

    // 1. Precisão de notas (% dos frames que pertencem às notas esperadas + cobertura)
    let noteAccuracyScore: number | null = null;
    if (expectedSet.size > 0) {
      const matchingFrames = detectedSequence.filter((n) => expectedSet.has(n)).length;
      const frameMatchRatio = matchingFrames / validFrames.length;
      const coveredExpected = Array.from(expectedSet).filter((exp) =>
        detectedSequence.includes(exp)
      ).length;
      const coverageRatio = coveredExpected / expectedSet.size;
      noteAccuracyScore = Math.round(
        Math.min(100, Math.max(0, frameMatchRatio * 65 + coverageRatio * 35))
      );
    }

    // 2. Afinação / Bend Target
    let intonationScore: number | null = null;
    let peakBendCents: number | null = null;
    let bendErrorCents: number | null = null;

    if (spec.mode === 'bend_target' && spec.targetBendCents && spec.originNote && spec.originOctave !== undefined) {
      this.setOriginNote(spec.originNote, spec.originOctave);
      const bendValues = validFrames
        .map((s) =>
          s.bendCentsFromOrigin !== null
            ? s.bendCentsFromOrigin
            : this.originFreqHz
              ? 1200 * Math.log2(s.pitch.frequency / this.originFreqHz)
              : 0
        )
        .filter((v) => Number.isFinite(v));

      if (bendValues.length > 0) {
        // Pico sustentado: média dos 30% maiores valores (evita ruído isolado)
        const sortedDesc = [...bendValues].sort((a, b) => b - a);
        const topSlice = sortedDesc.slice(0, Math.max(1, Math.ceil(sortedDesc.length * 0.3)));
        const sustainedPeak = topSlice.reduce((a, b) => a + b, 0) / topSlice.length;
        peakBendCents = Math.round(sustainedPeak);
        bendErrorCents = Math.round(sustainedPeak - spec.targetBendCents);
        const absErr = Math.abs(bendErrorCents);
        const tol = spec.bendToleranceCents ?? 20;
        if (absErr <= tol) {
          intonationScore = Math.round(100 - (absErr / tol) * 15);
        } else {
          intonationScore = Math.max(0, Math.round(85 - (absErr - tol) * 1.1));
        }
      }
    } else {
      const absCents = validFrames.map((s) =>
        Math.abs(s.pitch.rawCents ?? s.pitch.cents ?? 0)
      );
      const meanAbsCents = absCents.reduce((a, b) => a + b, 0) / absCents.length;
      intonationScore = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, meanAbsCents - 5) * 2.5)));
    }

    // 3. Estabilidade / Vibrato
    let stabilityScore: number | null = null;
    let vibratoExcursionCents: number | null = null;
    let vibratoOscillationCycles = 0;

    if (spec.mode === 'vibrato_sustain') {
      const targetFreq = this.originFreqHz || validFrames[0].pitch.expectedFreq;
      const centsSeries = validFrames.map((s) =>
        targetFreq > 0 ? 1200 * Math.log2(s.pitch.frequency / targetFreq) : 0
      );
      const minC = Math.min(...centsSeries);
      const maxC = Math.max(...centsSeries);
      vibratoExcursionCents = Math.round(maxC - minC);
      const meanC = centsSeries.reduce((a, b) => a + b, 0) / centsSeries.length;

      // Conta cruzamentos da linha média para detectar modulação cíclica real
      let crossings = 0;
      for (let i = 1; i < centsSeries.length; i++) {
        const prevDiff = centsSeries[i - 1] - meanC;
        const currDiff = centsSeries[i] - meanC;
        if ((prevDiff < -4 && currDiff >= -4) || (prevDiff > 4 && currDiff <= 4)) {
          crossings++;
        }
      }
      vibratoOscillationCycles = Math.floor(crossings / 2);

      // Vibrato musical controlado: excursão entre 18 e 90 cents, centro próximo à nota (|meanC| <= 22c) e >= 2 ciclos
      const excursionOk = vibratoExcursionCents >= 18 && vibratoExcursionCents <= 95;
      const centerOk = Math.abs(meanC) <= 22;
      const cycleScore = Math.min(35, vibratoOscillationCycles * 12);
      const rangeScore = excursionOk
        ? 45
        : vibratoExcursionCents < 18
          ? Math.max(10, vibratoExcursionCents * 2)
          : Math.max(10, 45 - (vibratoExcursionCents - 95) * 0.5);
      const centerScore = centerOk ? 20 : Math.max(0, 20 - (Math.abs(meanC) - 22));
      stabilityScore = Math.max(0, Math.min(100, Math.round(cycleScore + rangeScore + centerScore)));
    } else {
      const avgStability =
        validFrames.reduce((acc, s) => acc + (s.pitch.stability || 60), 0) / validFrames.length;
      stabilityScore = Math.max(0, Math.min(100, Math.round(avgStability)));
    }

    // 4. Precisão rítmica baseada em ataques (isOnset) vs grade do metrônomo
    let rhythmicPrecisionScore: number | null = null;
    let meanTimingOffsetMs: number | null = null;
    const onsetFrames = this.samples.filter(
      (s) =>
        s.pitch.isOnset &&
        !s.pitch.isSilence &&
        s.pitch.detectionType !== 'noise_or_unidentified'
    );

    if (spec.expectedBeatTimestampsMs && spec.expectedBeatTimestampsMs.length > 0 && onsetFrames.length >= 2) {
      const comp = spec.latencyCompensationMs ?? 25;
      const offsets: number[] = [];
      for (const onset of onsetFrames) {
        const compensatedTime = onset.timestampMs - comp;
        let minDist = Infinity;
        for (const beatTs of spec.expectedBeatTimestampsMs) {
          const dist = Math.abs(compensatedTime - beatTs);
          if (dist < minDist) minDist = dist;
        }
        if (Number.isFinite(minDist) && minDist < 400) {
          offsets.push(minDist);
        }
      }
      if (offsets.length >= 2) {
        const meanOffset = offsets.reduce((a, b) => a + b, 0) / offsets.length;
        meanTimingOffsetMs = Math.round(meanOffset);
        // <= 18ms: ~96-100%, 50ms: ~75%, 100ms: ~45%
        rhythmicPrecisionScore = Math.max(
          0,
          Math.min(100, Math.round(100 - Math.max(0, meanOffset - 12) * 0.65))
        );
      }
    }

    // 5. Controle de ruído acústico (ausência de cordas esbarradas / polifonia espúria em frases monofônicas)
    const activeFrames = this.samples.filter((s) => !s.pitch.isSilence).length;
    const noiseControlScore =
      activeFrames > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((1 - polyphonicNoiseFrames / activeFrames) * 100))
          )
        : null;

    return {
      hasReliableAudio: true,
      validFramesCount: validFrames.length,
      totalFramesCount: totalFrames,
      detectedNotes: detectedUnique,
      noteAccuracyScore,
      intonationScore,
      stabilityScore,
      rhythmicPrecisionScore,
      noiseControlScore,
      peakBendCents,
      targetBendCents: spec.targetBendCents ?? null,
      bendErrorCents,
      vibratoExcursionCents,
      vibratoOscillationCycles,
      meanTimingOffsetMs,
      meanProcessingTimeMs,
      polyphonicNoiseFrames,
      diagnosticSummary: `Áudio processado em ${meanProcessingTimeMs} ms/frame (${validFrames.length} leituras válidas; notas: ${detectedUnique.join(', ')}).`,
    };
  }

  /**
   * Constrói o relatório das 7 métricas independentes combinando medição acústica real
   * (apenas onde foi efetivamente medida) e avaliação orientada explícita (onde o microfone
   * não isola o gesto físico ou não estava ativo).
   */
  buildSevenMetricsReport(
    audio: TechniqueAudioSessionAnalysis | null,
    guided: GuidedSelfEvaluationInput
  ): {
    metrics: GuitarTechniqueMetricResult[];
    overallScore: number;
    audioMeasuredCount: number;
  } {
    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

    const useAudioRhythm = Boolean(audio?.hasReliableAudio && audio.rhythmicPrecisionScore !== null);
    const useAudioNotes = Boolean(audio?.hasReliableAudio && audio.noteAccuracyScore !== null);
    const useAudioIntonation = Boolean(audio?.hasReliableAudio && audio.intonationScore !== null);
    const useAudioStability = Boolean(audio?.hasReliableAudio && audio.stabilityScore !== null);

    const makeSource = (isAudio: boolean): EvaluationMeasurementSource =>
      isAudio ? 'audio_measured' : 'guided_evaluation';

    const metrics: GuitarTechniqueMetricResult[] = [
      {
        metricId: 'rhythmic_precision',
        score: clamp(
          useAudioRhythm ? audio!.rhythmicPrecisionScore! : guided.rhythmFeelScore ?? 75
        ),
        measurementSource: makeSource(useAudioRhythm),
        details: useAudioRhythm
          ? `Ataques medidos vs grade do metrônomo (desvio médio: ${audio!.meanTimingOffsetMs} ms).`
          : 'Avaliação orientada de pulsação e subdivisão com metrônomo (sem ataques captados no mic).',
      },
      {
        metricId: 'note_accuracy',
        score: clamp(
          useAudioNotes ? audio!.noteAccuracyScore! : guided.pitchClarityScore ?? 75
        ),
        measurementSource: makeSource(useAudioNotes),
        details: useAudioNotes
          ? `Notas reais detectadas pelo analisador YIN: ${audio!.detectedNotes.join(' · ')}.`
          : 'Avaliação orientada de clareza das notas executadas.',
      },
      {
        metricId: 'synchronization',
        score: clamp(guided.handSynchronizationScore),
        measurementSource: 'guided_evaluation',
        details:
          'Avaliação orientada: sincronismo mecânico entre mão da palheta/tap e mão do braço (não isolável apenas por microfone).',
      },
      {
        metricId: 'intonation',
        score: clamp(
          useAudioIntonation ? audio!.intonationScore! : guided.intonationFeelScore ?? 75
        ),
        measurementSource: makeSource(useAudioIntonation),
        details: useAudioIntonation
          ? audio!.peakBendCents !== null && audio!.targetBendCents !== null
            ? `Bend medido: +${audio!.peakBendCents} cents (alvo +${audio!.targetBendCents}c, erro ${audio!.bendErrorCents! > 0 ? '+' : ''}${audio!.bendErrorCents}c).`
            : 'Desvio médio em cents medido em tempo real sobre as notas sustentadas.'
          : 'Avaliação orientada de afinação e precisão de alvo.',
      },
      {
        metricId: 'stability',
        score: clamp(
          useAudioStability ? audio!.stabilityScore! : guided.cleanlinessAndNoiseControlScore
        ),
        measurementSource: makeSource(useAudioStability),
        details: useAudioStability
          ? audio!.vibratoExcursionCents !== null
            ? `Oscilação de vibrato medida: ${audio!.vibratoExcursionCents} cents (${audio!.vibratoOscillationCycles} ciclos).`
            : 'Estabilidade espectral e sustentação da frequência medida frame a frame.'
          : 'Avaliação orientada de sustentação e estabilidade tonal.',
      },
      {
        metricId: 'fluidity',
        score: clamp(
          audio?.hasReliableAudio && audio.noiseControlScore !== null
            ? Math.round(guided.fluidityAndArticulationScore * 0.65 + audio.noiseControlScore * 0.35)
            : guided.fluidityAndArticulationScore
        ),
        measurementSource: 'guided_evaluation',
        details:
          audio?.hasReliableAudio && audio.noiseControlScore !== null
            ? `Fluidez orientada combinada com controle acústico de cordas limpas (${audio.noiseControlScore}%).`
            : 'Avaliação orientada de fluidez entre ligados, slides e transições.',
      },
      {
        metricId: 'endurance',
        score: clamp(guided.enduranceAndTensionControlScore),
        measurementSource: 'guided_evaluation',
        details:
          'Avaliação orientada de resistência muscular, relaxamento de punho e ausência de tensão.',
      },
    ];

    const overallScore = Math.round(
      metrics.reduce((acc, m) => acc + m.score, 0) / metrics.length
    );
    const audioMeasuredCount = metrics.filter(
      (m) => m.measurementSource === 'audio_measured'
    ).length;

    return { metrics, overallScore, audioMeasuredCount };
  }
}

export const TECHNIQUE_METRIC_LABELS: Record<
  GuitarTechniqueMetricId,
  { label: string; shortLabel: string; description: string }
> = {
  rhythmic_precision: {
    label: 'Precisão Rítmica',
    shortLabel: 'Ritmo',
    description: 'Alinhamento dos ataques com a pulsação e subdivisões do metrônomo.',
  },
  note_accuracy: {
    label: 'Precisão de Notas',
    shortLabel: 'Notas',
    description: 'Acerto exato das notas esperadas sem esbarrar em casas erradas.',
  },
  synchronization: {
    label: 'Sincronização',
    shortLabel: 'Sincronia',
    description: 'Coordenação exata entre mão direita (ataque) e mão esquerda (digitação).',
  },
  intonation: {
    label: 'Afinação',
    shortLabel: 'Afinação',
    description: 'Chegada precisa ao alvo em bends (+100/+200 cents) e notas presas sem apertar demais.',
  },
  stability: {
    label: 'Estabilidade',
    shortLabel: 'Estabilidade',
    description: 'Sustentação uniforme e controle periódico do vibrato sem desafinar o centro.',
  },
  fluidity: {
    label: 'Fluidez',
    shortLabel: 'Fluidez',
    description: 'Conexão contínua sem degraus entre notas, ligados e slides, com cordas vizinhas abafadas.',
  },
  endurance: {
    label: 'Resistência',
    shortLabel: 'Resistência',
    description: 'Consistência física sem fadiga ou tensão excessiva durante sequências longas.',
  },
};
