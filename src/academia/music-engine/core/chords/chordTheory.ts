import {
  AccidentalPreference,
  CalculatedChord,
  MusicChordFormula,
  MusicChordQualityId,
  ParsedChordComponents,
} from '../../types';
import {
  getSemitoneIndex,
  midiToFrequencyHz,
  noteToMidi,
  normalizeNoteName,
  semitoneToNoteName,
  shouldPreferFlats,
  toBrazilianNoteName,
} from '../notes/noteTheory';

export const MUSIC_CHORD_FORMULAS: Record<MusicChordQualityId, MusicChordFormula> = {
  major: {
    id: 'major',
    symbolSuffix: '',
    namePt: 'Maior',
    category: 'triade',
    intervals: [0, 4, 7],
    degrees: ['R', '3', '5'],
    essentialSemitones: [0, 4, 7],
    tensionSemitones: [],
    compatibleScaleIds: ['major', 'lydian', 'pentatonic_major'],
  },
  minor: {
    id: 'minor',
    symbolSuffix: 'm',
    namePt: 'Menor',
    category: 'triade',
    intervals: [0, 3, 7],
    degrees: ['R', 'b3', '5'],
    essentialSemitones: [0, 3, 7],
    tensionSemitones: [],
    compatibleScaleIds: ['natural_minor', 'dorian', 'pentatonic_minor'],
  },
  power: {
    id: 'power',
    symbolSuffix: '5',
    namePt: 'Power Chord (Bicorde de Quinta)',
    category: 'triade',
    intervals: [0, 7],
    degrees: ['R', '5'],
    essentialSemitones: [0, 7],
    tensionSemitones: [],
    compatibleScaleIds: ['pentatonic_minor', 'natural_minor', 'mixolydian'],
  },
  dim: {
    id: 'dim',
    symbolSuffix: 'dim',
    namePt: 'Diminuto',
    category: 'triade',
    intervals: [0, 3, 6],
    degrees: ['R', 'b3', 'b5'],
    essentialSemitones: [0, 3, 6],
    tensionSemitones: [],
    compatibleScaleIds: ['diminished_wh', 'locrian'],
  },
  aug: {
    id: 'aug',
    symbolSuffix: 'aug',
    namePt: 'Aumentado',
    category: 'triade',
    intervals: [0, 4, 8],
    degrees: ['R', '3', '#5'],
    essentialSemitones: [0, 4, 8],
    tensionSemitones: [],
    compatibleScaleIds: ['whole_tone', 'lydian'],
  },
  sus2: {
    id: 'sus2',
    symbolSuffix: 'sus2',
    namePt: 'Suspenso com 2ª',
    category: 'suspenso',
    intervals: [0, 2, 7],
    degrees: ['R', '2', '5'],
    essentialSemitones: [0, 2, 7],
    tensionSemitones: [],
    compatibleScaleIds: ['major', 'pentatonic_major', 'mixolydian'],
  },
  sus4: {
    id: 'sus4',
    symbolSuffix: 'sus4',
    namePt: 'Suspenso com 4ª',
    category: 'suspenso',
    intervals: [0, 5, 7],
    degrees: ['R', '4', '5'],
    essentialSemitones: [0, 5, 7],
    tensionSemitones: [],
    compatibleScaleIds: ['mixolydian', 'major', 'dorian'],
  },
  '7sus4': {
    id: '7sus4',
    symbolSuffix: '7sus4',
    namePt: 'Sétima Suspensa com 4ª',
    category: 'suspenso',
    intervals: [0, 5, 7, 10],
    degrees: ['R', '4', '5', 'b7'],
    essentialSemitones: [0, 5, 10],
    tensionSemitones: [5],
    compatibleScaleIds: ['mixolydian', 'dorian'],
  },
  '6': {
    id: '6',
    symbolSuffix: '6',
    namePt: 'Maior com Sexta',
    category: 'sexta',
    intervals: [0, 4, 7, 9],
    degrees: ['R', '3', '5', '6'],
    essentialSemitones: [0, 4, 9],
    tensionSemitones: [9],
    compatibleScaleIds: ['major', 'pentatonic_major', 'lydian'],
  },
  m6: {
    id: 'm6',
    symbolSuffix: 'm6',
    namePt: 'Menor com Sexta',
    category: 'sexta',
    intervals: [0, 3, 7, 9],
    degrees: ['R', 'b3', '5', '6'],
    essentialSemitones: [0, 3, 9],
    tensionSemitones: [9],
    compatibleScaleIds: ['dorian', 'melodic_minor'],
  },
  '6/9': {
    id: '6/9',
    symbolSuffix: '6/9',
    namePt: 'Maior com Sexta e Nona',
    category: 'sexta',
    intervals: [0, 4, 7, 9, 14],
    degrees: ['R', '3', '5', '6', '9'],
    essentialSemitones: [0, 4, 9, 2],
    tensionSemitones: [9, 2],
    compatibleScaleIds: ['major', 'pentatonic_major', 'lydian'],
  },
  maj7: {
    id: 'maj7',
    symbolSuffix: 'maj7',
    namePt: 'Sétima Maior',
    category: 'tetrade',
    intervals: [0, 4, 7, 11],
    degrees: ['R', '3', '5', '7'],
    essentialSemitones: [0, 4, 11],
    tensionSemitones: [11],
    compatibleScaleIds: ['major', 'lydian'],
  },
  m7: {
    id: 'm7',
    symbolSuffix: 'm7',
    namePt: 'Menor com Sétima',
    category: 'tetrade',
    intervals: [0, 3, 7, 10],
    degrees: ['R', 'b3', '5', 'b7'],
    essentialSemitones: [0, 3, 10],
    tensionSemitones: [10],
    compatibleScaleIds: ['dorian', 'natural_minor', 'pentatonic_minor'],
  },
  '7': {
    id: '7',
    symbolSuffix: '7',
    namePt: 'Dominante com Sétima',
    category: 'tetrade',
    intervals: [0, 4, 7, 10],
    degrees: ['R', '3', '5', 'b7'],
    essentialSemitones: [0, 4, 10],
    tensionSemitones: [10],
    compatibleScaleIds: ['mixolydian', 'blues', 'lydian_dominant'],
  },
  m7b5: {
    id: 'm7b5',
    symbolSuffix: 'm7b5',
    namePt: 'Meio-Diminuto',
    category: 'tetrade',
    intervals: [0, 3, 6, 10],
    degrees: ['R', 'b3', 'b5', 'b7'],
    essentialSemitones: [0, 3, 6, 10],
    tensionSemitones: [],
    compatibleScaleIds: ['locrian'],
  },
  dim7: {
    id: 'dim7',
    symbolSuffix: 'dim7',
    namePt: 'Diminuto com Sétima',
    category: 'tetrade',
    intervals: [0, 3, 6, 9],
    degrees: ['R', 'b3', 'b5', 'bb7'],
    essentialSemitones: [0, 3, 6, 9],
    tensionSemitones: [],
    compatibleScaleIds: ['diminished_wh'],
  },
  mMaj7: {
    id: 'mMaj7',
    symbolSuffix: 'm(maj7)',
    namePt: 'Menor com Sétima Maior',
    category: 'tetrade',
    intervals: [0, 3, 7, 11],
    degrees: ['R', 'b3', '5', '7'],
    essentialSemitones: [0, 3, 11],
    tensionSemitones: [11],
    compatibleScaleIds: ['melodic_minor', 'harmonic_minor'],
  },
  'maj7#5': {
    id: 'maj7#5',
    symbolSuffix: 'maj7(#5)',
    namePt: 'Sétima Maior com Quinta Aumentada',
    category: 'alterado',
    intervals: [0, 4, 8, 11],
    degrees: ['R', '3', '#5', '7'],
    essentialSemitones: [0, 4, 8, 11],
    tensionSemitones: [8],
    compatibleScaleIds: ['lydian', 'melodic_minor', 'harmonic_minor'],
  },
  add9: {
    id: 'add9',
    symbolSuffix: 'add9',
    namePt: 'Tríade com Nona Adicionada',
    category: 'extensao',
    intervals: [0, 4, 7, 14],
    degrees: ['R', '3', '5', '9'],
    essentialSemitones: [0, 4, 2],
    tensionSemitones: [2],
    compatibleScaleIds: ['major', 'lydian', 'pentatonic_major'],
  },
  add11: {
    id: 'add11',
    symbolSuffix: 'add11',
    namePt: 'Tríade com Décima Primeira Adicionada',
    category: 'extensao',
    intervals: [0, 4, 7, 17],
    degrees: ['R', '3', '5', '11'],
    essentialSemitones: [0, 4, 5],
    tensionSemitones: [5],
    compatibleScaleIds: ['major'],
  },
  '9': {
    id: '9',
    symbolSuffix: '9',
    namePt: 'Dominante com Nona',
    category: 'extensao',
    intervals: [0, 4, 7, 10, 14],
    degrees: ['R', '3', '5', 'b7', '9'],
    essentialSemitones: [0, 4, 10, 2],
    tensionSemitones: [2],
    compatibleScaleIds: ['mixolydian', 'lydian_dominant'],
  },
  maj9: {
    id: 'maj9',
    symbolSuffix: 'maj9',
    namePt: 'Sétima Maior e Nona',
    category: 'extensao',
    intervals: [0, 4, 7, 11, 14],
    degrees: ['R', '3', '5', '7', '9'],
    essentialSemitones: [0, 4, 11, 2],
    tensionSemitones: [2],
    compatibleScaleIds: ['major', 'lydian'],
  },
  m9: {
    id: 'm9',
    symbolSuffix: 'm9',
    namePt: 'Menor com Sétima e Nona',
    category: 'extensao',
    intervals: [0, 3, 7, 10, 14],
    degrees: ['R', 'b3', '5', 'b7', '9'],
    essentialSemitones: [0, 3, 10, 2],
    tensionSemitones: [2],
    compatibleScaleIds: ['dorian', 'natural_minor'],
  },
  '11': {
    id: '11',
    symbolSuffix: '11',
    namePt: 'Dominante com Décima Primeira',
    category: 'extensao',
    intervals: [0, 4, 7, 10, 14, 17],
    degrees: ['R', '3', '5', 'b7', '9', '11'],
    essentialSemitones: [0, 10, 5],
    tensionSemitones: [2, 5],
    compatibleScaleIds: ['mixolydian'],
  },
  m11: {
    id: 'm11',
    symbolSuffix: 'm11',
    namePt: 'Menor com Décima Primeira',
    category: 'extensao',
    intervals: [0, 3, 7, 10, 14, 17],
    degrees: ['R', 'b3', '5', 'b7', '9', '11'],
    essentialSemitones: [0, 3, 10, 5],
    tensionSemitones: [2, 5],
    compatibleScaleIds: ['dorian', 'natural_minor', 'phrygian'],
  },
  maj11: {
    id: 'maj11',
    symbolSuffix: 'maj11',
    namePt: 'Sétima Maior e Décima Primeira',
    category: 'extensao',
    intervals: [0, 4, 7, 11, 14, 17],
    degrees: ['R', '3', '5', '7', '9', '11'],
    essentialSemitones: [0, 4, 11, 5],
    tensionSemitones: [2, 5],
    compatibleScaleIds: ['major', 'lydian'],
  },
  '13': {
    id: '13',
    symbolSuffix: '13',
    namePt: 'Dominante com Décima Terceira',
    category: 'extensao',
    intervals: [0, 4, 7, 10, 14, 21],
    degrees: ['R', '3', '5', 'b7', '9', '13'],
    essentialSemitones: [0, 4, 10, 9],
    tensionSemitones: [2, 9],
    compatibleScaleIds: ['mixolydian', 'diminished_hw'],
  },
  m13: {
    id: 'm13',
    symbolSuffix: 'm13',
    namePt: 'Menor com Décima Terceira',
    category: 'extensao',
    intervals: [0, 3, 7, 10, 14, 21],
    degrees: ['R', 'b3', '5', 'b7', '9', '13'],
    essentialSemitones: [0, 3, 10, 9],
    tensionSemitones: [2, 9],
    compatibleScaleIds: ['dorian', 'melodic_minor'],
  },
  maj13: {
    id: 'maj13',
    symbolSuffix: 'maj13',
    namePt: 'Sétima Maior e Décima Terceira',
    category: 'extensao',
    intervals: [0, 4, 7, 11, 14, 21],
    degrees: ['R', '3', '5', '7', '9', '13'],
    essentialSemitones: [0, 4, 11, 9],
    tensionSemitones: [2, 9],
    compatibleScaleIds: ['major', 'lydian'],
  },
  '7alt': {
    id: '7alt',
    symbolSuffix: '7alt',
    namePt: 'Dominante Alterado',
    category: 'alterado',
    intervals: [0, 4, 6, 8, 10, 13, 15],
    degrees: ['R', '3', 'b5', '#5', 'b7', 'b9', '#9'],
    essentialSemitones: [0, 4, 10],
    tensionSemitones: [1, 3, 6, 8],
    compatibleScaleIds: ['altered'],
  },
  '7b9': {
    id: '7b9',
    symbolSuffix: '7(b9)',
    namePt: 'Dominante com Nona Menor',
    category: 'alterado',
    intervals: [0, 4, 7, 10, 13],
    degrees: ['R', '3', '5', 'b7', 'b9'],
    essentialSemitones: [0, 4, 10, 1],
    tensionSemitones: [1],
    compatibleScaleIds: ['phrygian_dominant', 'diminished_hw', 'altered'],
  },
  '7#9': {
    id: '7#9',
    symbolSuffix: '7(#9)',
    namePt: 'Dominante com Nona Aumentada',
    category: 'alterado',
    intervals: [0, 4, 7, 10, 15],
    degrees: ['R', '3', '5', 'b7', '#9'],
    essentialSemitones: [0, 4, 10, 3],
    tensionSemitones: [3],
    compatibleScaleIds: ['altered', 'blues', 'diminished_hw'],
  },
  '7#11': {
    id: '7#11',
    symbolSuffix: '7(#11)',
    namePt: 'Dominante com Décima Primeira Aumentada',
    category: 'alterado',
    intervals: [0, 4, 7, 10, 18],
    degrees: ['R', '3', '5', 'b7', '#11'],
    essentialSemitones: [0, 4, 10, 6],
    tensionSemitones: [6],
    compatibleScaleIds: ['lydian_dominant', 'whole_tone'],
  },
  '7b13': {
    id: '7b13',
    symbolSuffix: '7(b13)',
    namePt: 'Dominante com Décima Terceira Menor',
    category: 'alterado',
    intervals: [0, 4, 7, 10, 20],
    degrees: ['R', '3', '5', 'b7', 'b13'],
    essentialSemitones: [0, 4, 10, 8],
    tensionSemitones: [8],
    compatibleScaleIds: ['phrygian_dominant', 'altered'],
  },
  '7#5': {
    id: '7#5',
    symbolSuffix: '7(#5)',
    namePt: 'Dominante com Quinta Aumentada',
    category: 'alterado',
    intervals: [0, 4, 8, 10],
    degrees: ['R', '3', '#5', 'b7'],
    essentialSemitones: [0, 4, 8, 10],
    tensionSemitones: [8],
    compatibleScaleIds: ['whole_tone', 'altered'],
  },
  '7b5': {
    id: '7b5',
    symbolSuffix: '7(b5)',
    namePt: 'Dominante com Quinta Diminuta',
    category: 'alterado',
    intervals: [0, 4, 6, 10],
    degrees: ['R', '3', 'b5', 'b7'],
    essentialSemitones: [0, 4, 6, 10],
    tensionSemitones: [6],
    compatibleScaleIds: ['lydian_dominant', 'altered', 'whole_tone'],
  },
  quartal: {
    id: 'quartal',
    symbolSuffix: 'quartal',
    namePt: 'Estrutura Quartal (Empilhamento de 4ªs)',
    category: 'quartal',
    intervals: [0, 5, 10, 15],
    degrees: ['R', '4', 'b7', '#9'],
    essentialSemitones: [0, 5, 10],
    tensionSemitones: [3],
    compatibleScaleIds: ['dorian', 'pentatonic_minor', 'phrygian'],
  },
};

