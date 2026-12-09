import {
  FretboardPositionNote,
  MusicChordQualityId,
  ValidatedFretboardChord,
} from '../../types';
import { calculateChord, MUSIC_CHORD_FORMULAS } from '../../core/chords/chordTheory';
import { getSemitoneIndex, midiToMusicNote, noteToMidi, normalizeNoteName } from '../../core/notes/noteTheory';
import { generateScale } from '../../core/scales/scaleEngine';
import { validateFretboardChordPhysicalAndHarmonic } from '../../validation/musicalValidator';

export type ViolaoTuningId = 'standard' | 'drop-d' | 'dadgad' | 'half-step-down';

export interface ViolaoTuningDef {
  id: ViolaoTuningId;
  namePt: string;
  strings: [string, string, string, string, string, string]; // 6th to 1st
}

export const VIOLAO_TUNINGS: Record<ViolaoTuningId, ViolaoTuningDef> = {
  standard: { id: 'standard', namePt: 'Padrão (E-A-D-G-B-E)', strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  'drop-d': { id: 'drop-d', namePt: 'Drop D (D-A-D-G-B-E)', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  dadgad: { id: 'dadgad', namePt: 'DADGAD (Modal / Fingerstyle)', strings: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
  'half-step-down': { id: 'half-step-down', namePt: 'Meio Tom Abaixo (Eb-Ab-Db-Gb-Bb-Eb)', strings: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
};

export interface ViolaoFingerpickingPattern {
  id: string;
  namePt: string;
  timeSignature: string;
  pimaSequence: string[]; // ['p', 'i', 'm', 'a', ...]
  stringOffsetsFromBass: ('bass' | 3 | 2 | 1)[];
  styleHint: string;
}

export const VIOLAO_FINGERPICKING_PATTERNS: ViolaoFingerpickingPattern[] = [
  {
    id: 'pima-arpeggio-4',
    namePt: 'Dedilhado Clássico P-I-M-A-M-I',
    timeSignature: '4/4',
    pimaSequence: ['p', 'i', 'm', 'a', 'm', 'i', 'm', 'a'],
    stringOffsetsFromBass: ['bass', 3, 2, 1, 2, 3, 2, 1],
    styleHint: 'MPB, Baladas e Violão Clássico',
  },
  {
    id: 'bossa-pima-sync',
    namePt: 'Levada Bossa Nova (Polegar + Bloco IMA)',
    timeSignature: '2/4',
    pimaSequence: ['p+ima', 'ima', 'p', 'ima', 'p+ima', 'ima'],
    stringOffsetsFromBass: ['bass', 2, 'bass', 1, 'bass', 2],
    styleHint: 'Bossa Nova / Samba Canção',
  },
  {
    id: 'travis-picking',
    namePt: 'Travis Picking Alternado',
    timeSignature: '4/4',
    pimaSequence: ['p', 'm', 'p', 'i', 'p', 'a', 'p', 'i'],
    stringOffsetsFromBass: ['bass', 2, 'bass', 3, 'bass', 1, 'bass', 3],
    styleHint: 'Folk, Country e Fingerstyle',
  },
];

interface MovableTemplate {
  cagedForm: 'C' | 'A' | 'G' | 'E' | 'D' | null;
  voicingTag: ValidatedFretboardChord['voicingTag'];
  qualityId: MusicChordQualityId;
  rootStringIndex: number; // 0 = 6th, 1 = 5th, 2 = 4th
  offsets: number[];       // -1 muted, >= 0 relative to anchorFret
  fingers: number[];
  barreStrings?: [number, number];
  inversion?: string;
  tips: string;
}

const MOVABLE_TEMPLATES_STANDARD: MovableTemplate[] = [
  // E-shape family (root on 6th string)
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: 'major', rootStringIndex: 0, offsets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1], barreStrings: [6, 1], tips: 'Pestana completa na forma de E; mantenha o polegar atrás do dedo médio.' },
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: 'minor', rootStringIndex: 0, offsets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1], barreStrings: [6, 1], tips: 'Pestana menor na forma de Em.' },
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: '7', rootStringIndex: 0, offsets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1], barreStrings: [6, 1], tips: 'Dominante com 7ª menor na 4ª corda.' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'maj7', rootStringIndex: 0, offsets: [0, -1, 1, 1, 0, -1], fingers: [1, 0, 3, 4, 2, 0], tips: 'Voicing sofisticado de violão MPB/Bossa sem pestana cheia.' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'm7', rootStringIndex: 0, offsets: [0, -1, 0, 0, 0, -1], fingers: [1, 0, 2, 3, 4, 0], tips: 'Menor com 7ª ideal para dedilhado e levada com abafamento natural.' },
  // A-shape family (root on 5th string)
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'major', rootStringIndex: 1, offsets: [-1, 0, 2, 2, 2, 0], fingers: [0, 1, 2, 3, 4, 1], barreStrings: [5, 1], tips: 'Forma de A móvel; abafe a 6ª corda suavemente com a ponta do indicador.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'minor', rootStringIndex: 1, offsets: [-1, 0, 2, 2, 1, 0], fingers: [0, 1, 3, 4, 2, 1], barreStrings: [5, 1], tips: 'Pestana menor clássica na 5ª corda.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'm7', rootStringIndex: 1, offsets: [-1, 0, 2, 0, 1, 0], fingers: [0, 1, 3, 1, 2, 1], barreStrings: [5, 1], tips: 'Forma de Am7 muito usada em progressões ii-V-I no violão.' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'maj7', rootStringIndex: 1, offsets: [-1, 0, 2, 1, 2, 0], fingers: [0, 1, 3, 2, 4, 1], barreStrings: [5, 1], tips: 'Maj7 aberto e ressonante na forma A.' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: '9', rootStringIndex: 1, offsets: [-1, 2, 1, 2, 2, -1], fingers: [0, 2, 1, 3, 4, 0], tips: 'Modelo clássico de 9ª (tônica na 5ª corda no formato C9).' },
  // D-shape & Drop 2 top-4 string voicings (root on 4th string)
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'maj7', rootStringIndex: 2, offsets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 1, 2, 3, 4], tips: 'Drop 2 agudo nas 4 primeiras cordas — clareza absoluta em arranjos.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'm7', rootStringIndex: 2, offsets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 1, 3, 2, 2], tips: 'Drop 2 menor nas cordas agudas.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: '7', rootStringIndex: 2, offsets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 1, 3, 2, 4], tips: 'Drop 2 dominante para condução de vozes.' },
  // Triads & Inversions (strings 1-2-3 / 2-3-4)
  { cagedForm: 'C', voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 1, offsets: [-1, 2, 0, 0, 1, 0], fingers: [0, 3, 0, 0, 1, 0], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Inversão melódica para condução escalar do baixo.' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'major', rootStringIndex: 2, offsets: [-1, -1, 2, 1, 0, -1], fingers: [0, 0, 3, 2, 1, 0], inversion: '1ª Inversão', tips: 'Tríade fechada nas cordas centrais.' },
];

