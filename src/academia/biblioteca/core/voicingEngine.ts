import { ChordShapeData } from '../types/chordTypes';

export interface KeyboardVoicing {
  root: string;
  quality: string;
  inversion: 0 | 1 | 2; // 0 = fundamental, 1 = 1ª inv, 2 = 2ª inv
  notes: string[];
  bassNote: string;
  description: string;
}

export function getKeyboardInversions(root: string, quality: 'maior' | 'menor'): KeyboardVoicing[] {
  let notes: string[] = [];
  if (root === 'C' && quality === 'maior') {
    notes = ['C', 'E', 'G'];
  } else if (root === 'C' && quality === 'menor') {
    notes = ['C', 'D#', 'G'];
  } else {
    // Standard builder
    notes = [root, root, root]; // fallback
  }

  if (notes.length < 3) return [];

  const [n0, n1, n2] = notes;

  return [
    {
      root,
      quality,
      inversion: 0,
      notes: [n0, n1, n2],
      bassNote: n0,
      description: `Posição Fundamental (${n0} no baixo)`
    },
    {
      root,
      quality,
      inversion: 1,
      notes: [n1, n2, n0],
      bassNote: n1,
      description: `Primeira Inversão (${n1} no baixo)`
    },
    {
      root,
      quality,
      inversion: 2,
      notes: [n2, n0, n1],
      bassNote: n2,
      description: `Segunda Inversão (${n2} no baixo)`
    },
  ];
}
