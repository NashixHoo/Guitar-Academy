import {
  GUITAR_TUNINGS,
  GuitarCagedForm,
  GuitarChordCategoryGroup,
  GuitarChordFamilyId,
  GuitarChordFormulaDef,
  GuitarChordPosition,
  GuitarDifficulty,
  GuitarNeckRegion,
  GuitarStringGroup,
  GuitarStringNote,
  GuitarTuningId,
  GuitarVoicingType,
} from './guitarTypes';

export { GUITAR_TUNINGS };

export interface GuitarRootDef {
  id: string;
  cipher: string;
  enharmonic?: string;
  displayLabel: string;
  pt: string;
  semitone: number;
  preferFlat: boolean;
}

export const TWELVE_GUITAR_ROOTS: GuitarRootDef[] = [
  { id: 'C', cipher: 'C', displayLabel: 'C', pt: 'Dó', semitone: 0, preferFlat: false },
  { id: 'C#', cipher: 'C#', enharmonic: 'Db', displayLabel: 'C# / Db', pt: 'Dó# / Réb', semitone: 1, preferFlat: true },
  { id: 'D', cipher: 'D', displayLabel: 'D', pt: 'Ré', semitone: 2, preferFlat: false },
  { id: 'D#', cipher: 'D#', enharmonic: 'Eb', displayLabel: 'D# / Eb', pt: 'Ré# / Mib', semitone: 3, preferFlat: true },
  { id: 'E', cipher: 'E', displayLabel: 'E', pt: 'Mi', semitone: 4, preferFlat: false },
  { id: 'F', cipher: 'F', displayLabel: 'F', pt: 'Fá', semitone: 5, preferFlat: true },
  { id: 'F#', cipher: 'F#', enharmonic: 'Gb', displayLabel: 'F# / Gb', pt: 'Fá# / Solb', semitone: 6, preferFlat: false },
  { id: 'G', cipher: 'G', displayLabel: 'G', pt: 'Sol', semitone: 7, preferFlat: false },
  { id: 'G#', cipher: 'G#', enharmonic: 'Ab', displayLabel: 'G# / Ab', pt: 'Sol# / Láb', semitone: 8, preferFlat: true },
  { id: 'A', cipher: 'A', displayLabel: 'A', pt: 'Lá', semitone: 9, preferFlat: false },
  { id: 'A#', cipher: 'A#', enharmonic: 'Bb', displayLabel: 'A# / Bb', pt: 'Lá# / Sib', semitone: 10, preferFlat: true },
  { id: 'B', cipher: 'B', displayLabel: 'B', pt: 'Si', semitone: 11, preferFlat: false },
];

const CHROMATIC_SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHROMATIC_FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const NOTE_TO_SEMITONE_MAP: Record<string, number> = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

const NOTE_PT_MAP: Record<string, string> = {
  C: 'Dó', 'C#': 'Dó#', Db: 'Réb', 'B#': 'Si#', Dbb: 'Rébb',
  D: 'Ré', 'D#': 'Ré#', Eb: 'Mib', Ebb: 'Mibb',
  E: 'Mi', Fb: 'Fáb',
  F: 'Fá', 'F#': 'Fá#', Gb: 'Solb', 'E#': 'Mi#', Gbb: 'Solbb',
  G: 'Sol', 'G#': 'Sol#', Ab: 'Láb', Abb: 'Lább',
  A: 'Lá', 'A#': 'Lá#', Bb: 'Sib', Bbb: 'Sibb',
  B: 'Si', Cb: 'Dób', Cbb: 'Dóbb', Fbb: 'Fább',
};