const OPEN_CHORDS_STANDARD: {
  root: string;
  qualityId: MusicChordQualityId;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  cagedForm: 'C' | 'A' | 'G' | 'E' | 'D';
  tips: string;
}[] = [
  { root: 'C', qualityId: 'major', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], cagedForm: 'C', tips: 'Arqueie os dedos para deixar a 3ª e 1ª cordas livres.' },
  { root: 'C', qualityId: 'maj7', frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], cagedForm: 'C', tips: 'Basta levantar o dedo 1 da 2ª corda para soar a 7ª maior.' },
  { root: 'C', qualityId: 'add9', frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], cagedForm: 'C', tips: 'Muito usado em pop acústico e worship.' },
  { root: 'A', qualityId: 'major', frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], cagedForm: 'A', tips: 'Mantenha os três dedos alinhados atrás do traste da casa 2.' },
  { root: 'A', qualityId: 'minor', frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], cagedForm: 'A', tips: 'Base para pestanas menores no braço todo.' },
  { root: 'A', qualityId: 'sus2', frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], cagedForm: 'A', tips: 'Sonoridade aberta com a 2ª corda solta.' },
  { root: 'G', qualityId: 'major', frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], cagedForm: 'G', tips: 'Voicing cheio e equilibrado para violão de aço ou nylon.' },
  { root: 'G', qualityId: '6', frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0], cagedForm: 'G', tips: 'Acorde aberto leve com 6ª na 1ª corda.' },
  { root: 'E', qualityId: 'major', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], cagedForm: 'E', tips: 'Todos os 6 bordões e primas soam em ressonância cheia.' },
  { root: 'E', qualityId: 'minor', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], cagedForm: 'E', tips: 'Acorde fundamental aberto do violão.' },
  { root: 'E', qualityId: 'm7', frets: [0, 2, 0, 0, 0, 0], fingers: [0, 1, 0, 0, 0, 0], cagedForm: 'E', tips: 'Em7 aberto com 1 dedo.' },
  { root: 'D', qualityId: 'major', frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], cagedForm: 'D', tips: 'Toque a partir da 4ª corda solta (Ré).' },
  { root: 'D', qualityId: 'minor', frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], cagedForm: 'D', tips: 'Tríade menor aberta nas 4 cordas agudas.' },
  { root: 'D', qualityId: 'sus2', frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], cagedForm: 'D', tips: 'Libere o dedo da 1ª corda para alternar D e Dsus2.' },
  { root: 'D', qualityId: 'sus4', frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], cagedForm: 'D', tips: 'Dedo mínimo na 3ª casa da 1ª corda.' },
];

