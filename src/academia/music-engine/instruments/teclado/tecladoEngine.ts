import {
  KeyboardChordVoicingV1,
  KeyboardKeySpec,
  MusicChordQualityId,
} from '../../types';
import { calculateChord } from '../../core/chords/chordTheory';
import { getSemitoneIndex, midiToMusicNote, normalizeNoteName } from '../../core/notes/noteTheory';
import { generateScale } from '../../core/scales/scaleEngine';
import { validateKeyboardVoicingRange } from '../../validation/musicalValidator';

export type KeyboardRangePreset = '37' | '49' | '61' | '76' | '88';

export interface KeyboardRangeConfig {
  id: KeyboardRangePreset;
  namePt: string;
  minMidi: number; // C3=48, C2=36, E1=28, A0=21
  maxMidi: number; // C6=84, C7=96, G7=103, C8=108
}

export const KEYBOARD_RANGE_PRESETS: Record<KeyboardRangePreset, KeyboardRangeConfig> = {
  '37': { id: '37', namePt: 'Controlador 37 Teclas (C3–C6)', minMidi: 48, maxMidi: 84 },
  '49': { id: '49', namePt: 'Teclado 49 Teclas (C2–C6)', minMidi: 36, maxMidi: 84 },
  '61': { id: '61', namePt: 'Teclado 61 Teclas (C2–C7)', minMidi: 36, maxMidi: 96 },
  '76': { id: '76', namePt: 'Stage 76 Teclas (E1–G7)', minMidi: 28, maxMidi: 103 },
  '88': { id: '88', namePt: 'Piano 88 Teclas (A0–C8)', minMidi: 21, maxMidi: 108 },
};

const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);

export function buildKeyboardLayout(rangeId: KeyboardRangePreset = '61'): KeyboardKeySpec[] {
  const cfg = KEYBOARD_RANGE_PRESETS[rangeId] || KEYBOARD_RANGE_PRESETS['61'];
  const keys: KeyboardKeySpec[] = [];
  for (let midi = cfg.minMidi, idx = 0; midi <= cfg.maxMidi; midi++, idx++) {
    const resolved = midiToMusicNote(midi, false);
    keys.push({
      keyIndex: idx,
      note: resolved.name,
      notePt: resolved.namePt,
      octave: resolved.octave ?? 4,
      midi,
      frequencyHz: resolved.frequencyHz ?? 261.63,
      isBlack: BLACK_SEMITONES.has(resolved.semitone),
    });
  }
  return keys;
}

