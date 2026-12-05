import { CHROMATIC_SCALE, NOTE_MAPPING_PT, getNoteIndex } from './musicTheory';

export interface ChordFormula {
  name: string;
  intervals: number[]; // semitons a partir da tônica
  formulaSymbols: string[];
}

export const CHORD_FORMULAS: Record<string, number[]> = {
  '': [0, 4, 7],               // Maior
  'm': [0, 3, 7],              // Menor
  '7': [0, 4, 7, 10],          // Com Sétima (Dominante)
  'maj7': [0, 4, 7, 11],       // Sétima Maior
  'm7': [0, 3, 7, 10],         // Menor com Sétima
  'm7b5': [0, 3, 6, 10],       // Meio-diminuto
  'dim': [0, 3, 6, 9],         // Diminuto
  'aug': [0, 4, 8],            // Aumentado
  'sus2': [0, 2, 7],           // Suspensos 2
  'sus4': [0, 5, 7],           // Suspensos 4
  'add9': [0, 4, 7, 14],       // Adiciona 9ª
  '6': [0, 4, 7, 9],           // Sexta
  '9': [0, 4, 7, 10, 14],      // Nona
};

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