const DADGAD_CHORDS: {
  root: string;
  qualityId: MusicChordQualityId;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  tips: string;
}[] = [
  { root: 'D', qualityId: 'sus4', frets: [0, 0, 0, 0, 0, 0], fingers: [0, 0, 0, 0, 0, 0], tips: 'Afinação DADGAD inteiramente solta produz Dsus4 modal ressonante.' },
  { root: 'D', qualityId: 'major', frets: [0, 0, 0, 2, 0, 4], fingers: [0, 0, 0, 1, 0, 3], tips: 'Terça maior (F#) na 1ª corda casa 4 mantendo bordões em D.' },
  { root: 'G', qualityId: 'add9', frets: [5, 5, 0, 0, 0, 0], fingers: [2, 3, 0, 0, 0, 0], tips: 'Gadd9 exuberante aproveitando cordas primas soltas em DADGAD.' },
  { root: 'A', qualityId: 'sus4', frets: [7, 0, 0, 2, 0, 0], fingers: [3, 0, 0, 1, 0, 0], tips: 'Baixo em A com cordas centrais criando pedal modal.' },
];

export function getViolaoFretboardNotes(
  tuningId: ViolaoTuningId = 'standard',
  maxFret = 17
): FretboardPositionNote[] {
  const tuning = VIOLAO_TUNINGS[tuningId] || VIOLAO_TUNINGS.standard;
  const notes: FretboardPositionNote[] = [];

  for (let sIdx = 0; sIdx < tuning.strings.length; sIdx++) {
    const openMidi = noteToMidi(tuning.strings[sIdx]);
    for (let fret = 0; fret <= maxFret; fret++) {
      const midi = openMidi + fret;
      const resolved = midiToMusicNote(midi, tuningId === 'half-step-down');
      notes.push({
        stringIndex: sIdx,
        stringNumber: 6 - sIdx,
        fret,
        note: resolved.name,
        notePt: resolved.namePt,
        octave: resolved.octave ?? 3,
        midi,
        frequencyHz: resolved.frequencyHz ?? 110,
      });
    }
  }
  return notes;
}