export function generateKeyboardChordVoicings(
  rootInput: string,
  qualityId: MusicChordQualityId = 'major',
  rangeId: KeyboardRangePreset = '61'
): KeyboardChordVoicingV1[] {
  const cfg = KEYBOARD_RANGE_PRESETS[rangeId] || KEYBOARD_RANGE_PRESETS['61'];
  const root = normalizeNoteName(rootInput);
  const rootSemi = getSemitoneIndex(root);
  const baseChord = calculateChord(root, qualityId, { baseOctave: 4 });
  const results: KeyboardChordVoicingV1[] = [];
  const preferFlats = root.includes('b') || root === 'F';

  // Clamp bass octave safely inside keyboard range
  const bassBaseOctave = cfg.minMidi <= 36 ? 2 : 3;
  const bassMidiRaw = (bassBaseOctave + 1) * 12 + rootSemi;
  const lhRootMidi = Math.max(cfg.minMidi, Math.min(cfg.maxMidi - 24, bassMidiRaw));

  const buildHandEntry = (midi: number, finger: number) => {
    const n = midiToMusicNote(midi, preferFlats);
    return {
      note: n.name,
      octave: n.octave ?? 4,
      midi,
      finger,
      frequencyHz: n.frequencyHz ?? 261.63,
    };
  };

  // 1. All Close Inversions (Fundamental, 1ª, 2ª, 3ª) with LH bass root + RH triad/tetrad
  const maxInv = Math.min(3, baseChord.notes.length - 1);
  const invNames = ['Posição Fundamental', '1ª Inversão', '2ª Inversão', '3ª Inversão'];
  const rhFingersMap: Record<number, number[]> = {
    3: [1, 3, 5],
    4: [1, 2, 3, 5],
    5: [1, 2, 3, 4, 5],
  };

  for (let inv = 0; inv <= maxInv; inv++) {
    const invCalc = calculateChord(root, qualityId, { inversionIndex: inv, baseOctave: 4 });
    const startRhMidi = Math.max(lhRootMidi + 12, 60 + ((getSemitoneIndex(invCalc.notes[0]) - 0 + 12) % 12));
    const rhMidis: number[] = [];
    invCalc.intervals.forEach((semi, idx) => {
      const m = idx === 0 ? startRhMidi : startRhMidi + (semi - invCalc.intervals[0]);
      rhMidis.push(Math.min(cfg.maxMidi, m));
    });

    const lhBassMidi =
      inv === 0
        ? lhRootMidi
        : Math.max(cfg.minMidi, (bassBaseOctave + 1) * 12 + getSemitoneIndex(invCalc.bassNote));

    const lhNotes = [buildHandEntry(lhBassMidi, 5)];
    if (lhBassMidi + 12 < rhMidis[0] && inv === 0) {
      lhNotes.push(buildHandEntry(lhBassMidi + 7, 2)); // Root + 5th open LH foundation
    }

    const fingers = rhFingersMap[Math.min(5, rhMidis.length)] || [1, 2, 3, 5];
    const rhNotes = rhMidis.map((m, i) => buildHandEntry(m, fingers[i] || 5));

    const voicing: KeyboardChordVoicingV1 = {
      id: `kb-${rangeId}-${root}-${qualityId}-close-${inv}`,
      symbol: invCalc.symbol,
      root,
      qualityId,
      voicingStyle: 'close',
      inversionIndex: inv,
      inversionName: invNames[inv] || `${inv}ª Inversão`,
      bassNote: invCalc.bassNote,
      leftHandNotes: lhNotes,
      rightHandNotes: rhNotes,
      allNotes: [...lhNotes, ...rhNotes].map((n) => `${n.note}${n.octave}`),
      frequenciesHz: [...lhNotes, ...rhNotes].map((n) => n.frequencyHz),
      description: `${invNames[inv]} com apoio harmônico na mão esquerda e abertura fechada na mão direita.`,
    };
    if (validateKeyboardVoicingRange(voicing, cfg.minMidi, cfg.maxMidi).valid) {
      results.push(voicing);
    }
  }

  // 2. Shell Voicing (LH = R + 7th/3rd, RH = 3rd/7th + tensions)
  if (baseChord.intervals.length >= 4) {
    const lhMidis = [lhRootMidi, Math.min(59, lhRootMidi + baseChord.intervals[3])];
    const rhStart = Math.max(lhMidis[lhMidis.length - 1] + 5, 60);
    const rhMidis = [
      rhStart + (baseChord.intervals[1] % 12),
      rhStart + (baseChord.intervals[2] % 12),
      ...(baseChord.intervals[4] !== undefined ? [rhStart + (baseChord.intervals[4] % 12) + 12] : []),
    ].filter((m) => m <= cfg.maxMidi);

    const lhNotes = lhMidis.map((m, i) => buildHandEntry(m, i === 0 ? 5 : 1));
    const rhNotes = rhMidis.map((m, i) => buildHandEntry(m, [1, 3, 5][i] || 5));
    const shellVoicing: KeyboardChordVoicingV1 = {
      id: `kb-${rangeId}-${root}-${qualityId}-shell`,
      symbol: baseChord.symbol,
      root,
      qualityId,
      voicingStyle: 'shell_lh_rh',
      inversionIndex: 0,
      inversionName: 'Shell Voicing (LH R+7 / RH 3+5+Ext)',
      bassNote: root,
      leftHandNotes: lhNotes,
      rightHandNotes: rhNotes,
      allNotes: [...lhNotes, ...rhNotes].map((n) => `${n.note}${n.octave}`),
      frequenciesHz: [...lhNotes, ...rhNotes].map((n) => n.frequencyHz),
      description: 'Distribuição profissional de piano jazz/MPB evitando choque nos graves.',
    };
    if (validateKeyboardVoicingRange(shellVoicing, cfg.minMidi, cfg.maxMidi).valid) {
      results.push(shellVoicing);
    }
  }

  // 3. Open Spread / Drop 2 Voicing
  if (baseChord.intervals.length >= 4) {
    const lhNotes = [buildHandEntry(lhRootMidi, 5), buildHandEntry(lhRootMidi + 7, 1)];
    const drop2RhMidis = [
      60 + (baseChord.intervals[2] % 12), // 5th dropped into lower RH
      60 + (baseChord.intervals[0] % 12) + 12,
      60 + (baseChord.intervals[1] % 12) + 12,
      60 + (baseChord.intervals[3] % 12) + 12,
    ].filter((m) => m > lhNotes[lhNotes.length - 1].midi && m <= cfg.maxMidi);

    const rhNotes = drop2RhMidis.map((m, i) => buildHandEntry(m, [1, 2, 3, 5][i] || 5));
    const drop2Voicing: KeyboardChordVoicingV1 = {
      id: `kb-${rangeId}-${root}-${qualityId}-drop2`,
      symbol: baseChord.symbol,
      root,
      qualityId,
      voicingStyle: 'drop2',
      inversionIndex: 0,
      inversionName: 'Abertura Drop 2 (Espaçamento Amplo)',
      bassNote: root,
      leftHandNotes: lhNotes,
      rightHandNotes: rhNotes,
      allNotes: [...lhNotes, ...rhNotes].map((n) => `${n.note}${n.octave}`),
      frequenciesHz: [...lhNotes, ...rhNotes].map((n) => n.frequencyHz),
      description: 'Segunda voz aguda deslocada uma oitava abaixo para abertura orquestral no teclado.',
    };
    if (validateKeyboardVoicingRange(drop2Voicing, cfg.minMidi, cfg.maxMidi).valid) {
      results.push(drop2Voicing);
    }
  }

  return results;
}