export function normalizeGuitarNoteInput(input: string): string {
  const clean = input.trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function noteNameToSemitone(note: string): number {
  const norm = normalizeGuitarNoteInput(note).replace(/[0-9-]+$/, '');
  const val = NOTE_TO_SEMITONE_MAP[norm];
  if (val !== undefined) return val;

  const base = NATURAL_SEMITONES[norm.charAt(0)];
  if (base !== undefined) {
    const acc = norm.slice(1);
    if (acc === '##') return (base + 2) % 12;
    if (acc === 'bb') return (base + 10) % 12;
  }

  throw new Error(`Nota musical desconhecida: ${note}`);
}

export function noteWithOctaveToMidi(noteWithOctave: string): number {
  const match = noteWithOctave.trim().match(/^([A-Ga-g][b#]?)(-?[0-9]+)$/);
  if (!match) {
    throw new Error(`Nota com oitava inválida: ${noteWithOctave}`);
  }
  const semi = noteNameToSemitone(match[1]);
  const octave = parseInt(match[2], 10);
  return (octave + 1) * 12 + semi;
}

export function midiToGuitarNote(midi: number, preferFlat = false): {
  note: string;
  notePt: string;
  octave: number;
  semitone: number;
  midi: number;
  frequencyHz: number;
} {
  const semitone = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const note = preferFlat ? CHROMATIC_FLATS[semitone] : CHROMATIC_SHARPS[semitone];
  const notePt = NOTE_PT_MAP[note] || note;
  const frequencyHz = Number((440 * Math.pow(2, (midi - 69) / 12)).toFixed(2));
  return { note, notePt, octave, semitone, midi, frequencyHz };
}

// =========================================================================
// CATÁLOGO COMPLETO DE 33 FÓRMULAS HARMÔNICAS PARA GUITARRA
// =========================================================================
export const GUITAR_CHORD_FORMULAS: Record<GuitarChordFamilyId, GuitarChordFormulaDef> = {
  major: {
    id: 'major',
    symbolSuffix: '',
    namePt: 'Maior',
    categoryGroup: 'triades',
    intervals: [0, 4, 7],
    intervalLabels: ['R', '3', '5'],
    requiredSemitones: [0, 4, 7],
    diatonicSteps: [0, 2, 4],
    explanation: 'Tríade maior formada pela fundamental (R), terça maior (3) e quinta justa (5). Sonoridade estável e brilhante.',
  },
  minor: {
    id: 'minor',
    symbolSuffix: 'm',
    namePt: 'Menor',
    categoryGroup: 'triades',
    intervals: [0, 3, 7],
    intervalLabels: ['R', 'b3', '5'],
    requiredSemitones: [0, 3, 7],
    diatonicSteps: [0, 2, 4],
    explanation: 'Tríade menor formada pela fundamental (R), terça menor (b3) e quinta justa (5). Caráter melancólico e introspectivo.',
  },
  power: {
    id: 'power',
    symbolSuffix: '5',
    namePt: 'Power Chord (5ª)',
    categoryGroup: 'power',
    intervals: [0, 7],
    intervalLabels: ['R', '5'],
    requiredSemitones: [0, 7],
    diatonicSteps: [0, 4],
    explanation: 'Díade neutra (sem terça) formada apenas pela fundamental (R) e quinta justa (5), com oitava opcional. Essencial para distorção e riffs.',
  },
  dim: {
    id: 'dim',
    symbolSuffix: 'dim',
    namePt: 'Diminuto',
    categoryGroup: 'triades',
    intervals: [0, 3, 6],
    intervalLabels: ['R', 'b3', 'b5'],
    requiredSemitones: [0, 3, 6],
    diatonicSteps: [0, 2, 4],
    explanation: 'Tríade diminuta com terça menor (b3) e quinta diminuta (b5). Alta tensão harmônica e função de passagem.',
  },
  aug: {
    id: 'aug',
    symbolSuffix: 'aug',
    namePt: 'Aumentado',
    categoryGroup: 'triades',
    intervals: [0, 4, 8],
    intervalLabels: ['R', '3', '#5'],
    requiredSemitones: [0, 4, 8],
    diatonicSteps: [0, 2, 4],
    explanation: 'Tríade simétrica formada por duas terças maiores empilhadas: fundamental (R), terça maior (3) e quinta aumentada (#5).',
  },
  sus2: {
    id: 'sus2',
    symbolSuffix: 'sus2',
    namePt: 'Suspenso com 2ª',
    categoryGroup: 'suspensos',
    intervals: [0, 2, 7],
    intervalLabels: ['R', '2', '5'],
    requiredSemitones: [0, 2, 7],
    diatonicSteps: [0, 1, 4],
    explanation: 'Substitui a terça pela segunda maior (2), criando sonoridade aberta, cristalina e sem definição de modo maior/menor.',
  },
  sus4: {
    id: 'sus4',
    symbolSuffix: 'sus4',
    namePt: 'Suspenso com 4ª',
    categoryGroup: 'suspensos',
    intervals: [0, 5, 7],
    intervalLabels: ['R', '4', '5'],
    requiredSemitones: [0, 5, 7],
    diatonicSteps: [0, 3, 4],
    explanation: 'Substitui a terça pela quarta justa (4), gerando tensão que naturalmente pede resolução na terça maior ou menor.',
  },
  '7sus4': {
    id: '7sus4',
    symbolSuffix: '7sus4',
    namePt: 'Sétima Suspenso com 4ª',
    categoryGroup: 'setimas',
    intervals: [0, 5, 7, 10],
    intervalLabels: ['R', '4', '5', 'b7'],
    requiredSemitones: [0, 5, 10],
    diatonicSteps: [0, 3, 4, 6],
    explanation: 'Acorde dominante suspenso (R, 4, 5, b7). Combina a tensão aberta da quarta justa com a sétima menor, típico de Soul, Gospel e Pop.',
  },
  '6': {
    id: '6',
    symbolSuffix: '6',
    namePt: 'Maior com 6ª',
    categoryGroup: 'sextas',
    intervals: [0, 4, 7, 9],
    intervalLabels: ['R', '3', '5', '6'],
    requiredSemitones: [0, 4, 9],
    diatonicSteps: [0, 2, 4, 5],
    explanation: 'Tríade maior acrescida da sexta maior (6). Timbre doce muito usado em Jazz, Swing e MPB.',
  },
  m6: {
    id: 'm6',
    symbolSuffix: 'm6',
    namePt: 'Menor com 6ª',
    categoryGroup: 'sextas',
    intervals: [0, 3, 7, 9],
    intervalLabels: ['R', 'b3', '5', '6'],
    requiredSemitones: [0, 3, 9],
    diatonicSteps: [0, 2, 4, 5],
    explanation: 'Acorde menor com sexta maior (6), característica do modo Dórico e da Bossa Nova / Jazz menor.',
  },
  '6/9': {
    id: '6/9',
    symbolSuffix: '6/9',
    namePt: 'Maior com 6ª e 9ª',
    categoryGroup: 'extensoes',
    intervals: [0, 4, 7, 9, 2],
    intervalLabels: ['R', '3', '5', '6', '9'],
    requiredSemitones: [0, 4, 9, 2],
    diatonicSteps: [0, 2, 4, 5, 1],
    explanation: 'Acorde tônico sofisticado sem sétima (R, 3, 5, 6, 9). Sonoridade cristalina e aberta muito usada em Bossa Nova, Jazz e Neo-Soul.',
  },
  '7': {
    id: '7',
    symbolSuffix: '7',
    namePt: 'Sétima Dominante',
    categoryGroup: 'setimas',
    intervals: [0, 4, 7, 10],
    intervalLabels: ['R', '3', '5', 'b7'],
    requiredSemitones: [0, 4, 10],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Tétrade dominante (R, 3, 5, b7). Contém o trítono entre 3ª e b7, criando forte impulso de resolução na tônica.',
  },
  maj7: {
    id: 'maj7',
    symbolSuffix: 'maj7',
    namePt: 'Sétima Maior',
    categoryGroup: 'setimas',
    intervals: [0, 4, 7, 11],
    intervalLabels: ['R', '3', '5', '7'],
    requiredSemitones: [0, 4, 11],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Tétrade de repouso sofisticado (R, 3, 5, 7M). Base harmônica do Jazz, Neo-Soul e Bossa Nova.',
  },
  m7: {
    id: 'm7',
    symbolSuffix: 'm7',
    namePt: 'Menor com Sétima',
    categoryGroup: 'setimas',
    intervals: [0, 3, 7, 10],
    intervalLabels: ['R', 'b3', '5', 'b7'],
    requiredSemitones: [0, 3, 10],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Tétrade menor versátil (R, b3, 5, b7). Essencial em cadências ii-V-I, Funk, Soul e Blues menor.',
  },
  dim7: {
    id: 'dim7',
    symbolSuffix: 'dim7',
    namePt: 'Diminuto com 7ª',
    categoryGroup: 'setimas',
    intervals: [0, 3, 6, 9],
    intervalLabels: ['R', 'b3', 'b5', 'bb7'],
    requiredSemitones: [0, 3, 6, 9],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Acorde simétrico de terças menores (R, b3, b5, bb7). Cada nota pode atuar como tônica ao mover 3 casas no braço.',
  },
  m7b5: {
    id: 'm7b5',
    symbolSuffix: 'm7(b5)',
    namePt: 'Meio-Diminuto',
    categoryGroup: 'setimas',
    intervals: [0, 3, 6, 10],
    intervalLabels: ['R', 'b3', 'b5', 'b7'],
    requiredSemitones: [0, 3, 6, 10],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Menor com 7ª e 5ª diminuta (R, b3, b5, b7). Acorde do VII grau maior e II grau das cadências menores.',
  },
  mMaj7: {
    id: 'mMaj7',
    symbolSuffix: 'm(maj7)',
    namePt: 'Menor com 7ª Maior',
    categoryGroup: 'setimas',
    intervals: [0, 3, 7, 11],
    intervalLabels: ['R', 'b3', '5', '7'],
    requiredSemitones: [0, 3, 11],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Tétrade menor dramática com sétima maior (R, b3, 5, 7M), típica do modo Menor Melódico e trilhas cinematográficas.',
  },
  add9: {
    id: 'add9',
    symbolSuffix: 'add9',
    namePt: 'Add9 (Nona Adicionada)',
    categoryGroup: 'nonas',
    intervals: [0, 4, 7, 2],
    intervalLabels: ['R', '3', '5', '9'],
    requiredSemitones: [0, 4, 2],
    diatonicSteps: [0, 2, 4, 1],
    explanation: 'Tríade maior com acréscimo direto da nona (9) sem a sétima. Sonoridade moderna e arejada para Pop e Rock.',
  },
  '9': {
    id: '9',
    symbolSuffix: '9',
    namePt: 'Dominante com 9ª',
    categoryGroup: 'nonas',
    intervals: [0, 4, 7, 10, 2],
    intervalLabels: ['R', '3', '5', 'b7', '9'],
    requiredSemitones: [0, 4, 10, 2],
    diatonicSteps: [0, 2, 4, 6, 1],
    explanation: 'Acorde dominante (R, 3, b7) enriquecido com nona maior (9). Muito presente em Funk, Blues e Soul.',
  },
  maj9: {
    id: 'maj9',
    symbolSuffix: 'maj9',
    namePt: 'Sétima Maior com 9ª',
    categoryGroup: 'nonas',
    intervals: [0, 4, 7, 11, 2],
    intervalLabels: ['R', '3', '5', '7', '9'],
    requiredSemitones: [0, 4, 11, 2],
    diatonicSteps: [0, 2, 4, 6, 1],
    explanation: 'Combina a suavidade da sétima maior (7M) com o brilho da nona (9).',
  },
  m9: {
    id: 'm9',
    symbolSuffix: 'm9',
    namePt: 'Menor com 9ª',
    categoryGroup: 'nonas',
    intervals: [0, 3, 7, 10, 2],
    intervalLabels: ['R', 'b3', '5', 'b7', '9'],
    requiredSemitones: [0, 3, 10, 2],
    diatonicSteps: [0, 2, 4, 6, 1],
    explanation: 'Acorde menor com 7ª e 9ª (R, b3, b7, 9). Profundidade harmônica característica de Jazz, R&B e Lo-Fi.',
  },
  '11': {
    id: '11',
    symbolSuffix: '11',
    namePt: 'Dominante com 11ª',
    categoryGroup: 'extensoes',
    intervals: [0, 7, 10, 2, 5],
    intervalLabels: ['R', '5', 'b7', '9', '11'],
    requiredSemitones: [0, 10, 5],
    diatonicSteps: [0, 4, 6, 1, 3],
    explanation: 'Acorde dominante suspenso estendido (R, b7, 9, 11) onde a 3ª costuma ser omitida para evitar choque com a 11ª.',
  },
  m11: {
    id: 'm11',
    symbolSuffix: 'm11',
    namePt: 'Menor com 11ª',
    categoryGroup: 'extensoes',
    intervals: [0, 3, 7, 10, 5],
    intervalLabels: ['R', 'b3', '5', 'b7', '11'],
    requiredSemitones: [0, 3, 10, 5],
    diatonicSteps: [0, 2, 4, 6, 3],
    explanation: 'Acorde menor com 7ª e 11ª justa (R, b3, b7, 11). Abertura moderna quartal muito usada em Fusion.',
  },
  maj11: {
    id: 'maj11',
    symbolSuffix: 'maj7(#11)',
    namePt: 'Maior 7M com #11 (Lídio)',
    categoryGroup: 'extensoes',
    intervals: [0, 4, 7, 11, 6],
    intervalLabels: ['R', '3', '5', '7', '#11'],
    requiredSemitones: [0, 4, 11, 6],
    diatonicSteps: [0, 2, 4, 6, 3],
    explanation: 'Acorde maior com 7M e 11ª aumentada (#11), cor harmônica do modo Lídio.',
  },
  '13': {
    id: '13',
    symbolSuffix: '13',
    namePt: 'Dominante com 13ª',
    categoryGroup: 'extensoes',
    intervals: [0, 4, 7, 10, 9],
    intervalLabels: ['R', '3', '5', 'b7', '13'],
    requiredSemitones: [0, 4, 10, 9],
    diatonicSteps: [0, 2, 4, 6, 5],
    explanation: 'Acorde dominante com 13ª (R, 3, b7, 13). Sonoridade cheia e sofisticada para Jazz, Samba e Blues.',
  },
  m13: {
    id: 'm13',
    symbolSuffix: 'm13',
    namePt: 'Menor com 13ª',
    categoryGroup: 'extensoes',
    intervals: [0, 3, 7, 10, 9],
    intervalLabels: ['R', 'b3', '5', 'b7', '13'],
    requiredSemitones: [0, 3, 10, 9],
    diatonicSteps: [0, 2, 4, 6, 5],
    explanation: 'Acorde menor com 7ª e 13ª maior (R, b3, b7, 13), expressão máxima da sonoridade Dórica.',
  },
  maj13: {
    id: 'maj13',
    symbolSuffix: 'maj13',
    namePt: 'Maior 7M com 13ª',
    categoryGroup: 'extensoes',
    intervals: [0, 4, 7, 11, 9],
    intervalLabels: ['R', '3', '5', '7', '13'],
    requiredSemitones: [0, 4, 11, 9],
    diatonicSteps: [0, 2, 4, 6, 5],
    explanation: 'Acorde maior com sétima maior e décima terceira (R, 3, 7M, 13), brilho amplo e consonante.',
  },
  '7b9': {
    id: '7b9',
    symbolSuffix: '7(b9)',
    namePt: 'Dominante 7(b9)',
    categoryGroup: 'alterados',
    intervals: [0, 4, 7, 10, 1],
    intervalLabels: ['R', '3', '5', 'b7', 'b9'],
    requiredSemitones: [0, 4, 10, 1],
    diatonicSteps: [0, 2, 4, 6, 1],
    explanation: 'Dominante alterado com nona menor (b9). Cria forte atração para resolver em acordes menores.',
  },
  '7#9': {
    id: '7#9',
    symbolSuffix: '7(#9)',
    namePt: 'Dominante 7(#9) (Hendrix)',
    categoryGroup: 'alterados',
    intervals: [0, 4, 7, 10, 3],
    intervalLabels: ['R', '3', '5', 'b7', '#9'],
    requiredSemitones: [0, 4, 10, 3],
    diatonicSteps: [0, 2, 4, 6, 1],
    explanation: 'Famoso "acorde Hendrix": combina terça maior (3) no grave com nona aumentada (#9) no agudo.',
  },
  '7#11': {
    id: '7#11',
    symbolSuffix: '7(#11)',
    namePt: 'Dominante 7(#11) (Lídio b7)',
    categoryGroup: 'alterados',
    intervals: [0, 4, 7, 10, 6],
    intervalLabels: ['R', '3', '5', 'b7', '#11'],
    requiredSemitones: [0, 4, 10, 6],
    diatonicSteps: [0, 2, 4, 6, 3],
    explanation: 'Dominante com 11ª aumentada (#11), som característico do modo Lídio Dominante.',
  },
  '7b13': {
    id: '7b13',
    symbolSuffix: '7(b13)',
    namePt: 'Dominante 7(b13)',
    categoryGroup: 'alterados',
    intervals: [0, 4, 10, 8],
    intervalLabels: ['R', '3', 'b7', 'b13'],
    requiredSemitones: [0, 4, 10, 8],
    diatonicSteps: [0, 2, 6, 5],
    explanation: 'Dominante com 13ª menor (b13), omitindo a 5ª justa para realçar a tensão melódica descendente.',
  },
  '7alt': {
    id: '7alt',
    symbolSuffix: '7alt',
    namePt: 'Dominante Alterado',
    categoryGroup: 'alterados',
    intervals: [0, 4, 10, 1, 3, 6, 8],
    intervalLabels: ['R', '3', 'b7', 'b9', '#9', 'b5', '#5'],
    requiredSemitones: [0, 4, 10],
    diatonicSteps: [0, 2, 6, 1, 1, 4, 4],
    explanation: 'Dominante com 5ª e 9ª alteradas (b9/#9 e b5/#5). Tensão máxima antes da resolução.',
  },
  '7#5': {
    id: '7#5',
    symbolSuffix: '7(#5)',
    namePt: 'Dominante com 5ª Aumentada',
    categoryGroup: 'alterados',
    intervals: [0, 4, 8, 10],
    intervalLabels: ['R', '3', '#5', 'b7'],
    requiredSemitones: [0, 4, 8, 10],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Dominante com quinta aumentada (#5), gerando sonoridade de escala de tons inteiros.',
  },
  '7b5': {
    id: '7b5',
    symbolSuffix: '7(b5)',
    namePt: 'Dominante com 5ª Diminuta',
    categoryGroup: 'alterados',
    intervals: [0, 4, 6, 10],
    intervalLabels: ['R', '3', 'b5', 'b7'],
    requiredSemitones: [0, 4, 6, 10],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Dominante com quinta diminuta (b5), comum em substituições de trítono (SubV7).',
  },
  'maj7#5': {
    id: 'maj7#5',
    symbolSuffix: 'maj7(#5)',
    namePt: 'Maior 7M com 5ª Aumentada',
    categoryGroup: 'alterados',
    intervals: [0, 4, 8, 11],
    intervalLabels: ['R', '3', '#5', '7'],
    requiredSemitones: [0, 4, 8, 11],
    diatonicSteps: [0, 2, 4, 6],
    explanation: 'Acorde maior com sétima maior e quinta aumentada (#5), oriundo do III grau da escala menor melódica.',
  },
};

export const GUITAR_FAMILY_LIST: GuitarChordFormulaDef[] = Object.values(GUITAR_CHORD_FORMULAS);

/**
 * Busca estrita de fórmula: NUNCA faz fallback silencioso para acorde maior.
 */
export function getGuitarChordFormula(familyId: string): GuitarChordFormulaDef | null {
  if (Object.prototype.hasOwnProperty.call(GUITAR_CHORD_FORMULAS, familyId)) {
    return GUITAR_CHORD_FORMULAS[familyId as GuitarChordFamilyId];
  }
  return null;
}

/**
 * Soletra teoricamente as notas de uma fórmula a partir da fundamental.
 */
export function spellChordNotes(rootDef: GuitarRootDef, formula: GuitarChordFormulaDef): {
  notes: string[];
  notesPt: string[];
} {
  const displayRoot = rootDef.preferFlat && rootDef.enharmonic ? rootDef.enharmonic : rootDef.cipher;
  const rootLetter = displayRoot.charAt(0);
  const rootLetterIdx = LETTERS.indexOf(rootLetter);

  const notes = formula.intervals.map((semitoneOffset, idx) => {
    const step = formula.diatonicSteps[idx] ?? 0;
    const targetLetter = LETTERS[(rootLetterIdx + step) % 7];
    const naturalSemi = NATURAL_SEMITONES[targetLetter];
    const targetSemi = (rootDef.semitone + semitoneOffset) % 12;
    const diff = (targetSemi - naturalSemi + 12) % 12;

    if (diff === 0) return targetLetter;
    if (diff === 1) return `${targetLetter}#`;
    if (diff === 11) return `${targetLetter}b`;
    if (diff === 2) return `${targetLetter}##`;
    if (diff === 10) return `${targetLetter}bb`;
    return rootDef.preferFlat ? CHROMATIC_FLATS[targetSemi] : CHROMATIC_SHARPS[targetSemi];
  });

  const notesPt = notes.map((n) => NOTE_PT_MAP[n] || NOTE_PT_MAP[CHROMATIC_SHARPS[noteNameToSemitone(n)]] || n);
  return { notes, notesPt };
}

export function resolveGuitarNoteAtFret(
  stringIndex: number,
  fret: number,
  tuningId: GuitarTuningId = 'standard',
  preferFlat = false
) {
  const tuning = GUITAR_TUNINGS[tuningId];
  const openNote = tuning.notes[stringIndex];
  const openMidi = noteWithOctaveToMidi(openNote);
  const midi = openMidi + fret;
  return midiToGuitarNote(midi, preferFlat);
}

function getIntervalLabelForSemitone(semitoneFromRoot: number, formula: GuitarChordFormulaDef): string {
  const idx = formula.intervals.findIndex((i) => (i % 12) === (semitoneFromRoot % 12));
  if (idx !== -1) {
    return formula.intervalLabels[idx];
  }
  const fallbackLabels: Record<number, string> = {
    0: 'R', 1: 'b9', 2: '9', 3: 'b3', 4: '3', 5: '11',
    6: 'b5', 7: '5', 8: '#5', 9: '6', 10: 'b7', 11: '7',
  };
  return fallbackLabels[semitoneFromRoot % 12] || '?';
}

function computeInversionLabel(bassSemitone: number, rootSemitone: number, formula: GuitarChordFormulaDef): string {
  const diff = (bassSemitone - rootSemitone + 12) % 12;
  if (diff === 0) return 'Fundamental';
  const intervalLabel = getIntervalLabelForSemitone(diff, formula);
  if (intervalLabel === '3' || intervalLabel === 'b3') return '1ª Inversão';
  if (intervalLabel === '5' || intervalLabel === 'b5' || intervalLabel === '#5') return '2ª Inversão';
  if (intervalLabel === '7' || intervalLabel === 'b7' || intervalLabel === 'bb7' || intervalLabel === '6') return '3ª Inversão';
  return `Baixo na ${intervalLabel}`;
}

function computeRegion(baseFret: number, frets: number[]): GuitarNeckRegion {
  const positive = frets.filter((f) => f > 0);
  const minFret = positive.length > 0 ? Math.min(...positive) : baseFret;
  if (minFret <= 4 && frets.some((f) => f === 0)) return 'aberta';
  if (minFret <= 4) return 'aberta';
  if (minFret <= 9) return 'media';
  return 'aguda';
}

function computeStringGroup(frets: number[]): GuitarStringGroup {
  const active = frets.map((f, i) => (f >= 0 ? i : -1)).filter((i) => i !== -1);
  const key = active.join(',');
  if (key === '3,4,5') return '1-2-3';
  if (key === '2,3,4') return '2-3-4';
  if (key === '1,2,3') return '3-4-5';
  if (key === '0,1,2') return '4-5-6';
  if (active.length >= 5) return 'full';
  return 'mixed';
}

function detectBarre(
  frets: readonly number[],
  fingers: readonly number[],
  baseFret: number
): { fret: number; fromString: number; toString: number } | undefined {
  const indexStrings: number[] = [];
  let barreFret = -1;
  frets.forEach((f, idx) => {
    if (f > 0 && fingers[idx] === 1) {
      if (barreFret === -1 || f === barreFret) {
        barreFret = f;
        indexStrings.push(idx);
      }
    }
  });

  if (indexStrings.length >= 2 && barreFret >= baseFret) {
    // Verifica se todas as cordas entre a primeira e a última com dedo 1 têm casa >= barreFret
    const minIdx = Math.min(...indexStrings);
    const maxIdx = Math.max(...indexStrings);
    const validSpan = frets.slice(minIdx, maxIdx + 1).every((f) => f >= barreFret);
    if (validSpan) {
      return {
        fret: barreFret,
        fromString: 6 - minIdx,
        toString: 6 - maxIdx,
      };
    }
  }
  return undefined;
}

export interface GuitarValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateGuitarChordPosition(position: GuitarChordPosition): GuitarValidationResult {
  const errors: string[] = [];

  if (!Array.isArray(position.frets) || position.frets.length !== 6) {
    errors.push('O shape deve possuir exatamente 6 cordas.');
    return { valid: false, errors };
  }

  const formula = getGuitarChordFormula(position.familyId);
  if (!formula) {
    errors.push(`Fórmula de acorde desconhecida: ${position.familyId}`);
    return { valid: false, errors };
  }

  const rootDef = TWELVE_GUITAR_ROOTS.find((r) => r.cipher === position.root || r.enharmonic === position.root);
  if (!rootDef) {
    errors.push(`Nota fundamental inválida: ${position.root}`);
    return { valid: false, errors };
  }

  const positiveFrets = position.frets.filter((f) => f > 0);
  const hasOpen = position.frets.some((f) => f === 0);

  if (position.frets.some((f) => f < -1 || f > 17)) {
    errors.push(`Casas fora do intervalo suportado (0..17): ${position.frets.join(',')}`);
  }

  if (positiveFrets.length > 0) {
    const minF = Math.min(...positiveFrets);
    const maxF = Math.max(...positiveFrets);
    if (maxF - minF > 4) {
      errors.push(`Abertura física excessiva (${maxF - minF} casas): ${position.frets.join(',')}`);
    }
    if (hasOpen && maxF > 4) {
      errors.push(`Corda solta combinada com casa distante (${maxF}ª): ${position.frets.join(',')}`);
    }
    if (maxF - position.baseFret > 4) {
      errors.push(`Posição excede janela de 5 casas a partir de baseFret=${position.baseFret}`);
    }
  }

  // Verificar dedos
  for (let i = 0; i < 6; i++) {
    const f = position.frets[i];
    const finger = position.fingers[i];
    if (f <= 0 && finger !== 0) {
      errors.push(`Corda ${6 - i} sem pressão (casa ${f}) não deve ter dedo atribuído (${finger}).`);
    }
    if (f > 0 && (finger < 1 || finger > 4)) {
      errors.push(`Corda ${6 - i} pressionada (casa ${f}) precisa de dedo válido (1..4).`);
    }
  }

  // Verificar notas produzidas na afinação real
  const allowedSemitones = new Set(formula.intervals.map((iv) => (rootDef.semitone + iv) % 12));
  const playedSemitones = new Set<number>();

  for (let s = 0; s < 6; s++) {
    const f = position.frets[s];
    if (f === -1) continue;
    const resolved = resolveGuitarNoteAtFret(s, f, position.tuningId, rootDef.preferFlat);
    playedSemitones.add(resolved.semitone);
    if (!allowedSemitones.has(resolved.semitone)) {
      errors.push(
        `Nota inválida na ${6 - s}ª corda casa ${f}: ${resolved.note} não pertence ao acorde ${position.symbol}.`
      );
    }
  }

  if (playedSemitones.size === 0) {
    errors.push('Nenhuma corda soa neste acorde.');
  }

  const required = formula.requiredSemitones || formula.intervals;
  for (const reqIv of required) {
    const targetSemi = (rootDef.semitone + reqIv) % 12;
    if (!playedSemitones.has(targetSemi)) {
      // Exceção: para 7alt, exige apenas R, 3, b7 e pelo menos 1 tensão alterada
      if (formula.id === '7alt' && reqIv > 10) continue;
      errors.push(
        `Acorde ${position.symbol} [${position.frets.join(',')}] não contém o intervalo obrigatório (${reqIv} semitons).`
      );
    }
  }

  if (formula.id === '7alt') {
    const alteredSet = [1, 3, 6, 8].map((iv) => (rootDef.semitone + iv) % 12);
    if (!alteredSet.some((semi) => playedSemitones.has(semi))) {
      errors.push(`Acorde 7alt deve conter pelo menos uma tensão alterada (b9, #9, b5 ou #5).`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function buildPositionFromFrets(params: {
  rootDef: GuitarRootDef;
  formula: GuitarChordFormulaDef;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  cagedForm?: GuitarCagedForm | null;
  voicingType: GuitarVoicingType;
  difficulty: GuitarDifficulty;
  tuningId: GuitarTuningId;
  tips?: string;
}): GuitarChordPosition | null {
  const {
    rootDef,
    formula,
    frets,
    fingers,
    cagedForm = null,
    voicingType,
    difficulty,
    tuningId,
    tips,
  } = params;

  const positiveFrets = frets.filter((f) => f > 0);
  const minFret = positiveFrets.length > 0 ? Math.min(...positiveFrets) : 1;
  const maxFret = positiveFrets.length > 0 ? Math.max(...positiveFrets) : 1;
  const hasOpen = frets.some((f) => f === 0);
  const baseFret = hasOpen && maxFret <= 4 ? 1 : maxFret <= 4 ? 1 : minFret;

  const displayRoot = rootDef.preferFlat && rootDef.enharmonic ? rootDef.enharmonic : rootDef.cipher;
  const symbol = `${displayRoot}${formula.symbolSuffix}`;
  const { notes, notesPt } = spellChordNotes(rootDef, formula);

  const stringNotes: GuitarStringNote[] = [];
  const notesPlayed: string[] = [];
  let bassNote = '';
  let bassSemitone = -1;

  for (let s = 0; s < 6; s++) {
    const f = frets[s];
    if (f === -1) continue;
    const resolved = resolveGuitarNoteAtFret(s, f, tuningId, rootDef.preferFlat);
    const diff = (resolved.semitone - rootDef.semitone + 12) % 12;
    const interval = getIntervalLabelForSemitone(diff, formula);
    const isRoot = diff === 0;

    if (!bassNote) {
      bassNote = resolved.note;
      bassSemitone = resolved.semitone;
    }
    notesPlayed.push(`${resolved.note}${resolved.octave}`);

    stringNotes.push({
      stringIndex: s,
      stringNumber: 6 - s,
      fret: f,
      finger: fingers[s],
      note: resolved.note,
      notePt: resolved.notePt,
      octave: resolved.octave,
      midi: resolved.midi,
      frequencyHz: resolved.frequencyHz,
      interval,
      isRoot,
    });
  }

  if (!bassNote) return null;

  const inversion = computeInversionLabel(bassSemitone, rootDef.semitone, formula);
  const region = computeRegion(baseFret, frets);
  const stringGroup = computeStringGroup(frets);
  const barre = detectBarre(frets, fingers, baseFret);

  const pos: GuitarChordPosition = {
    id: `${symbol}_${tuningId}_${voicingType}_${frets.join('_')}`,
    symbol,
    namePt: `${rootDef.pt} ${formula.namePt}`,
    root: displayRoot,
    rootEnharmonic: rootDef.enharmonic ? (displayRoot === rootDef.cipher ? rootDef.enharmonic : rootDef.cipher) : undefined,
    familyId: formula.id,
    categoryGroup: formula.categoryGroup,
    tuningId,
    frets,
    fingers,
    baseFret,
    barre,
    cagedForm,
    voicingType,
    stringGroup,
    region,
    difficulty,
    inversion,
    bassNote,
    formulaIntervals: formula.intervals,
    formulaLabels: formula.intervalLabels,
    notes,
    notesPt,
    notesPlayed,
    stringNotes,
    harmonicExplanation: formula.explanation,
    tips:
      tips ||
      `Região ${region === 'aberta' ? 'Aberta (casas 0–4)' : region === 'media' ? 'Média (casas 5–9)' : 'Aguda (casas 10–17)'}. Baixo em ${bassNote} (${inversion}).`,
  };

  const validation = validateGuitarChordPosition(pos);
  return validation.valid ? pos : null;
}

// =========================================================================
// TEMPLATES MÓVEIS CAGED, PESTANAS, DROP 2, DROP 3, SHELL VOICINGS
// =========================================================================
interface MovableTemplate {
  familyId: GuitarChordFamilyId;
  rootStringIdx: number; // 0 = 6ª corda, 1 = 5ª corda, 2 = 4ª corda
  baseOffsets: [number, number, number, number, number, number]; // -1 = X, >=0 = offset em relação à casa da tônica
  fingers: [number, number, number, number, number, number];
  cagedForm: GuitarCagedForm | null;
  voicingType: GuitarVoicingType;
  difficulty: GuitarDifficulty;
  allowOpenAtZero?: boolean; // se pode usar cordas soltas quando shift === 0
  tips?: string;
}

// Em cada template, o offset 0 na `rootStringIdx` corresponde à casa da fundamental (exceto formas C/G onde o dedo na corda da tônica está acima do nut do shape)
const MOVABLE_TEMPLATES: MovableTemplate[] = [
  // ---- MAIOR (CAGED completo) ----
  { familyId: 'major', rootStringIdx: 0, baseOffsets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma E móvel (tônica na 6ª corda). Pestana completa com o indicador.' },
  { familyId: 'major', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 2, 2, 0], fingers: [0, 1, 2, 3, 4, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma A móvel (tônica na 5ª corda). Abafe a 6ª corda.' },
  { familyId: 'major', rootStringIdx: 1, baseOffsets: [-1, 3, 2, 0, 1, 0], fingers: [0, 4, 3, 1, 2, 1], cagedForm: 'C', voicingType: 'caged', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma C móvel (tônica no dedo 4 na 5ª corda).' },
  { familyId: 'major', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 1, 2, 4, 3], cagedForm: 'D', voicingType: 'caged', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma D móvel (tônica na 4ª corda).' },
  { familyId: 'major', rootStringIdx: 0, baseOffsets: [3, 2, 0, 0, 0, 3], fingers: [3, 2, 1, 1, 1, 4], cagedForm: 'G', voicingType: 'caged', difficulty: 'avancado', allowOpenAtZero: true, tips: 'Forma G móvel com pestana parcial nas cordas centrais.' },

  // ---- MENOR (CAGED completo) ----
  { familyId: 'minor', rootStringIdx: 0, baseOffsets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma Em móvel com tônica na 6ª corda.' },
  { familyId: 'minor', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 2, 1, 0], fingers: [0, 1, 3, 4, 2, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma Am móvel com tônica na 5ª corda.' },
  { familyId: 'minor', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 1, 2, 4, 1], cagedForm: 'D', voicingType: 'caged', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Forma Dm móvel nas 4 cordas agudas.' },
  { familyId: 'minor', rootStringIdx: 1, baseOffsets: [-1, 3, 1, 0, 1, -1], fingers: [0, 4, 2, 1, 1, 0], cagedForm: 'C', voicingType: 'caged', difficulty: 'avancado', allowOpenAtZero: true, tips: 'Forma Cm móvel com fundamental na 5ª corda (dedo 4).' },
  { familyId: 'minor', rootStringIdx: 0, baseOffsets: [3, 1, 0, 0, -1, 3], fingers: [3, 2, 1, 1, 0, 4], cagedForm: 'G', voicingType: 'caged', difficulty: 'avancado', allowOpenAtZero: true, tips: 'Forma Gm móvel com tônica na 6ª e 1ª cordas.' },

  // ---- DIMINUTO & AUMENTADO ----
  { familyId: 'dim', rootStringIdx: 1, baseOffsets: [-1, 0, 1, 2, 1, -1], fingers: [0, 1, 2, 4, 3, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: 'dim', rootStringIdx: 0, baseOffsets: [0, 1, 2, 0, -1, -1], fingers: [1, 2, 4, 1, 0, 0], cagedForm: 'E', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: 'aug', rootStringIdx: 0, baseOffsets: [0, 3, 2, 1, 1, -1], fingers: [1, 4, 3, 1, 2, 0], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado' },
  { familyId: 'aug', rootStringIdx: 1, baseOffsets: [-1, 0, 3, 2, 2, -1], fingers: [0, 1, 4, 2, 3, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'intermediario' },

  // ---- SUSPENSOS ----
  { familyId: 'sus2', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 2, 0, 0], fingers: [0, 1, 3, 4, 1, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'sus2', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 1, 3, 4, 1], cagedForm: 'D', voicingType: 'movable', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'sus4', rootStringIdx: 0, baseOffsets: [0, 2, 2, 2, 0, 0], fingers: [1, 2, 3, 4, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'sus4', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 2, 3, 0], fingers: [0, 1, 2, 3, 4, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'sus4', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 1, 2, 3, 4], cagedForm: 'D', voicingType: 'movable', difficulty: 'intermediario', allowOpenAtZero: true },

  // ---- SEXTAS ----
  { familyId: '6', rootStringIdx: 0, baseOffsets: [0, -1, -1, 1, 2, 0], fingers: [1, 0, 0, 2, 3, 1], cagedForm: 'E', voicingType: 'movable', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '6', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 2, 2, 2], fingers: [0, 1, 2, 2, 2, 2], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '6', rootStringIdx: 0, baseOffsets: [2, -1, 1, 1, 2, -1], fingers: [3, 0, 1, 1, 4, 0], cagedForm: 'G', voicingType: 'drop3', difficulty: 'avancado' },
  { familyId: 'm6', rootStringIdx: 0, baseOffsets: [0, 2, 2, 0, 2, 0], fingers: [1, 2, 3, 1, 4, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: 'm6', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 2, 1, 2], fingers: [0, 1, 2, 3, 1, 4], cagedForm: 'A', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: 'm6', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 2, 2, -1], fingers: [0, 2, 1, 3, 4, 0], cagedForm: 'C', voicingType: 'drop2', difficulty: 'avancado' },

  // ---- SÉTIMAS ----
  { familyId: '7', rootStringIdx: 0, baseOffsets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '7', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 0, 2, 0], fingers: [0, 1, 3, 1, 4, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '7', rootStringIdx: 1, baseOffsets: [-1, 3, 2, 3, 1, -1], fingers: [0, 3, 2, 4, 1, 0], cagedForm: 'C', voicingType: 'caged', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '7', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 1, 3, 2, 4], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '7', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, -1, -1], fingers: [1, 0, 2, 3, 0, 0], cagedForm: 'E', voicingType: 'shell', difficulty: 'iniciante', tips: 'Shell Voicing (R - b7 - 3) na 6ª, 4ª e 3ª cordas.' },
  { familyId: '7', rootStringIdx: 0, baseOffsets: [2, -1, 2, 3, 2, -1], fingers: [1, 0, 2, 4, 3, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'avancado', tips: 'Voicing Drop 3 clássico para Jazz/Blues.' },

  { familyId: 'maj7', rootStringIdx: 0, baseOffsets: [0, -1, 1, 1, 0, -1], fingers: [1, 0, 3, 4, 2, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario', allowOpenAtZero: true, tips: 'Drop 3 (R - 7 - 3 - 5) muito ergonômico.' },
  { familyId: 'maj7', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 1, 2, 0], fingers: [0, 1, 3, 2, 4, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'maj7', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 1, 2, 3, 4], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'maj7', rootStringIdx: 1, baseOffsets: [-1, 1, 0, 2, -1, -1], fingers: [0, 2, 1, 3, 0, 0], cagedForm: 'C', voicingType: 'shell', difficulty: 'iniciante', tips: 'Shell Voicing (R - 3 - 7) nas cordas 5-4-3.' },

  { familyId: 'm7', rootStringIdx: 0, baseOffsets: [0, 2, 0, 0, 0, 0], fingers: [1, 3, 1, 1, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'm7', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 0, 1, 0], fingers: [0, 1, 3, 1, 2, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'm7', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 1, 3, 2, 2], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'm7', rootStringIdx: 0, baseOffsets: [1, -1, 1, 1, -1, -1], fingers: [1, 0, 2, 3, 0, 0], cagedForm: 'E', voicingType: 'shell', difficulty: 'iniciante', tips: 'Shell Voicing m7 na 6ª, 4ª e 3ª cordas.' },
  { familyId: 'm7', rootStringIdx: 0, baseOffsets: [2, -1, 2, 2, 2, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },

  { familyId: 'dim7', rootStringIdx: 0, baseOffsets: [1, -1, 0, 1, 0, -1], fingers: [2, 0, 1, 3, 1, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: 'dim7', rootStringIdx: 1, baseOffsets: [-1, 0, 1, -1, 1, -1], fingers: [0, 1, 2, 0, 3, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: 'dim7', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 1, 0, 1], fingers: [0, 0, 1, 3, 2, 4], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },

  { familyId: 'm7b5', rootStringIdx: 0, baseOffsets: [1, -1, 1, 1, 0, -1], fingers: [2, 0, 3, 4, 1, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: 'm7b5', rootStringIdx: 1, baseOffsets: [-1, 0, 1, 0, 1, -1], fingers: [0, 1, 3, 2, 4, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'm7b5', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 1, 1, 1], fingers: [0, 0, 1, 2, 3, 4], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },

  { familyId: 'mMaj7', rootStringIdx: 0, baseOffsets: [0, 2, 1, 0, 0, 0], fingers: [1, 3, 2, 1, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: 'mMaj7', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 1, 1, 0], fingers: [0, 1, 4, 2, 3, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: 'mMaj7', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 2, 1], fingers: [0, 0, 1, 3, 4, 2], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },

  // ---- NONAS (add9, 9, maj9, m9) ----
  { familyId: 'add9', rootStringIdx: 1, baseOffsets: [-1, 3, 2, 0, 3, 0], fingers: [0, 3, 2, 1, 4, 1], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: 'add9', rootStringIdx: 0, baseOffsets: [0, 2, 4, 1, 0, 0], fingers: [1, 2, 4, 1, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: 'add9', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 4, 2, 0], fingers: [0, 1, 2, 4, 3, 1], cagedForm: 'A', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: '9', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 2, 2, 2], fingers: [0, 2, 1, 3, 3, 3], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: '9', rootStringIdx: 0, baseOffsets: [0, 2, 0, 1, 0, 2], fingers: [1, 3, 1, 2, 1, 4], cagedForm: 'E', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: 'maj9', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 3, 2, -1], fingers: [0, 2, 1, 4, 3, 0], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: 'maj9', rootStringIdx: 0, baseOffsets: [0, -1, 1, 1, 0, 2], fingers: [1, 0, 2, 3, 1, 4], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: 'm9', rootStringIdx: 1, baseOffsets: [-1, 2, 0, 2, 2, -1], fingers: [0, 2, 1, 3, 4, 0], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: 'm9', rootStringIdx: 0, baseOffsets: [0, 2, 0, 0, 0, 2], fingers: [1, 2, 1, 1, 1, 4], cagedForm: 'E', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },

  // ---- EXTENSÕES 11 e 13 ----
  { familyId: '11', rootStringIdx: 0, baseOffsets: [2, -1, 2, 1, 0, 0], fingers: [3, 0, 4, 2, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },
  { familyId: '11', rootStringIdx: 1, baseOffsets: [-1, 0, 0, 0, 0, -1], fingers: [0, 1, 1, 1, 1, 0], cagedForm: 'A', voicingType: 'barre', difficulty: 'iniciante', allowOpenAtZero: true },
  { familyId: '11', rootStringIdx: 1, baseOffsets: [-1, 0, 0, 0, 0, 0], fingers: [0, 1, 1, 1, 1, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },

  { familyId: 'm11', rootStringIdx: 0, baseOffsets: [2, -1, 2, 2, 0, 0], fingers: [2, 0, 3, 4, 1, 1], cagedForm: 'E', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: 'm11', rootStringIdx: 1, baseOffsets: [-1, 0, 0, 0, 1, 0], fingers: [0, 1, 1, 1, 2, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true },

  { familyId: 'maj11', rootStringIdx: 0, baseOffsets: [1, -1, 2, 2, 0, -1], fingers: [2, 0, 3, 4, 1, 0], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: 'maj11', rootStringIdx: 1, baseOffsets: [-1, 0, 1, 1, 2, -1], fingers: [0, 1, 2, 3, 4, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: '13', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, 3, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: '13', rootStringIdx: 1, baseOffsets: [-1, 1, 0, 1, 3, 3], fingers: [0, 2, 1, 2, 3, 4], cagedForm: 'C', voicingType: 'movable', difficulty: 'avancado' },

  { familyId: 'm13', rootStringIdx: 0, baseOffsets: [1, -1, 1, 1, 3, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: 'm13', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 0, 1, 2], fingers: [0, 1, 3, 1, 2, 4], cagedForm: 'A', voicingType: 'barre', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: 'maj13', rootStringIdx: 0, baseOffsets: [1, -1, 2, 2, 3, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'avancado' },
  { familyId: 'maj13', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 1, 2, 2], fingers: [0, 1, 3, 2, 4, 4], cagedForm: 'A', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  // ---- ALTERADOS (7b9, 7#9, 7#11, 7b13, 7alt, 7#5, 7b5, maj7#5) ----
  { familyId: '7b9', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 2, 1, -1], fingers: [0, 2, 1, 3, 1, 0], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario' },
  { familyId: '7b9', rootStringIdx: 0, baseOffsets: [0, -1, 0, 1, 0, 1], fingers: [1, 0, 1, 2, 1, 3], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: '7#9', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 2, 3, -1], fingers: [0, 2, 1, 3, 4, 0], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario', tips: 'Shape clássico "Purple Haze" (Hendrix).' },
  { familyId: '7#9', rootStringIdx: 0, baseOffsets: [0, -1, 0, 1, 0, 3], fingers: [1, 0, 1, 2, 1, 4], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: '7#11', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, 0, -1], fingers: [2, 0, 3, 4, 1, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'avancado' },
  { familyId: '7#11', rootStringIdx: 1, baseOffsets: [-1, 0, 1, 0, 2, -1], fingers: [0, 1, 2, 1, 4, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: '7b13', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, 2, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: '7b13', rootStringIdx: 1, baseOffsets: [-1, 0, -1, 0, 2, 1], fingers: [0, 1, 0, 2, 4, 3], cagedForm: 'A', voicingType: 'drop2', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: '7alt', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, 2, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado' },
  { familyId: '7alt', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 2, 3, 3], fingers: [0, 2, 1, 3, 4, 4], cagedForm: 'C', voicingType: 'movable', difficulty: 'avancado' },

  { familyId: '7#5', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, 2, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: '7#5', rootStringIdx: 1, baseOffsets: [-1, 0, -1, 0, 2, 1], fingers: [0, 1, 0, 2, 4, 3], cagedForm: 'A', voicingType: 'drop2', difficulty: 'avancado', allowOpenAtZero: true },
  { familyId: '7#5', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 3, 1, 2], fingers: [0, 0, 1, 4, 2, 3], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },

  { familyId: '7b5', rootStringIdx: 0, baseOffsets: [1, -1, 1, 2, 0, -1], fingers: [2, 0, 3, 4, 1, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'intermediario' },
  { familyId: '7b5', rootStringIdx: 1, baseOffsets: [-1, 0, 1, 0, 2, -1], fingers: [0, 1, 3, 2, 4, 0], cagedForm: 'A', voicingType: 'drop2', difficulty: 'avancado', allowOpenAtZero: true },

  { familyId: 'maj7#5', rootStringIdx: 0, baseOffsets: [1, -1, 2, 2, 2, -1], fingers: [1, 0, 2, 3, 4, 0], cagedForm: 'E', voicingType: 'drop3', difficulty: 'avancado' },
  { familyId: 'maj7#5', rootStringIdx: 1, baseOffsets: [-1, 0, 3, 1, 2, -1], fingers: [0, 1, 4, 2, 3, 0], cagedForm: 'A', voicingType: 'movable', difficulty: 'avancado' },

  // ---- 7sus4 & 6/9 ----
  { familyId: '7sus4', rootStringIdx: 0, baseOffsets: [0, 2, 0, 2, 0, 0], fingers: [1, 3, 1, 4, 1, 1], cagedForm: 'E', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true, tips: '7sus4 forma E com tônica na 6ª corda.' },
  { familyId: '7sus4', rootStringIdx: 1, baseOffsets: [-1, 0, 2, 0, 3, 0], fingers: [0, 1, 3, 1, 4, 1], cagedForm: 'A', voicingType: 'barre', difficulty: 'intermediario', allowOpenAtZero: true, tips: '7sus4 forma A com tônica na 5ª corda.' },
  { familyId: '7sus4', rootStringIdx: 2, baseOffsets: [-1, -1, 0, 2, 1, 3], fingers: [0, 0, 1, 3, 2, 4], cagedForm: 'D', voicingType: 'drop2', difficulty: 'intermediario', allowOpenAtZero: true },

  { familyId: '6/9', rootStringIdx: 1, baseOffsets: [-1, 2, 1, 1, 2, 2], fingers: [0, 2, 1, 1, 3, 4], cagedForm: 'C', voicingType: 'movable', difficulty: 'intermediario', tips: 'Voicing clássico de 6/9 (Bossa Nova / Jazz) com fundamental na 5ª corda.' },
  { familyId: '6/9', rootStringIdx: 0, baseOffsets: [1, 0, 0, 0, 1, 1], fingers: [2, 1, 1, 1, 3, 4], cagedForm: 'E', voicingType: 'movable', difficulty: 'avancado', allowOpenAtZero: true, tips: '6/9 compacto com tônica na 6ª corda.' },
];

// =========================================================================
// POSIÇÕES ABERTAS AUTÊNTICAS (CASAS 0–4)
// =========================================================================
interface OpenShapeTemplate {
  rootCipher: string;
  familyId: GuitarChordFamilyId;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  cagedForm: GuitarCagedForm | null;
  tips?: string;
}

const OPEN_SHAPES: OpenShapeTemplate[] = [
  // C
  { rootCipher: 'C', familyId: 'major', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], cagedForm: 'C' },
  { rootCipher: 'C', familyId: 'maj7', frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], cagedForm: 'C' },
  { rootCipher: 'C', familyId: '7', frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], cagedForm: 'C' },
  { rootCipher: 'C', familyId: 'add9', frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], cagedForm: 'C' },
  { rootCipher: 'C', familyId: 'sus2', frets: [-1, 3, 0, 0, 1, 3], fingers: [0, 2, 0, 0, 1, 4], cagedForm: 'C' },
  { rootCipher: 'C', familyId: '6', frets: [-1, 3, 2, 2, 1, 0], fingers: [0, 4, 2, 3, 1, 0], cagedForm: 'C' },
  { rootCipher: 'C', familyId: '9', frets: [-1, 3, 2, 3, 3, -1], fingers: [0, 2, 1, 3, 4, 0], cagedForm: 'C' },
  { rootCipher: 'C', familyId: '6/9', frets: [-1, 3, 2, 2, 3, 0], fingers: [0, 2, 1, 1, 3, 0], cagedForm: 'C' },

  // D
  { rootCipher: 'D', familyId: 'major', frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'minor', frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], cagedForm: 'D' },
  { rootCipher: 'D', familyId: '7', frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'maj7', frets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 1, 1], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'm7', frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'sus2', frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'sus4', frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'add9', frets: [-1, 0, 4, 2, 3, 0], fingers: [0, 0, 3, 1, 2, 0], cagedForm: 'D' },
  { rootCipher: 'D', familyId: '6', frets: [-1, -1, 0, 2, 0, 2], fingers: [0, 0, 0, 1, 0, 2], cagedForm: 'D' },
  { rootCipher: 'D', familyId: 'm6', frets: [-1, -1, 0, 2, 0, 1], fingers: [0, 0, 0, 2, 0, 1], cagedForm: 'D' },

  // E
  { rootCipher: 'E', familyId: 'major', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: 'minor', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: '7', frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: 'maj7', frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: 'm7', frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: 'sus4', frets: [0, 2, 2, 2, 0, 0], fingers: [0, 1, 2, 3, 0, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: '6', frets: [0, 2, 2, 1, 2, 0], fingers: [0, 2, 3, 1, 4, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: 'm6', frets: [0, 2, 2, 0, 2, 0], fingers: [0, 1, 2, 0, 3, 0], cagedForm: 'E' },
  { rootCipher: 'E', familyId: '6/9', frets: [0, 2, 2, 1, 2, 2], fingers: [0, 2, 2, 1, 3, 4], cagedForm: 'E' },
  { rootCipher: 'E', familyId: '9', frets: [0, 2, 0, 1, 0, 2], fingers: [0, 2, 0, 1, 0, 3], cagedForm: 'E' },
  { rootCipher: 'E', familyId: 'm9', frets: [0, 2, 0, 0, 0, 2], fingers: [0, 1, 0, 0, 0, 2], cagedForm: 'E' },
  { rootCipher: 'E', familyId: '7#9', frets: [0, 2, 0, 1, 0, 3], fingers: [0, 2, 0, 1, 0, 4], cagedForm: 'E' },

  // F
  { rootCipher: 'F', familyId: 'maj7', frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], cagedForm: 'C' },

  // G
  { rootCipher: 'G', familyId: 'major', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], cagedForm: 'G' },
  { rootCipher: 'G', familyId: 'major', frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], cagedForm: 'G' },
  { rootCipher: 'G', familyId: '7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], cagedForm: 'G' },
  { rootCipher: 'G', familyId: 'maj7', frets: [3, 2, 0, 0, 0, 2], fingers: [3, 1, 0, 0, 0, 2], cagedForm: 'G' },
  { rootCipher: 'G', familyId: '6', frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0], cagedForm: 'G' },
  { rootCipher: 'G', familyId: '6/9', frets: [3, 2, 0, 2, 0, 0], fingers: [3, 1, 0, 2, 0, 0], cagedForm: 'G' },
  { rootCipher: 'G', familyId: 'add9', frets: [3, 0, 0, 0, 0, 3], fingers: [2, 0, 0, 0, 0, 3], cagedForm: 'G' },
  { rootCipher: 'G', familyId: 'sus4', frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], cagedForm: 'G' },
  { rootCipher: 'G', familyId: '7sus4', frets: [3, 3, 0, 0, 1, 1], fingers: [2, 3, 0, 0, 1, 1], cagedForm: 'G' },

  // A
  { rootCipher: 'A', familyId: 'major', frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'minor', frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: '7', frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'maj7', frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'm7', frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'sus2', frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'sus4', frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], cagedForm: 'A' },
  { rootCipher: 'A', familyId: '6', frets: [-1, 0, 2, 2, 2, 2], fingers: [0, 0, 1, 1, 1, 1], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'm6', frets: [-1, 0, 2, 2, 1, 2], fingers: [0, 0, 2, 3, 1, 4], cagedForm: 'A' },
  { rootCipher: 'A', familyId: '6/9', frets: [-1, 0, 2, 4, 2, 2], fingers: [0, 0, 1, 4, 2, 3], cagedForm: 'A' },
  { rootCipher: 'A', familyId: 'm11', frets: [-1, 0, 0, 0, 1, 0], fingers: [0, 0, 0, 0, 1, 0], cagedForm: 'A' },

  // B
  { rootCipher: 'B', familyId: '7', frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], cagedForm: 'C' },
];

function assignOptimalFingers(frets: [number, number, number, number, number, number]): [number, number, number, number, number, number] {
  const fingers: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  const entries = frets
    .map((f, idx) => ({ f, idx }))
    .filter((e) => e.f > 0)
    .sort((a, b) => (a.f !== b.f ? a.f - b.f : a.idx - b.idx));

  if (entries.length === 0) return fingers;
  const minFret = entries[0].f;
  const maxFret = entries[entries.length - 1].f;
  const span = maxFret - minFret;

  // Para spans confortáveis, mapeia diretamente por distância da menor casa pressionada (ou ordem)
  if (span <= 3 && entries.length <= 4) {
    let nextFinger = 1;
    const usedFingerPerFret: Record<number, number> = {};
    for (const e of entries) {
      if (entries.filter((x) => x.f === minFret).length >= 2 && e.f === minFret) {
        fingers[e.idx] = 1;
      } else {
        const assigned = Math.min(4, Math.max(nextFinger, 1 + (e.f - minFret)));
        fingers[e.idx] = assigned;
        nextFinger = Math.min(4, assigned + 1);
      }
      usedFingerPerFret[e.f] = fingers[e.idx];
    }
    return fingers;
  }

  entries.forEach((e, i) => {
    fingers[e.idx] = Math.min(4, i + 1);
  });
  return fingers;
}

/**
 * Gera Power Chords de 2 e 3 notas em todas as cordas graves/médias (0..17)
 */
function generatePowerChordsForRoot(rootDef: GuitarRootDef, tuningId: GuitarTuningId): GuitarChordPosition[] {
  const formula = GUITAR_CHORD_FORMULAS.power;
  const results: GuitarChordPosition[] = [];
  const rootSets = [
    { rootStr: 0, fifthStr: 1, octStr: 2 },
    { rootStr: 1, fifthStr: 2, octStr: 3 },
    { rootStr: 2, fifthStr: 3, octStr: 4 },
  ];

  for (const rs of rootSets) {
    const openRootSemi = resolveGuitarNoteAtFret(rs.rootStr, 0, tuningId).semitone;
    const baseRootFret = (rootDef.semitone - openRootSemi + 12) % 12;

    for (const shift of [baseRootFret, baseRootFret + 12]) {
      if (shift < 0 || shift > 15) continue;

      // Calcula casa exata da 5ª e da 8ª na afinação real (funciona tanto em Standard quanto em Drop D!)
      const targetFifthSemi = (rootDef.semitone + 7) % 12;
      const openFifthSemi = resolveGuitarNoteAtFret(rs.fifthStr, 0, tuningId).semitone;
      let fifthFret = shift + ((targetFifthSemi - (openFifthSemi + shift) % 12 + 12) % 12);
      // Garante proximidade física
      for (let cand = Math.max(0, shift - 2); cand <= shift + 4; cand++) {
        if (resolveGuitarNoteAtFret(rs.fifthStr, cand, tuningId).semitone === targetFifthSemi) {
          fifthFret = cand;
          break;
        }
      }

      if (fifthFret > 17) continue;

      // Power chord 2 notas
      const frets2: [number, number, number, number, number, number] = [-1, -1, -1, -1, -1, -1];
      frets2[rs.rootStr] = shift;
      frets2[rs.fifthStr] = fifthFret;
      const fingers2 = assignOptimalFingers(frets2);

      const pos2 = buildPositionFromFrets({
        rootDef,
        formula,
        frets: frets2,
        fingers: fingers2,
        cagedForm: null,
        voicingType: 'power',
        difficulty: shift === 0 ? 'iniciante' : 'iniciante',
        tuningId,
        tips: `Power chord de 2 notas (R + 5) com fundamental na ${6 - rs.rootStr}ª corda.`,
      });
      if (pos2) results.push(pos2);

      // Power chord 3 notas (com oitava)
      let octFret = -1;
      for (let cand = Math.max(0, shift - 2); cand <= shift + 4; cand++) {
        if (resolveGuitarNoteAtFret(rs.octStr, cand, tuningId).semitone === rootDef.semitone) {
          octFret = cand;
          break;
        }
      }

      if (octFret >= 0 && octFret <= 17) {
        const frets3: [number, number, number, number, number, number] = [-1, -1, -1, -1, -1, -1];
        frets3[rs.rootStr] = shift;
        frets3[rs.fifthStr] = fifthFret;
        frets3[rs.octStr] = octFret;
        const fingers3 = assignOptimalFingers(frets3);

        const pos3 = buildPositionFromFrets({
          rootDef,
          formula,
          frets: frets3,
          fingers: fingers3,
          cagedForm: null,
          voicingType: 'power',
          difficulty: shift === 0 ? 'iniciante' : 'intermediario',
          tuningId,
          tips: `Power chord encorpado de 3 notas (R + 5 + 8) com fundamental na ${6 - rs.rootStr}ª corda.`,
        });
        if (pos3) results.push(pos3);
      }
    }
  }

  return results;
}

/**
 * Motor Algorítmico de Tríades nos 4 grupos de cordas (1-2-3, 2-3-4, 3-4-5, 4-5-6)
 * Gera Fundamental, 1ª Inversão e 2ª Inversão em todo o braço (0..17)
 */
const TRIAD_FAMILIES: GuitarChordFamilyId[] = ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4'];
const STRING_GROUPS: Array<[number, number, number]> = [
  [3, 4, 5], // 1-2-3 (cordas 3, 2, 1)
  [2, 3, 4], // 2-3-4 (cordas 4, 3, 2)
  [1, 2, 3], // 3-4-5 (cordas 5, 4, 3)
  [0, 1, 2], // 4-5-6 (cordas 6, 5, 4)
];

function generateTriadsForRoot(
  rootDef: GuitarRootDef,
  familyId: GuitarChordFamilyId,
  tuningId: GuitarTuningId
): GuitarChordPosition[] {
  const formula = GUITAR_CHORD_FORMULAS[familyId];
  const targetSemitones = formula.intervals.map((iv) => (rootDef.semitone + iv) % 12);
  const results: GuitarChordPosition[] = [];

  for (const [sLow, sMid, sHigh] of STRING_GROUPS) {
    // Pré-calcula semitons das 3 cordas nas casas 0..17
    const fretsBySemiLow: number[][] = Array.from({ length: 12 }, () => []);
    const fretsBySemiMid: number[][] = Array.from({ length: 12 }, () => []);
    const fretsBySemiHigh: number[][] = Array.from({ length: 12 }, () => []);

    for (let f = 0; f <= 17; f++) {
      fretsBySemiLow[resolveGuitarNoteAtFret(sLow, f, tuningId).semitone].push(f);
      fretsBySemiMid[resolveGuitarNoteAtFret(sMid, f, tuningId).semitone].push(f);
      fretsBySemiHigh[resolveGuitarNoteAtFret(sHigh, f, tuningId).semitone].push(f);
    }

    // Para cada permutação distinta das 3 notas da tríade (Fundamental, 1ª Inv, 2ª Inv)
    const perms = [
      [targetSemitones[0], targetSemitones[1], targetSemitones[2]],
      [targetSemitones[1], targetSemitones[2], targetSemitones[0]],
      [targetSemitones[2], targetSemitones[0], targetSemitones[1]],
    ];

    for (const [semiA, semiB, semiC] of perms) {
      for (const fA of fretsBySemiLow[semiA]) {
        for (const fB of fretsBySemiMid[semiB]) {
          for (const fC of fretsBySemiHigh[semiC]) {
            const posFrets = [fA, fB, fC].filter((x) => x > 0);
            const hasZero = [fA, fB, fC].some((x) => x === 0);
            if (posFrets.length > 0) {
              const minP = Math.min(...posFrets);
              const maxP = Math.max(...posFrets);
              if (maxP - minP > 3) continue; // Tríade fechada/ergonômica (span máx 3 casas)
              if (hasZero && maxP > 4) continue;
            }

            const frets: [number, number, number, number, number, number] = [-1, -1, -1, -1, -1, -1];
            frets[sLow] = fA;
            frets[sMid] = fB;
            frets[sHigh] = fC;
            const fingers = assignOptimalFingers(frets);

            const pos = buildPositionFromFrets({
              rootDef,
              formula,
              frets,
              fingers,
              cagedForm: null,
              voicingType: 'triad',
              difficulty: fA <= 4 && fB <= 4 && fC <= 4 ? 'iniciante' : 'intermediario',
              tuningId,
            });

            if (pos) {
              results.push(pos);
            }
          }
        }
      }
    }
  }

  return results;
}

/**
 * Gera todas as posições validadas para uma fundamental + família no braço inteiro (0..17)
 */
export function generateGuitarPositionsForChord(
  rootInput: string,
  familyId: GuitarChordFamilyId,
  tuningId: GuitarTuningId = 'standard'
): GuitarChordPosition[] {
  const formula = getGuitarChordFormula(familyId);
  if (!formula) return [];

  const normInput = normalizeGuitarNoteInput(rootInput);
  const rootDef = TWELVE_GUITAR_ROOTS.find(
    (r) => r.cipher === normInput || r.enharmonic === normInput || r.id === normInput
  );
  if (!rootDef) return [];

  const collected: GuitarChordPosition[] = [];
  const seenFrets = new Set<string>();

  const pushUnique = (pos: GuitarChordPosition | null) => {
    if (!pos) return;
    const key = pos.frets.join(',');
    if (!seenFrets.has(key)) {
      seenFrets.add(key);
      collected.push(pos);
    }
  };

  // 1. Posições Abertas
  for (const openTpl of OPEN_SHAPES) {
    if (openTpl.familyId === familyId && openTpl.rootCipher === rootDef.cipher) {
      pushUnique(
        buildPositionFromFrets({
          rootDef,
          formula,
          frets: openTpl.frets,
          fingers: openTpl.fingers,
          cagedForm: openTpl.cagedForm,
          voicingType: 'open',
          difficulty: 'iniciante',
          tuningId,
          tips: openTpl.tips || `Posição aberta clássica de ${rootDef.cipher}${formula.symbolSuffix}.`,
        })
      );
    }
  }

  // 2. Templates Móveis (CAGED, Pestanas, Drop 2, Drop 3, Shell) em todas as oitavas 0..17
  for (const tpl of MOVABLE_TEMPLATES) {
    if (tpl.familyId !== familyId) continue;

    // Determinar o deslocamento em relação à corda onde o offset `0` (ou referência CAGED) está
    const openSemiOnRootStr = resolveGuitarNoteAtFret(tpl.rootStringIdx, 0, tuningId).semitone;
    const rootOffsetInTpl = tpl.baseOffsets[tpl.rootStringIdx];
    const openShapePitch = (openSemiOnRootStr + rootOffsetInTpl) % 12;
    const baseShift = (rootDef.semitone - openShapePitch + 12) % 12;

    for (const shift of [baseShift, baseShift + 12]) {
      const frets = tpl.baseOffsets.map((off) => (off === -1 ? -1 : off + shift)) as [
        number,
        number,
        number,
        number,
        number,
        number
      ];

      if (frets.some((f) => f > 17)) continue;
      if (shift === 0 && !tpl.allowOpenAtZero && frets.some((f) => f === 0)) continue;

      const fingers =
        shift === 0 && tpl.allowOpenAtZero
          ? (frets.map((f, idx) => (f === 0 ? 0 : tpl.fingers[idx])) as [
              number,
              number,
              number,
              number,
              number,
              number
            ])
          : tpl.fingers;

      // Em Drop D, formas que usam a 6ª corda são recalculadas automaticamente se ajustadas em +2 casas na 6ª corda
      if (tuningId === 'drop-d' && frets[0] >= 0 && tpl.rootStringIdx === 0) {
        const dropDFrets = [...frets] as [number, number, number, number, number, number];
        dropDFrets[0] += 2;
        if (dropDFrets[0] <= 17) {
          pushUnique(
            buildPositionFromFrets({
              rootDef,
              formula,
              frets: dropDFrets,
              fingers: assignOptimalFingers(dropDFrets),
              cagedForm: tpl.cagedForm,
              voicingType: tpl.voicingType,
              difficulty: tpl.difficulty,
              tuningId,
              tips: tpl.tips,
            })
          );
        }
      }

      pushUnique(
        buildPositionFromFrets({
          rootDef,
          formula,
          frets,
          fingers,
          cagedForm: tpl.cagedForm,
          voicingType: shift === 0 && tpl.allowOpenAtZero ? 'open' : tpl.voicingType,
          difficulty: shift === 0 && tpl.allowOpenAtZero ? 'iniciante' : tpl.difficulty,
          tuningId,
          tips: tpl.tips,
        })
      );
    }
  }

  // 3. Power Chords Algorítmicos
  if (familyId === 'power') {
    for (const pc of generatePowerChordsForRoot(rootDef, tuningId)) {
      pushUnique(pc);
    }
  }

  // 4. Tríades Algorítmicas (1-2-3, 2-3-4, 3-4-5, 4-5-6 em todas inversões)
  if (TRIAD_FAMILIES.includes(familyId)) {
    for (const tr of generateTriadsForRoot(rootDef, familyId, tuningId)) {
      pushUnique(tr);
    }
  }

  // Ordena por baseFret ascendente, priorizando abertas e CAGED antes de tríades parciais
  collected.sort((a, b) => {
    if (a.baseFret !== b.baseFret) return a.baseFret - b.baseFret;
    const priority = { open: 0, barre: 1, caged: 2, power: 3, drop2: 4, drop3: 5, shell: 6, movable: 7, triad: 8 };
    return (priority[a.voicingType] ?? 9) - (priority[b.voicingType] ?? 9);
  });

  return collected;
}

/**
 * Gera o catálogo completo da guitarra para todas as 12 fundamentais e 33 famílias.
 */
export function buildFullGuitarCatalog(tuningId: GuitarTuningId = 'standard'): GuitarChordPosition[] {
  const all: GuitarChordPosition[] = [];
  for (const rootDef of TWELVE_GUITAR_ROOTS) {
    for (const family of GUITAR_FAMILY_LIST) {
      const positions = generateGuitarPositionsForChord(rootDef.cipher, family.id, tuningId);
      all.push(...positions);
    }
  }
  return all;
}
