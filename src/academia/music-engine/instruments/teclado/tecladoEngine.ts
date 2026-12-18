import {
  KeyboardChordVoicingV1,
  KeyboardKeySpec,
  MusicChordQualityId,
} from '../../types';
import { calculateChord, MUSIC_CHORD_FORMULAS } from '../../core/chords/chordTheory';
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

function isVoicingMusicallyValid(
  voicing: KeyboardChordVoicingV1,
  rootSemi: number,
  qualityId: MusicChordQualityId,
  minMidi: number,
  maxMidi: number
): boolean {
  if (!validateKeyboardVoicingRange(voicing, minMidi, maxMidi).valid) {
    return false;
  }

  const formula = MUSIC_CHORD_FORMULAS[qualityId] || MUSIC_CHORD_FORMULAS.major;
  const allNotes = [...voicing.leftHandNotes, ...voicing.rightHandNotes];
  if (allNotes.length < 2) return false;

  const allowedSemis = new Set(formula.intervals.map((iv) => (rootSemi + iv) % 12));
  const playedSemis = new Set(allNotes.map((n) => ((n.midi % 12) + 12) % 12));

  // Verify every sounded note belongs strictly to the chord formula
  for (const s of playedSemis) {
    if (!allowedSemis.has(s)) return false;
  }

  // Verify all essential chord intervals are present (never silently truncate 13th, 11th, 9th, 7th, 3rd)
  for (const req of formula.essentialSemitones) {
    const isFifth = req === 7;
    if (isFifth && formula.intervals.length >= 4) continue;
    if (!playedSemis.has((rootSemi + req) % 12)) {
      return false;
    }
  }

  return true;
}

