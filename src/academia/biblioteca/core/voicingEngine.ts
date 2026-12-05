import { generateChord } from './chordEngine';

export interface KeyboardVoicing {
  root: string;
  quality: string;
  inversionNumber: 0 | 1 | 2 | 3;
  name: string;
  notes: string[];
  bassNote: string;
  description: string;
}

export function getKeyboardInversions(root: string, chordTypeKey: string = ''): KeyboardVoicing[] {
  const chord = generateChord(root, chordTypeKey);
  const notes = chord.notes;

  if (notes.length < 3) {
    return [
      {
        root,
        quality: chord.quality,
        inversionNumber: 0,
        name: 'Posição Fundamental',
        notes,
        bassNote: notes[0] || root,
        description: `Posição fundamental com ${notes[0] || root} no baixo.`
      }
    ];
  }

  const inversions: KeyboardVoicing[] = [];

  // 0: Fundamental
  inversions.push({
    root,
    quality: chord.quality,
    inversionNumber: 0,
    name: 'Posição Fundamental',
    notes: [...notes],
    bassNote: notes[0],
    description: `Posição fundamental: ${notes[0]} no baixo, seguido de ${notes.slice(1).join(', ')}.`
  });

  // 1: 1ª Inversão
  const inv1Notes = [...notes.slice(1), notes[0]];
  inversions.push({
    root,
    quality: chord.quality,
    inversionNumber: 1,
    name: 'Primeira Inversão',
    notes: inv1Notes,
    bassNote: inv1Notes[0],
    description: `Primeira inversão: ${inv1Notes[0]} no baixo (terça na voz mais grave).`
  });

  // 2: 2ª Inversão
  if (notes.length >= 3) {
    const inv2Notes = [...notes.slice(2), notes[0], notes[1]];
    inversions.push({
      root,
      quality: chord.quality,
      inversionNumber: 2,
      name: 'Segunda Inversão',
      notes: inv2Notes,
      bassNote: inv2Notes[0],
      description: `Segunda inversão: ${inv2Notes[0]} no baixo (quinta na voz mais grave).`
    });
  }

  // 3: 3ª Inversão (para tétrades com 7ª)
  if (notes.length >= 4) {
    const inv3Notes = [...notes.slice(3), notes[0], notes[1], notes[2]];
    inversions.push({
      root,
      quality: chord.quality,
      inversionNumber: 3,
      name: 'Terceira Inversão',
      notes: inv3Notes,
      bassNote: inv3Notes[0],
      description: `Terceira inversão: ${inv3Notes[0]} no baixo (sétima na voz mais grave).`
    });
  }

  return inversions;
}