const SUFFIX_ALIAS_MAP: Record<string, MusicChordQualityId> = {
  '': 'major',
  maj: 'major',
  M: 'major',
  m: 'minor',
  min: 'minor',
  '-': 'minor',
  '5': 'power',
  dim: 'dim',
  '°': 'dim',
  'º': 'dim',
  aug: 'aug',
  '+': 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  sus: 'sus4',
  '7sus4': '7sus4',
  '7sus': '7sus4',
  '6': '6',
  m6: 'm6',
  min6: 'm6',
  '-6': 'm6',
  '6/9': '6/9',
  '69': '6/9',
  maj7: 'maj7',
  '7M': 'maj7',
  '7m+': 'maj7',
  M7: 'maj7',
  'Δ': 'maj7',
  'Δ7': 'maj7',
  m7: 'm7',
  min7: 'm7',
  '-7': 'm7',
  '7': '7',
  dom7: '7',
  m7b5: 'm7b5',
  'm7(b5)': 'm7b5',
  'm7-5': 'm7b5',
  'ø': 'm7b5',
  'ø7': 'm7b5',
  dim7: 'dim7',
  '°7': 'dim7',
  'º7': 'dim7',
  mMaj7: 'mMaj7',
  mmaj7: 'mMaj7',
  'm(maj7)': 'mMaj7',
  'm(7M)': 'mMaj7',
  m7M: 'mMaj7',
  '-maj7': 'mMaj7',
  '-7M': 'mMaj7',
  'maj7#5': 'maj7#5',
  'maj7(#5)': 'maj7#5',
  '7M#5': 'maj7#5',
  '7M(#5)': 'maj7#5',
  '+maj7': 'maj7#5',
  add9: 'add9',
  '(add9)': 'add9',
  add11: 'add11',
  '9': '9',
  maj9: 'maj9',
  '9M': 'maj9',
  'maj7(9)': 'maj9',
  m9: 'm9',
  min9: 'm9',
  '-9': 'm9',
  '11': '11',
  m11: 'm11',
  min11: 'm11',
  maj11: 'maj11',
  '13': '13',
  m13: 'm13',
  min13: 'm13',
  maj13: 'maj13',
  '7alt': '7alt',
  alt: '7alt',
  '7(alt)': '7alt',
  '7b9': '7b9',
  '7(b9)': '7b9',
  '7-9': '7b9',
  '7#9': '7#9',
  '7(#9)': '7#9',
  '7+9': '7#9',
  '7#11': '7#11',
  '7(#11)': '7#11',
  '7+11': '7#11',
  '7b13': '7b13',
  '7(b13)': '7b13',
  '7-13': '7b13',
  '7#5': '7#5',
  '7(#5)': '7#5',
  '7+5': '7#5',
  '7+': '7#5',
  '+7': '7#5',
  aug7: '7#5',
  '7b5': '7b5',
  '7(b5)': '7b5',
  '7-5': '7b5',
  quartal: 'quartal',
};

