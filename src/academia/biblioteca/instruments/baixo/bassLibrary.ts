import { ChordShapeData } from '../../types/chordTypes';

export const BASS_CHORDS_LIBRARY: ChordShapeData[] = [
  {
    id: 'c-bass-triad',
    symbol: 'C (Baixo 4 Cordas)',
    namePt: 'Dó Tríade Fundamental',
    root: 'C',
    quality: 'maior',
    category: 'maior',
    formula: ['R', '5', '3'],
    frets: [-1, 3, 5, 5], // A, D, G
    fingers: [0, 1, 3, 4],
    notes: ['C', 'G', 'E'],
    notesPt: ['Dó', 'Sol', 'Mi'],
    description: 'Tríade fundamental executada nas cordas graves do contrabaixo.',
    tips: 'Ancore o polegar no captador e use alternância de dedos (pizzicato i-m).'
  },
  {
    id: 'g7-bass-arpeggio',
    symbol: 'G7 (Arpejo)',
    namePt: 'Sol com Sétima (Arpejo)',
    root: 'G',
    quality: '7',
    category: 'setima',
    formula: ['R', '3', '5', 'b7'],
    frets: [3, 5, 3, 5], // E, A, D, G
    fingers: [1, 4, 1, 4],
    notes: ['G', 'B', 'D', 'F'],
    notesPt: ['Sol', 'Si', 'Ré', 'Fá'],
    description: 'Arpejo completo de G7 no contrabaixo para walking bass.',
    tips: 'Fundamental para transições harmônicas no jazz e blues.'
  },
  {
    id: 'a-slap-octave',
    symbol: 'A (Slap Oitavado)',
    namePt: 'Lá com Oitava (Slap)',
    root: 'A',
    quality: 'maior',
    category: 'extensoes',
    formula: ['R', '8'],
    frets: [5, -1, 7, -1], // E, A, D, G
    fingers: [1, 0, 3, 0],
    notes: ['A', 'A'],
    notesPt: ['Lá', 'Lá'],
    description: 'Padrão percussivo de slap e pop com oitavas no baixo de 4 cordas.',
    tips: 'Polegar bate na 6ª/5ª corda e indicador puxa a oitava na 3ª/2ª corda.'
  },
  {
    id: 'f-bass-triad',
    symbol: 'F (Baixo 4 Cordas)',
    namePt: 'Fá Tríade Fundamental',
    root: 'F',
    quality: 'maior',
    category: 'maior',
    formula: ['R', '5', '3'],
    frets: [1, 3, 3, -1],
    fingers: [1, 3, 4, 0],
    notes: ['F', 'C', 'A'],
    notesPt: ['Fá', 'Dó', 'Lá'],
    description: 'Tríade de Fá na 1ª casa da corda E.',
    tips: 'Mantenha sustentação uniforme.'
  }
];
