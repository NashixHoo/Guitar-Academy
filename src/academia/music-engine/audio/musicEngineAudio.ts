import { audioEngine, AudioInstrumentType } from '../../../audio/audioEngine';
import {
  DrumExerciseUnit,
  DrumPiece,
  GeneratedMusicalPhrase,
  MusicInstrumentId,
} from '../types';
import { stepDurationMs } from '../core/rhythm/rhythmTheory';

let activeTimers: number[] = [];
let activeDrumNoiseNodes: Set<{ stop?: () => void; disconnect?: () => void }> = new Set();
let loopStopRequested = false;

function toAudioInstrument(instrument: MusicInstrumentId): AudioInstrumentType {
  switch (instrument) {
    case 'violao':
      return 'violao';
    case 'baixo':
      return 'bass';
    case 'teclado':
      return 'piano';
    case 'bateria':
      return 'drums';
    case 'guitarra':
    default:
      return 'guitar';
  }
}

export function stopMusicEnginePlayback(): void {
  loopStopRequested = true;
  activeTimers.forEach((id) => window.clearTimeout(id));
  activeTimers = [];
  activeDrumNoiseNodes.forEach((node) => {
    try {
      node.stop?.();
      node.disconnect?.();
    } catch {}
  });
  activeDrumNoiseNodes.clear();
  audioEngine.stopAllSounds();
}

export function playSingleNoteForInstrument(
  frequencyHz: number,
  instrument: MusicInstrumentId,
  durationSec = 1.6
): void {
  audioEngine.playNote(frequencyHz, durationSec, 0.75, toAudioInstrument(instrument));
}

export function playChordForInstrument(
  frequenciesHz: number[],
  instrument: MusicInstrumentId,
  arpeggio = false
): void {
  if (frequenciesHz.length === 0) return;
  audioEngine.playChord(frequenciesHz, arpeggio, 28, toAudioInstrument(instrument));
}

export function playNoteSequenceWithTempo(
  frequenciesHz: number[],
  instrument: MusicInstrumentId,
  bpm = 100,
  slowFactor: 1 | 0.65 = 1,
  loop = false,
  onStep?: (idx: number) => void,
  onComplete?: () => void
): void {
  stopMusicEnginePlayback();
  if (frequenciesHz.length === 0) {
    onComplete?.();
    return;
  }

  loopStopRequested = false;
  const effectiveBpm = Math.max(35, Math.round(bpm * slowFactor));
  const stepMs = stepDurationMs(effectiveBpm, 1);
  const audioInst = toAudioInstrument(instrument);

  const scheduleCycle = () => {
    if (loopStopRequested) return;
    frequenciesHz.forEach((freq, idx) => {
      const tid = window.setTimeout(() => {
        if (loopStopRequested) return;
        audioEngine.playNote(freq, Math.min(1.5, (stepMs / 1000) * 0.9), 0.72, audioInst);
        onStep?.(idx);
      }, idx * stepMs);
      activeTimers.push(tid);
    });

    const endTimer = window.setTimeout(() => {
      if (loopStopRequested) return;
      if (loop) {
        scheduleCycle();
      } else {
        onComplete?.();
      }
    }, frequenciesHz.length * stepMs + 80);
    activeTimers.push(endTimer);
  };

  void audioEngine.initAudio().then(() => {
    scheduleCycle();
  });
}

export function playGeneratedSolo(
  phrase: GeneratedMusicalPhrase,
  bpmOverride?: number,
  slowFactor: 1 | 0.65 = 1,
  loop = false,
  onStep?: (idx: number) => void,
  onComplete?: () => void
): void {
  if (phrase.instrument === 'bateria' && phrase.drumCompanion) {
    playDrumExercisePattern(
      phrase.drumCompanion,
      bpmOverride ?? phrase.bpm,
      slowFactor,
      loop,
      onStep,
      onComplete
    );
    return;
  }

  stopMusicEnginePlayback();
  if (phrase.steps.length === 0) {
    onComplete?.();
    return;
  }

  loopStopRequested = false;
  const effectiveBpm = Math.max(35, Math.round((bpmOverride ?? phrase.bpm) * slowFactor));
  const msPerBeat = stepDurationMs(effectiveBpm, 1);
  const audioInst = toAudioInstrument(phrase.instrument);
  const firstBeat = phrase.steps[0].beatIndex ?? 0;

  const scheduleCycle = () => {
    if (loopStopRequested) return;
    let totalBeats = 0;

    phrase.steps.forEach((step, idx) => {
      const relBeat = Math.max(0, (step.beatIndex ?? idx) - firstBeat);
      const durBeats = Math.max(0.25, step.durationBeats || 1);
      const startMs = Math.round(relBeat * msPerBeat);
      const noteSec = Math.min(2.0, Math.max(0.14, (durBeats * msPerBeat) / 1000 * 0.92));
      totalBeats = Math.max(totalBeats, relBeat + durBeats);

      const tid = window.setTimeout(() => {
        if (loopStopRequested) return;
        audioEngine.playNote(step.frequencyHz, noteSec, step.isChordTarget ? 0.78 : 0.68, audioInst);
        onStep?.(idx);
      }, startMs);
      activeTimers.push(tid);
    });

    const endTid = window.setTimeout(() => {
      if (loopStopRequested) return;
      if (loop) {
        scheduleCycle();
      } else {
        onComplete?.();
      }
    }, Math.round(totalBeats * msPerBeat) + 80);
    activeTimers.push(endTid);
  };

  void audioEngine.initAudio().then(() => {
    scheduleCycle();
  });
}