const PT_OR_INTL_ROOT_REGEX = /^(D[oó]|R[eé]|Mi|F[aá]|Sol|L[aá]|Si|[A-Ga-g])([#b]?)(.*)$/;
const VALID_NOTE_TOKEN_REGEX = /^(D[oó]|R[eé]|Mi|F[aá]|Sol|L[aá]|Si|[A-G])([#b]?)$/i;

export class UnsupportedChordError extends Error {
  public readonly rawSymbol: string;

  constructor(rawSymbol: string, message?: string) {
    super(message || `Fórmula de acorde não suportada: "${rawSymbol}"`);
    this.name = 'UnsupportedChordError';
    this.rawSymbol = rawSymbol;
  }
}

export type ChordParseResult =
  | {
      ok: true;
      isSupported: true;
      chord: CalculatedChord;
      components: ParsedChordComponents;
    }
  | {
      ok: false;
      isSupported: false;
      rawSymbol: string;
      error: string;
    };

function extractExtensionsAndAlterations(
  suffix: string,
  qualityId: MusicChordQualityId
): { extensions: string[]; alterations: string[] } {
  const extensions: string[] = [];
  const alterations: string[] = [];

  if (qualityId === '6/9') {
    extensions.push('6', '9');
  } else {
    const extMatches = suffix.match(/(?<![b#-])(6|7M|maj7|7|9|11|13)/g);
    if (extMatches) {
      extMatches.forEach((m) => {
        if (!extensions.includes(m)) extensions.push(m);
      });
    }
  }

  if (qualityId === '7alt' || /alt/i.test(suffix)) {
    alterations.push('alt');
  }
  const altMatches = suffix.match(/(b5|#5|b9|#9|#11|b13)/g);
  if (altMatches) {
    altMatches.forEach((m) => {
      if (!alterations.includes(m)) alterations.push(m);
    });
  }

  return { extensions, alterations };
}

function resolveSuffixQuality(rawSuffix: string): MusicChordQualityId | null {
  const suffix = rawSuffix.trim();
  if (SUFFIX_ALIAS_MAP[suffix]) {
    return SUFFIX_ALIAS_MAP[suffix];
  }

  // Compound altered dominants like 7(b9,#9), 7(b9,b13), 7(#5,#9), 7(b5,b9), 7b9#5
  const normalizedCompact = suffix.replace(/[(),\s]/g, '');
  if (SUFFIX_ALIAS_MAP[normalizedCompact]) {
    return SUFFIX_ALIAS_MAP[normalizedCompact];
  }

  const altDominantMatch = normalizedCompact.match(/^7((?:b5|#5|b9|#9|#11|b13)+)$/);
  if (altDominantMatch) {
    const tokens = altDominantMatch[1].match(/(b5|#5|b9|#9|#11|b13)/g) || [];
    if (tokens.length >= 2) {
      return '7alt';
    }
  }

  return null;
}

export function parseChordComponents(symbol: string): ParsedChordComponents | null {
  const clean = symbol.trim();
  if (!clean) return null;

  // Preserve 6/9 (never interpret "/9" inside "6/9" as an alternative bass)
  const slashProtected = clean.replace(/6\/9/g, '6__9');
  const slashIdx = slashProtected.lastIndexOf('/');
  const leftRaw = slashIdx >= 0 ? slashProtected.slice(0, slashIdx) : slashProtected;
  const bassRaw = slashIdx >= 0 ? slashProtected.slice(slashIdx + 1).trim() : undefined;
  const leftPart = leftRaw.replace(/6__9/g, '6/9').trim();

  if (slashIdx >= 0 && (!bassRaw || !VALID_NOTE_TOKEN_REGEX.test(bassRaw))) {
    return null;
  }

  const match = leftPart.match(PT_OR_INTL_ROOT_REGEX);
  if (!match) {
    return null;
  }

  // Guard against lowercase Portuguese accidental ambiguities such as "minor" matching "Mi"+"nor"
  const rawRootToken = `${match[1]}${match[2] || ''}`;
  const rawSuffix = (match[3] || '').trim();
  const root = normalizeNoteName(rawRootToken);

  try {
    getSemitoneIndex(root);
  } catch {
    return null;
  }

  const qualityId = resolveSuffixQuality(rawSuffix);
  if (!qualityId) {
    return null;
  }

  let bass: string | undefined;
  if (bassRaw) {
    bass = normalizeNoteName(bassRaw);
    try {
      getSemitoneIndex(bass);
    } catch {
      return null;
    }
  }

  const { extensions, alterations } = extractExtensionsAndAlterations(rawSuffix, qualityId);

  return {
    raw: clean,
    root,
    quality: qualityId,
    extensions,
    alterations,
    bass,
  };
}

export function calculateChord(
  rootInput: string,
  qualityId: MusicChordQualityId = 'major',
  options?: {
    bassNote?: string;
    inversionIndex?: number;
    baseOctave?: number;
    accidentalPref?: AccidentalPreference;
  }
): CalculatedChord {
  const formula = MUSIC_CHORD_FORMULAS[qualityId] || MUSIC_CHORD_FORMULAS.major;
  const root = normalizeNoteName(rootInput);
  const rootSemi = getSemitoneIndex(root);
  const preferFlats =
    shouldPreferFlats(root, options?.accidentalPref ?? 'auto') ||
    (options?.accidentalPref !== 'sharp' && formula.degrees.some((d) => d.startsWith('b')) && !root.includes('#'));
  const baseOctave = options?.baseOctave ?? 3;

  const baseNotes = formula.intervals.map((semi) => semitoneToNoteName(rootSemi + semi, preferFlats));
  const inversionIndex = options?.inversionIndex ? Math.max(0, Math.min(baseNotes.length - 1, options.inversionIndex)) : 0;

  let orderedNotes = [...baseNotes];
  let orderedIntervals = [...formula.intervals];
  let orderedDegrees = [...formula.degrees];

  if (inversionIndex > 0) {
    orderedNotes = [...baseNotes.slice(inversionIndex), ...baseNotes.slice(0, inversionIndex)];
    orderedIntervals = [
      ...formula.intervals.slice(inversionIndex),
      ...formula.intervals.slice(0, inversionIndex).map((s) => s + 12),
    ];
    orderedDegrees = [...formula.degrees.slice(inversionIndex), ...formula.degrees.slice(0, inversionIndex)];
  }

  const explicitBass = options?.bassNote ? normalizeNoteName(options.bassNote) : undefined;
  const bassNote = explicitBass || orderedNotes[0];
  const explicitBassSemi = explicitBass ? getSemitoneIndex(explicitBass) : undefined;
  const isSlashChord = Boolean(explicitBass && explicitBassSemi !== rootSemi);

  const symbolBase = `${root}${formula.symbolSuffix}`;
  const symbol = isSlashChord
    ? `${symbolBase}/${bassNote}`
    : inversionIndex > 0
    ? `${symbolBase}/${bassNote}`
    : symbolBase;

  const startMidi = noteToMidi(`${root}${baseOctave}`);
  const midis: number[] = [];

  if (isSlashChord && explicitBass && explicitBassSemi !== undefined) {
    // Place the explicit slash bass directly in the lowest octave below root without duplicating that pitch class in upper close voices
    let bassMidi = baseOctave * 12 + explicitBassSemi;
    while (bassMidi >= startMidi) bassMidi -= 12;
    midis.push(bassMidi);

    orderedIntervals.forEach((semi) => {
      const upperMidi = startMidi + semi;
      if (upperMidi % 12 === explicitBassSemi) {
        return; // Avoid artificial duplication of the 3rd/5th/7th already sounded in the bass
      }
      midis.push(upperMidi);
    });
  } else {
    orderedIntervals.forEach((semi) => {
      midis.push(startMidi + semi);
    });
  }

  const notesWithOctave = midis.map((midi) => {
    const s = ((midi % 12) + 12) % 12;
    const oct = Math.floor(midi / 12) - 1;
    return `${semitoneToNoteName(s, preferFlats)}${oct}`;
  });

  const frequenciesHz = midis.map((midi) => midiToFrequencyHz(midi));

  return {
    symbol,
    root,
    rootPt: toBrazilianNoteName(root),
    qualityId: formula.id,
    namePt: `${toBrazilianNoteName(root)} ${formula.namePt}`,
    bassNote,
    isSlashChord: isSlashChord || inversionIndex > 0,
    inversionIndex,
    notes: orderedNotes,
    notesPt: orderedNotes.map((n) => toBrazilianNoteName(n)),
    intervals: orderedIntervals,
    degrees: orderedDegrees,
    notesWithOctave,
    frequenciesHz,
    isSupported: true,
  };
}

export function tryParseChordSymbol(symbol: string, baseOctave = 3): ChordParseResult {
  const components = parseChordComponents(symbol);
  if (!components || components.quality === 'unsupported') {
    return {
      ok: false,
      isSupported: false,
      rawSymbol: symbol,
      error: `Fórmula de acorde desconhecida ou não suportada: "${symbol.trim()}"`,
    };
  }

  const chord = calculateChord(components.root, components.quality, {
    bassNote: components.bass,
    baseOctave,
  });
  chord.parsedComponents = components;
  chord.isSupported = true;

  return {
    ok: true,
    isSupported: true,
    chord,
    components,
  };
}

export function parseChordSymbolStrict(symbol: string, baseOctave = 3): CalculatedChord {
  const res = tryParseChordSymbol(symbol, baseOctave);
  if (!res.ok) {
    throw new UnsupportedChordError(symbol, res.error);
  }
  return res.chord;
}

export function parseChordSymbolToCalculated(symbol: string, baseOctave = 3): CalculatedChord {
  const res = tryParseChordSymbol(symbol, baseOctave);
  if (res.ok) {
    return res.chord;
  }

  return {
    symbol: symbol.trim(),
    root: '',
    rootPt: '',
    qualityId: 'major',
    namePt: 'Acorde não suportado',
    bassNote: '',
    isSlashChord: false,
    inversionIndex: 0,
    notes: [],
    notesPt: [],
    intervals: [],
    degrees: [],
    notesWithOctave: [],
    frequenciesHz: [],
    isSupported: false,
    parseError: res.error,
  };
}

export function identifyChordsFromNotes(notesInput: string[]): CalculatedChord[] {
  if (notesInput.length < 2) return [];
  const semitonesSet = new Set(notesInput.map((n) => getSemitoneIndex(n)));
  const candidates: CalculatedChord[] = [];

  const uniqueNotes = Array.from(new Set(notesInput.map((n) => normalizeNoteName(n))));
  for (const rootCandidate of uniqueNotes) {
    const rSemi = getSemitoneIndex(rootCandidate);
    for (const formula of Object.values(MUSIC_CHORD_FORMULAS)) {
      const formulaModSet = new Set(formula.intervals.map((i) => (rSemi + i) % 12));
      const allInputInChord = Array.from(semitonesSet).every((s) => formulaModSet.has(s));
      const essentialsPresent = formula.essentialSemitones.every((e) => semitonesSet.has((rSemi + e) % 12));
      if (!allInputInChord || !essentialsPresent) continue;

      // Eliminate false positives for 7alt: require altered tensions (at least 2 altered tensions including b9/#9, or b5 + #5)
      if (formula.id === '7alt') {
        const presentAlteredTensions = formula.tensionSemitones.filter((t) =>
          semitonesSet.has((rSemi + t) % 12)
        );
        const hasAlteredNinth =
          presentAlteredTensions.includes(1) || presentAlteredTensions.includes(3);
        const hasBothAlteredFifths =
          presentAlteredTensions.includes(6) && presentAlteredTensions.includes(8);
        if (presentAlteredTensions.length < 2 || (!hasAlteredNinth && !hasBothAlteredFifths)) {
          continue;
        }
      }

      candidates.push(calculateChord(rootCandidate, formula.id));
    }
  }

  const firstInputSemi = getSemitoneIndex(notesInput[0]);
  return candidates.sort((a, b) => {
    const aExactLen = a.notes.length === semitonesSet.size ? 0 : 1;
    const bExactLen = b.notes.length === semitonesSet.size ? 0 : 1;
    if (aExactLen !== bExactLen) return aExactLen - bExactLen;
    const aRootFirst = getSemitoneIndex(a.root) === firstInputSemi ? 0 : 1;
    const bRootFirst = getSemitoneIndex(b.root) === firstInputSemi ? 0 : 1;
    return aRootFirst - bRootFirst;
  });
}
