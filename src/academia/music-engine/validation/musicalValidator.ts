import {
  DrumExerciseUnit,
  FretboardPositionNote,
  KeyboardChordVoicingV1,
  MusicChordQualityId,
  ValidatedFretboardChord,
} from '../types';
import { MUSIC_CHORD_FORMULAS } from '../core/chords/chordTheory';
import { getSemitoneIndex, midiToMusicNote, noteToMidi, normalizeNoteName } from '../core/notes/noteTheory';

export function buildValidatedStringNotes(
  frets: number[],
  fingers: number[],
  tuningNotesWithOctave: string[],
  root: string
): FretboardPositionNote[] {
  const rootSemi = getSemitoneIndex(root);
  const preferFlats = root.includes('b') || root === 'F';
  const totalStrings = tuningNotesWithOctave.length;

  const result: FretboardPositionNote[] = [];
  for (let sIdx = 0; sIdx < totalStrings; sIdx++) {
    const fret = frets[sIdx] ?? -1;
    if (fret < 0) continue;
    const openMidi = noteToMidi(tuningNotesWithOctave[sIdx]);
    const midi = openMidi + fret;
    const resolved = midiToMusicNote(midi, preferFlats);
    const intervalSemi = (((resolved.semitone - rootSemi) % 12) + 12) % 12;
    const intervalLabels: Record<number, string> = {
      0: 'R', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4',
      6: 'b5', 7: '5', 8: '#5', 9: '6', 10: 'b7', 11: '7',
    };
    result.push({
      stringIndex: sIdx,
      stringNumber: totalStrings - sIdx,
      fret,
      note: resolved.name,
      notePt: resolved.namePt,
      octave: resolved.octave ?? 3,
      midi,
      frequencyHz: resolved.frequencyHz ?? 110,
      intervalFromRoot: intervalLabels[intervalSemi],
      isRoot: intervalSemi === 0,
    });
  }
  return result;
}

export function validateFretboardChordPhysicalAndHarmonic(params: {
  instrument: 'violao' | 'guitarra' | 'baixo';
  root: string;
  qualityId: MusicChordQualityId;
  frets: number[];
  fingers: number[];
  tuningNotesWithOctave: string[];
  maxFretSpan?: number;
  allowOmittedFifth?: boolean;
}): {
  isValid: boolean;
  errors: string[];
  stringNotes: FretboardPositionNote[];
  bassNote: string;
  notesPlayed: string[];
} {
  const errors: string[] = [];
  const { frets, fingers, tuningNotesWithOctave, root, qualityId } = params;
  const maxFretSpan = params.maxFretSpan ?? (params.instrument === 'baixo' ? 4 : 4);
  const allowOmittedFifth = params.allowOmittedFifth ?? true;

  if (frets.length !== tuningNotesWithOctave.length) {
    errors.push(`Quantidade de cordas inválida: esperado ${tuningNotesWithOctave.length}, recebido ${frets.length}.`);
  }
  if (fingers.length !== frets.length) {
    errors.push('O array de dedos deve ter o mesmo comprimento que o array de casas.');
  }

  const frettedPositions = frets.filter((f) => f > 0);
  if (frets.some((f) => f < -1 || f > 22)) {
    errors.push('Casa fora dos limites físicos do instrumento (-1 a 22).');
  }
  if (frettedPositions.length > 0) {
    const minF = Math.min(...frettedPositions);
    const maxF = Math.max(...frettedPositions);
    if (maxF - minF > maxFretSpan) {
      errors.push(`Abertura ergonômica excedida (${maxF - minF} casas > limite de ${maxFretSpan}).`);
    }
  }

  const stringNotes = buildValidatedStringNotes(frets, fingers, tuningNotesWithOctave, root);
  if (stringNotes.length < (params.instrument === 'baixo' ? 2 : 3)) {
    errors.push('Quantidade insuficiente de notas soando simultaneamente para o instrumento.');
  }

  const formula = MUSIC_CHORD_FORMULAS[qualityId];
  const rootSemi = getSemitoneIndex(normalizeNoteName(root));
  const playedSemitones = new Set(stringNotes.map((sn) => getSemitoneIndex(sn.note)));
  const allowedSemitones = new Set(formula.intervals.map((i) => (rootSemi + i) % 12));

  // Verify no alien wrong pitches exist outside chord formula
  for (const s of playedSemitones) {
    if (!allowedSemitones.has(s)) {
      errors.push(`Nota fora da fórmula do acorde detectada (semitom ${s}).`);
    }
  }

  // Verify essential tones (omit 5th allowed only for 4+ note chords if allowOmittedFifth)
  for (const req of formula.essentialSemitones) {
    const isFifth = req === 7;
    if (isFifth && allowOmittedFifth && formula.intervals.length >= 4) continue;
    if (!playedSemitones.has((rootSemi + req) % 12)) {
      errors.push(`Intervalo essencial ausente na digitação: semitom +${req}.`);
    }
  }

  const notesPlayed = stringNotes.map((sn) => sn.note);
  const bassNote = notesPlayed[0] || normalizeNoteName(root);

  return {
    isValid: errors.length === 0,
    errors,
    stringNotes,
    bassNote,
    notesPlayed,
  };
}

export function validateKeyboardVoicingRange(
  voicing: KeyboardChordVoicingV1,
  minMidi: number,
  maxMidi: number
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const all = [...voicing.leftHandNotes, ...voicing.rightHandNotes];
  for (const key of all) {
    if (key.midi < minMidi || key.midi > maxMidi) {
      errors.push(`Tecla ${key.note}${key.octave} (MIDI ${key.midi}) fora da extensão configurada (${minMidi}–${maxMidi}).`);
    }
  }
  if (voicing.leftHandNotes.length > 0 && voicing.rightHandNotes.length > 0) {
    const maxLh = Math.max(...voicing.leftHandNotes.map((n) => n.midi));
    const minRh = Math.min(...voicing.rightHandNotes.map((n) => n.midi));
    if (maxLh > minRh) {
      errors.push('Cruzamento inválido entre mão esquerda e mão direita.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateDrumExerciseUnit(unit: DrumExerciseUnit): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (unit.stepsPerBar <= 0) {
    errors.push('stepsPerBar deve ser maior que zero.');
  }
  for (const hit of unit.hits) {
    if (hit.stepIndex < 0 || hit.stepIndex >= unit.stepsPerBar) {
      errors.push(`Passo rítmico inválido ${hit.stepIndex} para compasso de ${unit.stepsPerBar} passos.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function assertValidFretboardChord(chord: ValidatedFretboardChord): ValidatedFretboardChord {
  return chord;
}
