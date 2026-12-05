import { CHROMATIC_SCALE, NOTE_MAPPING_PT, getNoteIndex, transposeNote } from './musicTheory';

export interface ChordFormulaDefinition {
  quality: string;
  symbolSuffix: string;
  namePt: string;
  intervals: number[]; // semitons from root
  formula: string[]; // interval names (R, 3, 5, b7, etc.)
}

export const CHORD_FORMULAS_MAP: Record<string, ChordFormulaDefinition> = {
  '': { quality: 'maior', symbolSuffix: '', namePt: 'Maior', intervals: [0, 4, 7], formula: ['R', '3', '5'] },
  'm': { quality: 'menor', symbolSuffix: 'm', namePt: 'Menor', intervals: [0, 3, 7], formula: ['R', 'b3', '5'] },
  '7': { quality: 'setima', symbolSuffix: '7', namePt: 'Com Sétima (Dominante)', intervals: [0, 4, 7, 10], formula: ['R', '3', '5', 'b7'] },
  'maj7': { quality: 'maj7', symbolSuffix: 'maj7', namePt: 'Sétima Maior', intervals: [0, 4, 7, 11], formula: ['R', '3', '5', '7'] },
  'm7': { quality: 'm7', symbolSuffix: 'm7', namePt: 'Menor com Sétima', intervals: [0, 3, 7, 10], formula: ['R', 'b3', '5', 'b7'] },
  'm7b5': { quality: 'm7b5', symbolSuffix: 'm7(b5)', namePt: 'Meio-Diminuto', intervals: [0, 3, 6, 10], formula: ['R', 'b3', 'b5', 'b7'] },
  'dim': { quality: 'dim', symbolSuffix: 'dim', namePt: 'Diminuto', intervals: [0, 3, 6, 9], formula: ['R', 'b3', 'b5', 'bb7'] },
  'aug': { quality: 'aug', symbolSuffix: 'aug', namePt: 'Aumentado', intervals: [0, 4, 8], formula: ['R', '3', '#5'] },
  'sus2': { quality: 'sus', symbolSuffix: 'sus2', namePt: 'Suspenso com Segunda', intervals: [0, 2, 7], formula: ['R', '2', '5'] },
  'sus4': { quality: 'sus', symbolSuffix: 'sus4', namePt: 'Suspenso com Quarta', intervals: [0, 5, 7], formula: ['R', '4', '5'] },
  'add9': { quality: 'add9', symbolSuffix: 'add9', namePt: 'Adiciona Nona', intervals: [0, 4, 7, 14], formula: ['R', '3', '5', '9'] },
  '6': { quality: 'extensoes', symbolSuffix: '6', namePt: 'Com Sexta', intervals: [0, 4, 7, 9], formula: ['R', '3', '5', '6'] },
  'm6': { quality: 'extensoes', symbolSuffix: 'm6', namePt: 'Menor com Sexta', intervals: [0, 3, 7, 9], formula: ['R', 'b3', '5', '6'] },
  '9': { quality: 'extensoes', symbolSuffix: '9', namePt: 'Com Nona', intervals: [0, 4, 7, 10, 14], formula: ['R', '3', '5', 'b7', '9'] },
};

export interface GeneratedChord {
  root: string;
  quality: string;
  symbol: string;
  namePt: string;
  notes: string[];
  notesPt: string[];
  formula: string[];
  intervals: number[];
}

export function generateChord(root: string, chordTypeKey: string): GeneratedChord {
  const def = CHORD_FORMULAS_MAP[chordTypeKey] || CHORD_FORMULAS_MAP[''];
  const rootIdx = getNoteIndex(root);
  const notes = def.intervals.map((semitones) => {
    const idx = (rootIdx + semitones) % 12;
    return CHROMATIC_SCALE[idx];
  });
  const notesPt = notes.map((n) => NOTE_MAPPING_PT[n] || n);
  const symbol = `${root}${def.symbolSuffix}`;
  const namePt = `${NOTE_MAPPING_PT[root] || root} ${def.namePt}`;

  return {
    root,
    quality: def.quality,
    symbol,
    namePt,
    notes,
    notesPt,
    formula: def.formula,
    intervals: def.intervals,
  };
}

export function generateAllChordsForRoot(root: string): GeneratedChord[] {
  return Object.keys(CHORD_FORMULAS_MAP).map((key) => generateChord(root, key));
}

export function buildChordNotes(root: string, formulaIntervals: number[]): string[] {
  const rootIdx = getNoteIndex(root);
  return formulaIntervals.map((interval) => {
    const noteIdx = (rootIdx + interval) % 12;
    return CHROMATIC_SCALE[noteIdx];
  });
}

export function buildChordNotesPt(notes: string[]): string[] {
  return notes.map((n) => NOTE_MAPPING_PT[n] || n);
}
