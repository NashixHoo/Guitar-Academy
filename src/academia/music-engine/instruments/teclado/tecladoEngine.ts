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

function snapPitchClassAbove(pitchClass: number, minMidi: number, maxMidi: number): number {
  const pc = ((pitchClass % 12) + 12) % 12;
  let candidate = Math.floor(minMidi / 12) * 12 + pc;
  while (candidate < minMidi) candidate += 12;
  while (candidate > maxMidi && candidate - 12 >= minMidi) candidate -= 12;
  return candidate;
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

  // 1. All Close Inversions (Fundamental, 1ª, 2ª, 3ª) preserving exact pitch classes
  const maxInv = Math.min(3, Math.max(0, baseChord.notes.length - 1));
  const invNames = ['Posição Fundamental', '1ª Inversão', '2ª Inversão', '3ª Inversão'];
  const rhFingersMap: Record<number, number[]> = {
    2: [1, 5],
    3: [1, 3, 5],
    4: [1, 2, 3, 5],
    5: [1, 2, 3, 4, 5],
  };

  for (let inv = 0; inv <= maxInv; inv++) {
    const invCalc = calculateChord(root, qualityId, { inversionIndex: inv, baseOctave: 4 });
    const bassPitchClass = getSemitoneIndex(invCalc.bassNote);
    const lhBassMidi =
      inv === 0
        ? lhRootMidi
        : snapPitchClassAbove(bassPitchClass, cfg.minMidi, Math.min(cfg.maxMidi - 18, (bassBaseOctave + 1) * 12 + 11));

    const lhNotes = [buildHandEntry(lhBassMidi, 5)];
    if (inv === 0 && baseChord.intervals.length >= 3 && lhBassMidi + 20 <= cfg.maxMidi && cfg.maxMidi - lhBassMidi >= 28) {
      const fifthSemi = (rootSemi + (baseChord.intervals.includes(7) ? 7 : baseChord.intervals[2] || 7)) % 12;
      const lhFifthMidi = snapPitchClassAbove(fifthSemi, lhBassMidi + 4, lhBassMidi + 11);
      if (lhFifthMidi > lhBassMidi && lhFifthMidi + 12 <= cfg.maxMidi) {
        lhNotes.push(buildHandEntry(lhFifthMidi, 1));
      }
    }

    const maxLh = lhNotes[lhNotes.length - 1].midi;
    const minRhFloor = Math.max(maxLh + 3, cfg.minMidi <= 36 ? 60 : maxLh + 3);
    const topSpan = invCalc.intervals[invCalc.intervals.length - 1] - invCalc.intervals[0];
    const firstRhSemi = getSemitoneIndex(invCalc.notes[0]);
    let startRhMidi = snapPitchClassAbove(firstRhSemi, minRhFloor, cfg.maxMidi);

    // If top note exceeds keyboard range, lower RH by 1 octave if it still stays cleanly above LH
    while (startRhMidi + topSpan > cfg.maxMidi && startRhMidi - 12 > maxLh) {
      startRhMidi -= 12;
    }

    const rhMidis: number[] = [];
    invCalc.intervals.forEach((semi, idx) => {
      const m = idx === 0 ? startRhMidi : startRhMidi + (semi - invCalc.intervals[0]);
      if (m <= cfg.maxMidi && m > maxLh) {
        rhMidis.push(m);
      }
    });
    if (rhMidis.length === 0) continue;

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

  // 2. Open Spread Voicing (R+5 in LH, R+3/10 in RH) for rich accompaniment across triads & tetrads
  if (baseChord.intervals.length >= 3) {
    const fifthPc = (rootSemi + (baseChord.intervals.includes(7) ? 7 : baseChord.intervals[2])) % 12;
    const thirdPc = (rootSemi + baseChord.intervals[1]) % 12;
    const seventhOrExtPc = baseChord.intervals[3] !== undefined ? (rootSemi + baseChord.intervals[3]) % 12 : null;

    const lhBass = lhRootMidi;
    const lhFifth = snapPitchClassAbove(fifthPc, lhBass + 5, lhBass + 11);
    const lhNotes =
      lhFifth > lhBass && lhFifth + 14 <= cfg.maxMidi
        ? [buildHandEntry(lhBass, 5), buildHandEntry(lhFifth, 1)]
        : [buildHandEntry(lhBass, 5)];
    const maxLh = lhNotes[lhNotes.length - 1].midi;

    const rhRoot = snapPitchClassAbove(rootSemi, Math.max(maxLh + 3, 60), cfg.maxMidi);
    const rhMidis: number[] = [rhRoot];
    if (seventhOrExtPc !== null) {
      const m7 = snapPitchClassAbove(seventhOrExtPc, rhRoot + 1, cfg.maxMidi);
      if (m7 > rhRoot && m7 <= cfg.maxMidi) rhMidis.push(m7);
    }
    const rhTop = snapPitchClassAbove(thirdPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
    if (rhTop > rhMidis[rhMidis.length - 1] && rhTop <= cfg.maxMidi) {
      rhMidis.push(rhTop);
    }

    if (rhMidis.length >= 2) {
      const fingers = rhFingersMap[Math.min(5, rhMidis.length)] || [1, 3, 5];
      const rhNotes = rhMidis.map((m, i) => buildHandEntry(m, fingers[i] || 5));
      const openVoicing: KeyboardChordVoicingV1 = {
        id: `kb-${rangeId}-${root}-${qualityId}-open`,
        symbol: baseChord.symbol,
        root,
        qualityId,
        voicingStyle: 'open_spread',
        inversionIndex: 0,
        inversionName: 'Abertura Aberta (Open Spread LH R+5 / RH R+10ª)',
        bassNote: root,
        leftHandNotes: lhNotes,
        rightHandNotes: rhNotes,
        allNotes: [...lhNotes, ...rhNotes].map((n) => `${n.note}${n.octave}`),
        frequenciesHz: [...lhNotes, ...rhNotes].map((n) => n.frequencyHz),
        description: 'Voicing aberto com terça na décima superior (ideal para baladas, pop e worship).',
      };
      if (validateKeyboardVoicingRange(openVoicing, cfg.minMidi, cfg.maxMidi).valid) {
        results.push(openVoicing);
      }
    }
  }

  // 3. Shell Voicing (LH = R + 7th, RH = 3rd + 5th + Extension) pitch-accurate for rootSemi
  if (baseChord.intervals.length >= 4) {
    const thirdPc = (rootSemi + baseChord.intervals[1]) % 12;
    const fifthPc = (rootSemi + baseChord.intervals[2]) % 12;
    const seventhPc = (rootSemi + baseChord.intervals[3]) % 12;

    const lhSeventh = snapPitchClassAbove(seventhPc, lhRootMidi + 5, lhRootMidi + 12);
    const lhMidis =
      lhSeventh > lhRootMidi && lhSeventh + 12 <= cfg.maxMidi
        ? [lhRootMidi, lhSeventh]
        : [lhRootMidi];
    const maxLh = lhMidis[lhMidis.length - 1];

    const rhThird = snapPitchClassAbove(thirdPc, maxLh + 3, cfg.maxMidi);
    const rhFifth = snapPitchClassAbove(fifthPc, rhThird + 1, cfg.maxMidi);
    const rhMidis: number[] = [rhThird];
    if (rhFifth > rhThird && rhFifth <= cfg.maxMidi) rhMidis.push(rhFifth);

    if (baseChord.intervals[4] !== undefined) {
      const extPc = (rootSemi + baseChord.intervals[4]) % 12;
      const rhExt = snapPitchClassAbove(extPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
      if (rhExt > rhMidis[rhMidis.length - 1] && rhExt <= cfg.maxMidi) {
        rhMidis.push(rhExt);
      }
    }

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

  // 4. Drop 2 Voicing (5th dropped to lower RH voice: [5, R, 3, 7] above LH bass)
  if (baseChord.intervals.length >= 4) {
    const thirdPc = (rootSemi + baseChord.intervals[1]) % 12;
    const fifthPc = (rootSemi + baseChord.intervals[2]) % 12;
    const seventhPc = (rootSemi + baseChord.intervals[3]) % 12;

    const lhNotes = [buildHandEntry(lhRootMidi, 5)];
    if (cfg.maxMidi - lhRootMidi >= 34) {
      const lhFifth = snapPitchClassAbove(fifthPc, lhRootMidi + 5, lhRootMidi + 11);
      if (lhFifth > lhRootMidi && lhFifth + 18 <= cfg.maxMidi) {
        lhNotes.push(buildHandEntry(lhFifth, 1));
      }
    }
    const maxLh = lhNotes[lhNotes.length - 1].midi;

    const rhFloor = Math.max(maxLh + 4, cfg.minMidi <= 36 ? 55 : maxLh + 4);
    const v5 = snapPitchClassAbove(fifthPc, rhFloor, cfg.maxMidi);
    const vR = snapPitchClassAbove(rootSemi, v5 + 1, cfg.maxMidi);
    const v3 = snapPitchClassAbove(thirdPc, vR + 1, cfg.maxMidi);
    const v7 = snapPitchClassAbove(seventhPc, v3 + 1, cfg.maxMidi);

    const drop2RhMidis = [v5, vR, v3, v7].filter((m, idx, arr) => m <= cfg.maxMidi && (idx === 0 || m > arr[idx - 1]));
    if (drop2RhMidis.length >= 3) {
      const rhNotes = drop2RhMidis.map((m, i) => buildHandEntry(m, [1, 2, 3, 5][i] || 5));
      const drop2Voicing: KeyboardChordVoicingV1 = {
        id: `kb-${rangeId}-${root}-${qualityId}-drop2`,
        symbol: baseChord.symbol,
        root,
        qualityId,
        voicingStyle: 'drop2',
        inversionIndex: 0,
        inversionName: 'Abertura Drop 2 (5ª na base da Mão Direita)',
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
  const rootSemi = getSemitoneIndex(scale.root);
  const startMidi = Math.max(cfg.minMidi, Math.min(cfg.maxMidi - 12, (octave + 1) * 12 + rootSemi));

  const len = scale.intervals.length;
  // Standard pedagogical fingerings adapted by key & scale length (5, 6, 7, 8 notes)
  const startsOnBlack = BLACK_SEMITONES.has(rootSemi);
  const rhFingering =
    len === 5
      ? [1, 2, 3, 1, 3]
      : len === 6
      ? [1, 2, 3, 1, 2, 3]
      : len === 8
      ? [1, 2, 3, 1, 2, 3, 4, 1]
      : startsOnBlack
      ? [2, 3, 4, 1, 2, 3, 1]
      : rootSemi === 5 // F major: 1-2-3-4-1-2-3-4
      ? [1, 2, 3, 4, 1, 2, 3]
      : [1, 2, 3, 1, 2, 3, 4];

  const lhFingering =
    len === 5
      ? [5, 4, 3, 2, 1]
      : len === 6
      ? [4, 3, 2, 1, 3, 2]
      : len === 8
      ? [5, 4, 3, 2, 1, 3, 2, 1]
      : startsOnBlack
      ? [3, 2, 1, 4, 3, 2, 1]
      : [5, 4, 3, 2, 1, 3, 2];

  const preferFlats = scale.root.includes('b') || scale.root === 'F';

  const entries = scale.intervals.map((semi, idx) => {
    const midi = startMidi + semi;
    const resolved = midiToMusicNote(midi, preferFlats);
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
      fingerRh: rhFingering[idx % rhFingering.length],
      fingerLh: lhFingering[idx % lhFingering.length],
      degree: scale.degrees[idx],
    };
  });

  // Add octave tonic
  const topMidi = Math.min(cfg.maxMidi, startMidi + 12);
  const topResolved = midiToMusicNote(topMidi, preferFlats);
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
    fingerRh: startsOnBlack ? 2 : len === 7 && rootSemi === 5 ? 4 : 5,
    fingerLh: startsOnBlack ? 3 : 1,
    degree: '8',
  });

  return entries;
}
