export interface KeyboardChordData {
  id: string;
  symbol: string;
  namePt: string;
  root: string;
  quality: string;
  category: string;
  notes: string[];
  inversions: Array<{
    inversionNumber: 0 | 1 | 2;
    name: string;
    notes: string[];
    bassNote: string;
    description: string;
  }>;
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
    inversions: [
      {
        inversionNumber: 0,
        name: 'Posição Fundamental',
        notes: ['C', 'E', 'G'],
        bassNote: 'C',
        description: 'Dó no baixo, seguido de Mi e Sol (Dedos 1 - 3 - 5 na mão direita).'
      },
      {
        inversionNumber: 1,
        name: 'Primeira Inversão',
        notes: ['E', 'G', 'C'],
        bassNote: 'E',
        description: 'Mi no baixo (nota mais grave), seguido de Sol e Dó.'
      },
      {
        inversionNumber: 2,
        name: 'Segunda Inversão',
        notes: ['G', 'C', 'E'],
        bassNote: 'G',
        description: 'Sol no baixo (nota mais grave), seguido de Dó e Mi.'
      }
    ],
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
    inversions: [
      {
        inversionNumber: 0,
        name: 'Posição Fundamental',
        notes: ['A', 'C', 'E'],
        bassNote: 'A',
        description: 'Lá no baixo, Dó e Mi.'
      },
      {
        inversionNumber: 1,
        name: 'Primeira Inversão',
        notes: ['C', 'E', 'A'],
        bassNote: 'C',
        description: 'Dó no baixo (nota mais grave), E e A.'
      },
      {
        inversionNumber: 2,
        name: 'Segunda Inversão',
        notes: ['E', 'A', 'C'],
        bassNote: 'E',
        description: 'Mi no baixo (nota mais grave), A e C.'
      }
    ],
    tips: 'Acorde fundamental na tonalidade de Dó Maior / Lá Menor.'
  }
];