export function getKeyboardScaleKeys(
  root: string,
  scaleId: string,
  octave = 4,
  rangeId: KeyboardRangePreset = '61'
): { key: KeyboardKeySpec; fingerRh: number; fingerLh: number; degree: string }[] {
  const cfg = KEYBOARD_RANGE_PRESETS[rangeId] || KEYBOARD_RANGE_PRESETS['61'];
  const scale = generateScale(root, scaleId);
  const startMidi = Math.max(cfg.minMidi, Math.min(cfg.maxMidi - 12, (octave + 1) * 12 + getSemitoneIndex(scale.root)));
  const rhStandardFingering = [1, 2, 3, 1, 2, 3, 4, 5];
  const lhStandardFingering = [5, 4, 3, 2, 1, 3, 2, 1];

  const entries = scale.intervals.map((semi, idx) => {
    const midi = startMidi + semi;
    const resolved = midiToMusicNote(midi, scale.root.includes('b') || scale.root === 'F');
    return {
      key: {
        keyIndex: midi - cfg.minMidi,
        note: scale.notes[idx] || resolved.name,
        notePt: scale.notesPt[idx] || resolved.namePt,
        octave: resolved.octave ?? octave,
        midi,
        frequencyHz: resolved.frequencyHz ?? 261.63,
        isBlack: BLACK_SEMITONES.has(resolved.semitone),
      },
      fingerRh: rhStandardFingering[idx % rhStandardFingering.length],
      fingerLh: lhStandardFingering[idx % lhStandardFingering.length],
      degree: scale.degrees[idx],
    };
  });

  // Add octave tonic
  const topMidi = Math.min(cfg.maxMidi, startMidi + 12);
  const topResolved = midiToMusicNote(topMidi, scale.root.includes('b') || scale.root === 'F');
  entries.push({
    key: {
      keyIndex: topMidi - cfg.minMidi,
      note: scale.root,
      notePt: scale.rootPt,
      octave: topResolved.octave ?? octave + 1,
      midi: topMidi,
      frequencyHz: topResolved.frequencyHz ?? 523.25,
      isBlack: BLACK_SEMITONES.has(topResolved.semitone),
    },
    fingerRh: 5,
    fingerLh: 1,
    degree: '8',
  });

  return entries;
}
