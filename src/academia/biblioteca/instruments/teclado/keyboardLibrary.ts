import { getKeyboardInversions, KeyboardVoicing } from '../../core/voicingEngine';

export interface KeyboardChordData {
  id: string;
  symbol: string;
  namePt: string;
  root: string;
  quality: string;
  category: string;
  notes: string[];
  inversions: KeyboardVoicing[];
  tips: string;
}

export const KEYBOARD_CHORDS_LIBRARY: KeyboardChordData[] = [
  {
    id: 'c-major-keyboard',
    symbol: 'C',
    namePt: 'Dó Maior (Teclado)',
    root: 'C',
    quality: 'maior',
    category: 'maior',
    notes: ['C', 'E', 'G'],
    inversions: getKeyboardInversions('C', ''),
    tips: 'Pratique as inversões para conectar os acordes sem saltos bruscos entre as mãos.'
  },
  {
    id: 'am-minor-keyboard',
    symbol: 'Am',
    namePt: 'Lá Menor (Teclado)',
    root: 'A',
    quality: 'menor',
    category: 'menor',
    notes: ['A', 'C', 'E'],
    inversions: getKeyboardInversions('A', 'm'),
    tips: 'Acorde fundamental na tonalidade de Dó Maior / Lá Menor.'
  },
  {
    id: 'g-major-keyboard',
    symbol: 'G',
    namePt: 'Sol Maior (Teclado)',
    root: 'G',
    quality: 'maior',
    category: 'maior',
    notes: ['G', 'B', 'D'],
    inversions: getKeyboardInversions('G', ''),
    tips: 'Acorde fundamental na dominante de Dó Maior.'
  },
  {
    id: 'f-major-keyboard',
    symbol: 'F',
    namePt: 'Fá Maior (Teclado)',
    root: 'F',
    quality: 'maior',
    category: 'maior',
    notes: ['F', 'A', 'C'],
    inversions: getKeyboardInversions('F', ''),
    tips: 'Subdominante essencial em Dó Maior.'
  }
];
