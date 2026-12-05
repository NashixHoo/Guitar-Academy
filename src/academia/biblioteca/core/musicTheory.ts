export const CHROMATIC_SCALE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const CHROMATIC_SCALE_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export const NOTE_MAPPING_PT: Record<string, string> = {
  'C': 'Dó',
  'C#': 'Dó#',
  'Db': 'Réb',
  'D': 'Ré',
  'D#': 'Ré#',
  'Eb': 'Mib',
  'E': 'Mi',
  'F': 'Fá',
  'F#': 'Fá#',
  'Gb': 'Solb',
  'G': 'Sol',
  'G#': 'Sol#',
  'Ab': 'Láb',
  'A': 'Lá',
  'A#': 'Lá#',
  'Bb': 'Sib',
  'B': 'Si'
};

export const STANDARD_GUITAR_TUNING = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
export const STANDARD_BASS_TUNING = ['E1', 'A1', 'D2', 'G2'];
export const FIVE_STRING_BASS_TUNING = ['B0', 'E1', 'A1', 'D2', 'G2'];

export function getNoteIndex(note: string): number {
  const clean = note.replace(/[0-9]/g, '');
  const idx = CHROMATIC_SCALE.indexOf(clean);
  if (idx !== -1) return idx;
  const idxFlat = CHROMATIC_SCALE_FLAT.indexOf(clean);
  return idxFlat !== -1 ? idxFlat : 0;
}

export function transposeNote(note: string, semitones: number): string {
  const clean = note.replace(/[0-9]/g, '');
  const octaveMatch = note.match(/[0-9]/);
  let octave = octaveMatch ? parseInt(octaveMatch[0], 10) : 4;
  
  let idx = getNoteIndex(clean) + semitones;
  while (idx < 0) {
    idx += 12;
    octave -= 1;
  }
  while (idx >= 12) {
    idx -= 12;
    octave += 1;
  }
  
  const transposedName = CHROMATIC_SCALE[idx];
  return octaveMatch ? `${transposedName}${octave}` : transposedName;
}