export function generateViolaoChordsFor(
  rootInput: string,
  qualityId: MusicChordQualityId = 'major',
  tuningId: ViolaoTuningId = 'standard'
): ValidatedFretboardChord[] {
  const tuning = VIOLAO_TUNINGS[tuningId] || VIOLAO_TUNINGS.standard;
  const root = normalizeNoteName(rootInput);
  const rootSemi = getSemitoneIndex(root);
  const theoretical = calculateChord(root, qualityId);
  const results: ValidatedFretboardChord[] = [];
  const seenKeys = new Set<string>();

  const pushIfValid = (
    frets: number[],
    fingers: number[],
    voicingTag: ValidatedFretboardChord['voicingTag'],
    cagedForm: ValidatedFretboardChord['cagedForm'],
    inversionLabel: string,
    tips: string,
    barre?: { fret: number; fromString: number; toString: number }
  ) => {
    const key = frets.join(',');
    if (seenKeys.has(key)) return;
    const validation = validateFretboardChordPhysicalAndHarmonic({
      instrument: 'violao',
      root,
      qualityId,
      frets,
      fingers,
      tuningNotesWithOctave: tuning.strings,
      allowOmittedFifth: true,
    });
    if (!validation.isValid) return;

    seenKeys.add(key);
    const activeFrets = frets.filter((f) => f > 0);
    const minFret = activeFrets.length > 0 ? Math.min(...activeFrets) : 0;
    const region: ValidatedFretboardChord['region'] =
      minFret <= 4 ? 'aberta' : minFret <= 9 ? 'media' : 'aguda';

    results.push({
      id: `violao-${tuningId}-${root}-${qualityId}-${key}`,
      instrument: 'violao',
      symbol: theoretical.symbol,
      namePt: theoretical.namePt,
      root,
      qualityId,
      tuningId,
      frets,
      fingers,
      baseFret: Math.max(1, minFret),
      barre,
      cagedForm,
      voicingTag,
      region,
      inversion: inversionLabel,
      bassNote: validation.bassNote,
      notesTheoretical: theoretical.notes,
      notesPlayed: validation.notesPlayed,
      stringNotes: validation.stringNotes,
      isValid: true,
      validationErrors: [],
      tips,
    });
  };

  // 1. Open shapes on standard tuning
  if (tuningId === 'standard') {
    for (const open of OPEN_CHORDS_STANDARD) {
      if (getSemitoneIndex(open.root) === rootSemi && open.qualityId === qualityId) {
        pushIfValid(open.frets, open.fingers, 'aberto', open.cagedForm, 'Fundamental', open.tips);
      }
    }

    // 2. Movable shapes across frets 1..12
    for (const tpl of MOVABLE_TEMPLATES_STANDARD) {
      if (tpl.qualityId !== qualityId) continue;
      const openSemi = getSemitoneIndex(tuning.strings[tpl.rootStringIndex]);
      const baseAnchor = (((rootSemi - openSemi) % 12) + 12) % 12;

      for (const anchor of [baseAnchor, baseAnchor + 12]) {
        if (anchor === 0 || anchor > 13) continue;
        const frets = tpl.offsets.map((off) => (off < 0 ? -1 : anchor + off));
        if (frets.some((f) => f > 17)) continue;
        const barre = tpl.barreStrings
          ? { fret: anchor, fromString: tpl.barreStrings[0], toString: tpl.barreStrings[1] }
          : undefined;
        pushIfValid(
          frets,
          tpl.fingers,
          tpl.voicingTag,
          tpl.cagedForm,
          tpl.inversion || 'Fundamental',
          tpl.tips,
          barre
        );
      }
    }
  }

  // 3. DADGAD modal shapes
  if (tuningId === 'dadgad') {
    for (const shape of DADGAD_CHORDS) {
      if (getSemitoneIndex(shape.root) === rootSemi && shape.qualityId === qualityId) {
        pushIfValid(shape.frets, shape.fingers, 'aberto', null, 'Fundamental (DADGAD)', shape.tips);
      }
    }
  }

  // 4. Universal algorithmic 3-string/4-string voicing fallback across all tunings if < 2 shapes
  if (results.length < 2) {
    const chordSemis = new Set(MUSIC_CHORD_FORMULAS[qualityId].intervals.map((i) => (rootSemi + i) % 12));
    for (let baseFret = 1; baseFret <= 12 && results.length < 4; baseFret++) {
      const frets: number[] = [-1, -1, -1, -1, -1, -1];
      const fingers: number[] = [0, 0, 0, 0, 0, 0];
      let assignedFinger = 1;
      for (let s = 1; s < 6; s++) {
        const openSemi = getSemitoneIndex(tuning.strings[s]);
        for (let f = baseFret; f <= baseFret + 3; f++) {
          if (chordSemis.has((openSemi + f) % 12)) {
            frets[s] = f;
            fingers[s] = Math.min(4, assignedFinger++);
            break;
          }
        }
      }
      pushIfValid(
        frets,
        fingers,
        'movel',
        null,
        'Posição Móvel',
        `Forma móvel na região da ${baseFret}ª casa (${tuning.namePt}).`
      );
    }
  }

  return results;
}

export function getViolaoScaleBoxPositions(
  root: string,
  scaleId: string,
  tuningId: ViolaoTuningId = 'standard',
  fretRange: [number, number] = [0, 5]
): FretboardPositionNote[] {
  const scale = generateScale(root, scaleId);
  const scaleSemitones = new Set(scale.notes.map((n) => getSemitoneIndex(n)));
  const rootSemi = getSemitoneIndex(scale.root);

  return getViolaoFretboardNotes(tuningId, fretRange[1]).filter(
    (item) =>
      item.fret >= fretRange[0] &&
      item.fret <= fretRange[1] &&
      scaleSemitones.has(getSemitoneIndex(item.note))
  ).map((item) => ({
    ...item,
    isRoot: getSemitoneIndex(item.note) === rootSemi,
  }));
}