export function generateKeyboardChordVoicings(
  rootInput: string,
  qualityId: MusicChordQualityId = 'major',
  rangeId: KeyboardRangePreset = '61',
  bassNoteInput?: string
): KeyboardChordVoicingV1[] {
  const cfg = KEYBOARD_RANGE_PRESETS[rangeId] || KEYBOARD_RANGE_PRESETS['61'];
  const root = normalizeNoteName(rootInput);
  const rootSemi = getSemitoneIndex(root);
  const formula = MUSIC_CHORD_FORMULAS[qualityId] || MUSIC_CHORD_FORMULAS.major;
  const baseChord = calculateChord(root, qualityId, { baseOctave: 4 });
  const results: KeyboardChordVoicingV1[] = [];
  const preferFlats = root.includes('b') || root === 'F';

  // Dynamic register calculation anchored purely on keyboard range (no hardcoded MIDI 60)
  const totalSpan = cfg.maxMidi - cfg.minMidi;
  const lhRegisterFloor = cfg.minMidi + (totalSpan >= 72 ? 12 : 0);
  const lhRegisterCeiling = Math.min(cfg.maxMidi - 18, lhRegisterFloor + 11);
  const lhRootMidi = snapPitchClassAbove(rootSemi, lhRegisterFloor, lhRegisterCeiling);
  const dynamicRhAnchor = Math.min(
    cfg.maxMidi - 16,
    Math.round(cfg.minMidi + totalSpan * 0.36)
  );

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

  const rhFingersMap: Record<number, number[]> = {
    2: [1, 5],
    3: [1, 3, 5],
    4: [1, 2, 3, 5],
    5: [1, 2, 3, 4, 5],
  };

  // 0. Explicit Slash Bass Voicing (when bassNote differs from root, e.g. Cmaj7/G, C/E, F/G)
  if (bassNoteInput && bassNoteInput.trim().length > 0) {
    const normalizedBass = normalizeNoteName(bassNoteInput);
    const bassSemi = getSemitoneIndex(normalizedBass);
    if (bassSemi !== rootSemi) {
      const lhSlashMidi = snapPitchClassAbove(bassSemi, lhRegisterFloor, lhRegisterCeiling);
      const lhNotes = [buildHandEntry(lhSlashMidi, 5)];
      const maxLh = lhSlashMidi;
      const minRhFloor = Math.max(maxLh + 2, dynamicRhAnchor);
      const topSpan = baseChord.intervals[baseChord.intervals.length - 1] - baseChord.intervals[0];
      let startRhMidi = snapPitchClassAbove(rootSemi, minRhFloor, cfg.maxMidi);
      while (startRhMidi + topSpan > cfg.maxMidi && startRhMidi - 12 > maxLh + 1) {
        startRhMidi -= 12;
      }
      const rhMidis: number[] =
        startRhMidi + topSpan <= cfg.maxMidi && startRhMidi > maxLh
          ? baseChord.intervals.map((semi, idx) => (idx === 0 ? startRhMidi : startRhMidi + semi))
          : [];
      if (rhMidis.length > 0) {
        const fingers = rhFingersMap[Math.min(5, rhMidis.length)] || [1, 2, 3, 4, 5];
        const rhNotes = rhMidis.map((m, i) => buildHandEntry(m, fingers[i] || 5));
        const slashVoicing: KeyboardChordVoicingV1 = {
          id: `kb-${rangeId}-${root}-${qualityId}-slash-${normalizedBass}`,
          symbol: `${baseChord.symbol}/${normalizedBass}`,
          root,
          qualityId,
          voicingStyle: 'close',
          inversionIndex: 0,
          inversionName: `Slash (/${normalizedBass})`,
          bassNote: normalizedBass,
          leftHandNotes: lhNotes,
          rightHandNotes: rhNotes,
          allNotes: [...lhNotes, ...rhNotes].map((n) => `${n.note}${n.octave}`),
          frequenciesHz: [...lhNotes, ...rhNotes].map((n) => n.frequencyHz),
          description: `Acorde ${baseChord.symbol} com baixo alternativo em ${normalizedBass} na mão esquerda e estrutura completa na mão direita.`,
        };
        if (isVoicingMusicallyValid(slashVoicing, rootSemi, qualityId, cfg.minMidi, cfg.maxMidi)) {
          results.push(slashVoicing);
        }
      }
    }
  }

  // 1. All Close Inversions (Fundamental, 1ª, 2ª, 3ª) preserving exact pitch classes & extensions
  const maxInv = Math.min(3, Math.max(0, baseChord.notes.length - 1));
  const invNames = ['Posição Fundamental', '1ª Inversão', '2ª Inversão', '3ª Inversão'];

  for (let inv = 0; inv <= maxInv; inv++) {
    const invCalc = calculateChord(root, qualityId, { inversionIndex: inv, baseOctave: 4 });
    const bassPitchClass = getSemitoneIndex(invCalc.bassNote);
    const lhBassMidi =
      inv === 0
        ? lhRootMidi
        : snapPitchClassAbove(bassPitchClass, lhRegisterFloor, lhRegisterCeiling);

    const lhNotes = [buildHandEntry(lhBassMidi, 5)];
    if (
      inv === 0 &&
      baseChord.intervals.length >= 3 &&
      lhBassMidi + 20 <= cfg.maxMidi &&
      totalSpan >= 44
    ) {
      const fifthSemi = (rootSemi + (baseChord.intervals.includes(7) ? 7 : baseChord.intervals[2] || 7)) % 12;
      const lhFifthMidi = snapPitchClassAbove(fifthSemi, lhBassMidi + 4, lhBassMidi + 11);
      if (lhFifthMidi > lhBassMidi && lhFifthMidi + 14 <= cfg.maxMidi) {
        lhNotes.push(buildHandEntry(lhFifthMidi, 1));
      }
    }

    const maxLh = lhNotes[lhNotes.length - 1].midi;
    const minRhFloor = Math.max(maxLh + 2, dynamicRhAnchor);
    const topSpan = invCalc.intervals[invCalc.intervals.length - 1] - invCalc.intervals[0];
    const firstRhSemi = getSemitoneIndex(invCalc.notes[0]);
    let startRhMidi = snapPitchClassAbove(firstRhSemi, minRhFloor, cfg.maxMidi);

    while (startRhMidi + topSpan > cfg.maxMidi && startRhMidi - 12 > maxLh + 1) {
      startRhMidi -= 12;
    }

    let rhMidis: number[] = [];
    if (startRhMidi + topSpan <= cfg.maxMidi && startRhMidi > maxLh) {
      rhMidis = invCalc.intervals.map((semi, idx) =>
        idx === 0 ? startRhMidi : startRhMidi + (semi - invCalc.intervals[0])
      );
    } else if (inv === 0 && baseChord.intervals.length >= 5) {
      // Compact extended-chord close voicing in RH without duplicating LH root or truncating 9th/11th/13th
      const upperOffsets = baseChord.intervals
        .filter((iv) => iv !== 0 && !(iv === 7 && baseChord.intervals.length >= 5))
        .map((iv) => (iv > 12 ? iv - 12 : iv))
        .sort((a, b) => a - b);
      const compactStart = Math.max(maxLh + 2, Math.min(dynamicRhAnchor, maxLh + 5));
      let cursor = compactStart;
      for (const iv of upperOffsets) {
        const pc = (rootSemi + iv) % 12;
        const m = snapPitchClassAbove(pc, cursor, cfg.maxMidi);
        if (m >= cursor && m <= cfg.maxMidi) {
          rhMidis.push(m);
          cursor = m + 1;
        }
      }
    }

    if (rhMidis.length === 0) continue;

    const fingers = rhFingersMap[Math.min(5, rhMidis.length)] || [1, 2, 3, 4, 5];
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
    if (isVoicingMusicallyValid(voicing, rootSemi, qualityId, cfg.minMidi, cfg.maxMidi)) {
      results.push(voicing);
    }
  }

  // 2. Open Spread Voicing (LH R+5, RH R + 7/ext + 10th) preserving all essential tensions
  if (baseChord.intervals.length >= 3) {
    const fifthPc = (rootSemi + (baseChord.intervals.includes(7) ? 7 : baseChord.intervals[2])) % 12;
    const thirdPc = (rootSemi + baseChord.intervals[1]) % 12;
    const seventhOrExtPc = baseChord.intervals[3] !== undefined ? (rootSemi + baseChord.intervals[3]) % 12 : null;

    const lhBass = lhRootMidi;
    const lhFifth = snapPitchClassAbove(fifthPc, lhBass + 5, lhBass + 11);
    const lhNotes =
      lhFifth > lhBass && totalSpan >= 44 && lhFifth + 14 <= cfg.maxMidi
        ? [buildHandEntry(lhBass, 5), buildHandEntry(lhFifth, 1)]
        : [buildHandEntry(lhBass, 5)];
    const maxLh = lhNotes[lhNotes.length - 1].midi;

    let rhRoot = snapPitchClassAbove(rootSemi, Math.max(maxLh + 3, dynamicRhAnchor), cfg.maxMidi);
    if (rhRoot + 16 > cfg.maxMidi && rhRoot - 12 > maxLh) {
      rhRoot -= 12;
    }

    const rhMidis: number[] = [rhRoot];
    if (seventhOrExtPc !== null) {
      const m7 = snapPitchClassAbove(seventhOrExtPc, rhRoot + 1, cfg.maxMidi);
      if (m7 > rhRoot && m7 <= cfg.maxMidi) rhMidis.push(m7);
    }
    const rhThird = snapPitchClassAbove(thirdPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
    if (rhThird > rhMidis[rhMidis.length - 1] && rhThird <= cfg.maxMidi) {
      rhMidis.push(rhThird);
    }
    // Append any upper essential tensions (9th, 11th, 13th) cleanly without truncating
    for (const reqSemi of formula.essentialSemitones) {
      if (reqSemi === 0 || reqSemi === 7) continue;
      const targetPc = (rootSemi + reqSemi) % 12;
      if (rhMidis.some((m) => m % 12 === targetPc)) continue;
      const mExt = snapPitchClassAbove(targetPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
      if (mExt > rhMidis[rhMidis.length - 1] && mExt <= cfg.maxMidi) {
        rhMidis.push(mExt);
      }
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
      if (isVoicingMusicallyValid(openVoicing, rootSemi, qualityId, cfg.minMidi, cfg.maxMidi)) {
        results.push(openVoicing);
      }
    }
  }

  // 3. Shell Voicing (LH = R + 7th, RH = 3rd + extensions / 5th) including 9th/11th/13th cleanly
  if (baseChord.intervals.length >= 4) {
    const thirdPc = (rootSemi + baseChord.intervals[1]) % 12;
    const fifthPc = (rootSemi + baseChord.intervals[2]) % 12;
    const seventhPc = (rootSemi + baseChord.intervals[3]) % 12;

    const lhSeventh = snapPitchClassAbove(seventhPc, lhRootMidi + 5, lhRootMidi + 12);
    const useTwoNoteLh = lhSeventh > lhRootMidi && lhSeventh + 14 <= cfg.maxMidi && totalSpan >= 44;
    const lhMidis = useTwoNoteLh ? [lhRootMidi, lhSeventh] : [lhRootMidi];
    const maxLh = lhMidis[lhMidis.length - 1];

    const rhFloor = Math.max(maxLh + 2, totalSpan >= 48 ? dynamicRhAnchor : maxLh + 2);
    const rhThird = snapPitchClassAbove(thirdPc, rhFloor, cfg.maxMidi);
    const rhMidis: number[] = [rhThird];

    if (!useTwoNoteLh) {
      const rhSeventh = snapPitchClassAbove(seventhPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
      if (rhSeventh > rhMidis[rhMidis.length - 1] && rhSeventh <= cfg.maxMidi) {
        rhMidis.push(rhSeventh);
      }
    }

    // Add 5th only when chord has <= 4 tones or room permits without crowding tensions
    if (baseChord.intervals.length === 4) {
      const rhFifth = snapPitchClassAbove(fifthPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
      if (rhFifth > rhMidis[rhMidis.length - 1] && rhFifth <= cfg.maxMidi) {
        rhMidis.push(rhFifth);
      }
    } else {
      // Include all extension semitones (9, 11, 13, b9, #9, #11, b13) in ascending order
      const extSemis = baseChord.intervals.slice(4).map((iv) => (rootSemi + iv) % 12);
      for (const extPc of extSemis) {
        if (rhMidis.some((m) => m % 12 === extPc)) continue;
        const rhExt = snapPitchClassAbove(extPc, rhMidis[rhMidis.length - 1] + 1, cfg.maxMidi);
        if (rhExt > rhMidis[rhMidis.length - 1] && rhExt <= cfg.maxMidi) {
          rhMidis.push(rhExt);
        }
      }
    }

    const lhNotes = lhMidis.map((m, i) => buildHandEntry(m, i === 0 ? 5 : 1));
    const rhFingers = rhFingersMap[Math.min(5, rhMidis.length)] || [1, 2, 3, 5];
    const rhNotes = rhMidis.map((m, i) => buildHandEntry(m, rhFingers[i] || 5));
    const shellVoicing: KeyboardChordVoicingV1 = {
      id: `kb-${rangeId}-${root}-${qualityId}-shell`,
      symbol: baseChord.symbol,
      root,
      qualityId,
      voicingStyle: 'shell_lh_rh',
      inversionIndex: 0,
      inversionName: 'Shell Voicing (LH R+7 / RH 3+Extensões)',
      bassNote: root,
      leftHandNotes: lhNotes,
      rightHandNotes: rhNotes,
      allNotes: [...lhNotes, ...rhNotes].map((n) => `${n.note}${n.octave}`),
      frequenciesHz: [...lhNotes, ...rhNotes].map((n) => n.frequencyHz),
      description: 'Distribuição profissional de piano jazz/MPB preservando 3ª, 7ª e extensões essenciais sem choque nos graves.',
    };
    if (isVoicingMusicallyValid(shellVoicing, rootSemi, qualityId, cfg.minMidi, cfg.maxMidi)) {
      results.push(shellVoicing);
    }
  }

  // 4. Drop 2 Voicing (5th dropped to lower RH voice: [5, R/3, 7, Ext] above LH bass)
  if (baseChord.intervals.length >= 4) {
    const thirdPc = (rootSemi + baseChord.intervals[1]) % 12;
    const fifthPc = (rootSemi + baseChord.intervals[2]) % 12;
    const seventhPc = (rootSemi + baseChord.intervals[3]) % 12;

    const lhNotes = [buildHandEntry(lhRootMidi, 5)];
    if (totalSpan >= 48) {
      const lhFifth = snapPitchClassAbove(fifthPc, lhRootMidi + 5, lhRootMidi + 11);
      if (lhFifth > lhRootMidi && lhFifth + 18 <= cfg.maxMidi) {
        lhNotes.push(buildHandEntry(lhFifth, 1));
      }
    }
    const maxLh = lhNotes[lhNotes.length - 1].midi;

    const rhFloor = Math.max(maxLh + 3, Math.min(dynamicRhAnchor, maxLh + 6));
    const v5 = snapPitchClassAbove(fifthPc, rhFloor, cfg.maxMidi);
    const vSecond = snapPitchClassAbove(
      baseChord.intervals.length >= 5 ? thirdPc : rootSemi,
      v5 + 1,
      cfg.maxMidi
    );
    const drop2RhMidis = [v5, vSecond];
    if (baseChord.intervals.length < 5) {
      const v3 = snapPitchClassAbove(thirdPc, drop2RhMidis[drop2RhMidis.length - 1] + 1, cfg.maxMidi);
      drop2RhMidis.push(v3);
    }
    const v7 = snapPitchClassAbove(seventhPc, drop2RhMidis[drop2RhMidis.length - 1] + 1, cfg.maxMidi);
    drop2RhMidis.push(v7);

    // Ensure all essential upper extensions fit inside Drop 2 when present
    for (const reqSemi of formula.essentialSemitones) {
      if (reqSemi === 0 || reqSemi === 7) continue;
      const targetPc = (rootSemi + reqSemi) % 12;
      if (drop2RhMidis.some((m) => m % 12 === targetPc)) continue;
      const mExt = snapPitchClassAbove(targetPc, drop2RhMidis[drop2RhMidis.length - 1] + 1, cfg.maxMidi);
      if (mExt > drop2RhMidis[drop2RhMidis.length - 1] && mExt <= cfg.maxMidi) {
        drop2RhMidis.push(mExt);
      }
    }

    const cleanDrop2 = drop2RhMidis.filter((m, idx, arr) => m <= cfg.maxMidi && (idx === 0 || m > arr[idx - 1]));
    if (cleanDrop2.length >= 3) {
      const rhFingers = rhFingersMap[Math.min(5, cleanDrop2.length)] || [1, 2, 3, 5];
      const rhNotes = cleanDrop2.map((m, i) => buildHandEntry(m, rhFingers[i] || 5));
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
      if (isVoicingMusicallyValid(drop2Voicing, rootSemi, qualityId, cfg.minMidi, cfg.maxMidi)) {
        results.push(drop2Voicing);
      }
    }
  }

  return results;
}

function solveErgonomicScaleFingering(
  keys: { isBlack: boolean; midi: number }[],
  hand: 'RH' | 'LH'
): number[] {
  const n = keys.length;
  if (n === 0) return [];
  const hasWhiteKey = keys.some((k) => !k.isBlack);
  const fingers = [1, 2, 3, 4, 5];

  const isFingerAllowedOnKey = (idx: number, finger: number): boolean => {
    // Core pedagogical rule: thumb (1) NEVER lands on a black key when white keys exist in the scale
    if (hasWhiteKey && finger === 1 && keys[idx].isBlack) {
      return false;
    }
    if (hand === 'RH') {
      // Finger 5 in RH ascending is reserved for the top turnaround/final note (never cross thumb under 5 mid-scale)
      if (finger === 5 && idx < n - 1 && n > 5) {
        return false;
      }
    } else {
      // Finger 5 in LH ascending is reserved for the starting root note
      if (finger === 5 && idx > 0) {
        return false;
      }
    }
    return true;
  };

  const initialCost = (finger: number): number => {
    if (!isFingerAllowedOnKey(0, finger)) return Infinity;
    const isBlack0 = keys[0].isBlack;
    if (hand === 'RH') {
      if (!isBlack0) return finger === 1 ? 0 : finger * 2;
      return finger === 2 ? 0 : finger === 3 ? 0.5 : finger === 4 ? 1.5 : 8;
    }
    if (!isBlack0) return finger === 5 ? 0 : (6 - finger) * 1.5;
    return finger === 3 ? 0 : finger === 2 ? 0.4 : finger === 4 ? 0.8 : 8;
  };

  const transitionCost = (prevIdx: number, prevF: number, currF: number): number => {
    const currIdx = prevIdx + 1;
    if (!isFingerAllowedOnKey(currIdx, currF)) return Infinity;
    const prevBlack = keys[prevIdx].isBlack;
    const currBlack = keys[currIdx].isBlack;

    if (hand === 'RH') {
      // Direct ascending progression without crossing
      if (currF > prevF) {
        const diff = currF - prevF;
        let cost = diff === 1 ? 0 : diff === 2 ? 2.2 : 5;
        if (currF === 5 && currIdx === n - 1 && prevF === 4) cost -= 0.2;
        if (currBlack && (currF === 2 || currF === 3 || currF === 4)) cost -= 0.1;
        return cost;
      }
      // Thumb-under pass onto white key (2/3/4 -> 1)
      if (currF === 1 && prevF >= 2 && prevF <= 4) {
        if (currBlack && hasWhiteKey) return Infinity;
        let cost = prevF === 3 ? 1.0 : prevF === 4 ? 1.2 : 4.0;
        if (prevBlack && !currBlack) cost -= 0.8; // Natural black -> thumb-on-white pivot
        return cost;
      }
      return Infinity;
    }

    // Left Hand ascending: fingers decrease 5 -> 4 -> 3 -> 2 -> 1
    if (currF < prevF) {
      const diff = prevF - currF;
      let cost = diff === 1 ? 0 : diff === 2 ? 2.2 : 5;
      if (currBlack && (currF === 2 || currF === 3 || currF === 4)) cost -= 0.1;
      return cost;
    }
    // Cross-over over thumb (1 -> 2/3/4)
    if (prevF === 1 && currF >= 2 && currF <= 4) {
      let cost = currF === 3 ? 1.0 : currF === 4 ? 1.2 : 4.0;
      if (!prevBlack && currBlack) cost -= 0.8; // Natural thumb-on-white -> 3/4-on-black crossover
      return cost;
    }
    return Infinity;
  };

  const dp: number[][] = Array.from({ length: n }, () => Array(6).fill(Infinity));
  const parent: number[][] = Array.from({ length: n }, () => Array(6).fill(-1));

  for (const f of fingers) {
    dp[0][f] = initialCost(f);
  }

  for (let i = 1; i < n; i++) {
    for (const currF of fingers) {
      for (const prevF of fingers) {
        if (!Number.isFinite(dp[i - 1][prevF])) continue;
        const step = transitionCost(i - 1, prevF, currF);
        if (!Number.isFinite(step)) continue;
        const total = dp[i - 1][prevF] + step;
        if (total < dp[i][currF]) {
          dp[i][currF] = total;
          parent[i][currF] = prevF;
        }
      }
    }
  }

  let bestLast = -1;
  let bestScore = Infinity;
  for (const f of fingers) {
    if (dp[n - 1][f] < bestScore) {
      bestScore = dp[n - 1][f];
      bestLast = f;
    }
  }

  // Fallback safe non-thumb-on-black sequence if an exotic synthetic cluster hits Infinity
  if (bestLast === -1) {
    return keys.map((k, idx) => {
      if (hasWhiteKey && k.isBlack) return (idx % 3) + 2;
      return hand === 'RH' ? (idx % 4) + 1 : 5 - (idx % 4);
    });
  }

  const result = Array<number>(n);
  let cursor = bestLast;
  for (let i = n - 1; i >= 0; i--) {
    result[i] = cursor;
    cursor = parent[i][cursor];
  }
  return result;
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
  const preferFlats = scale.root.includes('b') || scale.root === 'F';

  const keySpecs: { spec: KeyboardKeySpec; degree: string }[] = scale.intervals.map((semi, idx) => {
    const midi = startMidi + semi;
    const resolved = midiToMusicNote(midi, preferFlats);
    return {
      spec: {
        keyIndex: midi - cfg.minMidi,
        note: scale.notes[idx] || resolved.name,
        notePt: scale.notesPt[idx] || resolved.namePt,
        octave: resolved.octave ?? octave,
        midi,
        frequencyHz: resolved.frequencyHz ?? 261.63,
        isBlack: BLACK_SEMITONES.has(resolved.semitone),
      },
      degree: scale.degrees[idx],
    };
  });

  // Add octave tonic if within range
  const topMidi = startMidi + 12;
  if (topMidi <= cfg.maxMidi) {
    const topResolved = midiToMusicNote(topMidi, preferFlats);
    keySpecs.push({
      spec: {
        keyIndex: topMidi - cfg.minMidi,
        note: scale.root,
        notePt: scale.rootPt,
        octave: topResolved.octave ?? octave + 1,
        midi: topMidi,
        frequencyHz: topResolved.frequencyHz ?? 523.25,
        isBlack: BLACK_SEMITONES.has(topResolved.semitone),
      },
      degree: '8',
    });
  }

  const rhFingers = solveErgonomicScaleFingering(keySpecs.map((k) => k.spec), 'RH');
  const lhFingers = solveErgonomicScaleFingering(keySpecs.map((k) => k.spec), 'LH');

  return keySpecs.map((item, idx) => ({
    key: item.spec,
    fingerRh: rhFingers[idx],
    fingerLh: lhFingers[idx],
    degree: item.degree,
  }));
}