function triggerDrumPieceSound(piece: DrumPiece, velocity = 0.75): void {
  const ctx = audioEngine.getContext();
  if (!ctx) {
    // Fallback to audioEngine drums synthesis if context not ready yet
    const fallbackPitch: Record<DrumPiece, number> = {
      kick: 65,
      snare: 210,
      hihat_closed: 820,
      hihat_open: 740,
      ride: 620,
      crash: 520,
      tom_high: 290,
      tom_mid: 185,
      floor_tom: 120,
    };
    audioEngine.playNote(fallbackPitch[piece], 0.2, velocity, 'drums');
    return;
  }

  const now = ctx.currentTime;
  const pitchMap: Record<DrumPiece, number> = {
    kick: 60,
    snare: 215,
    hihat_closed: 950,
    hihat_open: 780,
    ride: 640,
    crash: 510,
    tom_high: 280,
    tom_mid: 185,
    floor_tom: 115,
  };
  const durMap: Record<DrumPiece, number> = {
    kick: 0.25,
    snare: 0.16,
    hihat_closed: 0.06,
    hihat_open: 0.28,
    ride: 0.3,
    crash: 0.45,
    tom_high: 0.2,
    tom_mid: 0.24,
    floor_tom: 0.3,
  };

  // Use Web Audio noise burst for snare/cymbals + oscillator body via audioEngine
  audioEngine.playNote(pitchMap[piece], durMap[piece], velocity, 'drums', now);

  if (piece === 'snare' || piece === 'hihat_closed' || piece === 'hihat_open' || piece === 'crash') {
    const bufferSize = Math.floor(ctx.sampleRate * durMap[piece]);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = piece === 'snare' ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(piece === 'snare' ? 1800 : 5200, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(velocity * (piece === 'snare' ? 0.35 : 0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durMap[piece]);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    const trackedNode = {
      stop: () => {
        try { noise.stop(); } catch {}
      },
      disconnect: () => {
        try { gain.disconnect(); } catch {}
      },
    };
    activeDrumNoiseNodes.add(trackedNode);
    noise.onended = () => {
      activeDrumNoiseNodes.delete(trackedNode);
      try { gain.disconnect(); } catch {}
    };
    noise.start(now);
    noise.stop(now + durMap[piece] + 0.01);
  }
}

export function playDrumExercisePattern(
  unit: DrumExerciseUnit,
  bpm = 96,
  slowFactor: 1 | 0.65 = 1,
  loop = false,
  onStep?: (stepIdx: number) => void,
  onComplete?: () => void
): void {
  stopMusicEnginePlayback();
  loopStopRequested = false;

  const subPerBeat =
    unit.subdivision === 'semicolcheia'
      ? 4
      : unit.subdivision === 'tercina'
      ? 3
      : unit.subdivision === 'sextina'
      ? 6
      : 2;

  const effectiveBpm = Math.max(35, Math.round(bpm * slowFactor));
  const stepMs = stepDurationMs(effectiveBpm, subPerBeat);

  const runBar = () => {
    if (loopStopRequested) return;
    for (let step = 0; step < unit.stepsPerBar; step++) {
      const hitsAtStep = unit.hits.filter((h) => h.stepIndex === step);
      const tid = window.setTimeout(() => {
        if (loopStopRequested) return;
        onStep?.(step);
        hitsAtStep.forEach((h) => {
          const vel =
            h.dynamic === 'ff'
              ? 0.95
              : h.dynamic === 'f'
              ? 0.8
              : h.dynamic === 'mf'
              ? 0.65
              : h.dynamic === 'mp'
              ? 0.5
              : h.dynamic === 'p'
              ? 0.35
              : 0.2;
          triggerDrumPieceSound(h.piece, vel);
        });
      }, step * stepMs);
      activeTimers.push(tid);
    }

    const endTid = window.setTimeout(() => {
      if (loopStopRequested) return;
      if (loop) {
        runBar();
      } else {
        onComplete?.();
      }
    }, unit.stepsPerBar * stepMs + 40);
    activeTimers.push(endTid);
  };

  void audioEngine.initAudio().then(() => {
    runBar();
  });
}
