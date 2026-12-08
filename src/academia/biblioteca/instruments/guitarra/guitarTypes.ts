export type GuitarTuningId = 'standard' | 'drop-d';

export interface GuitarTuningDef {
  id: GuitarTuningId;
  name: string;
  notes: [string, string, string, string, string, string]; // 6th to 1st string with octave
  labels: [string, string, string, string, string, string];
}

export const GUITAR_TUNINGS: Record<GuitarTuningId, GuitarTuningDef> = {
  standard: {
    id: 'standard',
    name: 'Afinação Padrão (E-A-D-G-B-E)',
    notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
    labels: ['6ª E', '5ª A', '4ª D', '3ª G', '2ª B', '1ª e'],
  },
  'drop-d': {
    id: 'drop-d',
    name: 'Drop D (D-A-D-G-B-E)',
    notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'],
    labels: ['6ª D', '5ª A', '4ª D', '3ª G', '2ª B', '1ª e'],
  },
};

export type GuitarChordFamilyId =
  | 'major'
  | 'minor'
  | 'power'
  | 'dim'
  | 'dim7'
  | 'm7b5'
  | 'aug'
  | 'sus2'
  | 'sus4'
  | '7sus4'
  | '6'
  | 'm6'
  | '6/9'
  | '7'
  | 'maj7'
  | 'm7'
  | 'mMaj7'
  | 'add9'
  | '9'
  | 'maj9'
  | 'm9'
  | '11'
  | 'm11'
  | 'maj11'
  | '13'
  | 'm13'
  | 'maj13'
  | '7b9'
  | '7#9'
  | '7#11'
  | '7b13'
  | '7alt'
  | '7#5'
  | '7b5'
  | 'maj7#5';

export type GuitarChordCategoryGroup =
  | 'triades'
  | 'power'
  | 'suspensos'
  | 'sextas'
  | 'setimas'
  | 'nonas'
  | 'extensoes'
  | 'alterados';

export type GuitarNeckRegion = 'aberta' | 'media' | 'aguda';

export type GuitarVoicingType =
  | 'open'
  | 'barre'
  | 'caged'
  | 'triad'
  | 'power'
  | 'drop2'
  | 'drop3'
  | 'shell'
  | 'movable';

export type GuitarStringGroup = '1-2-3' | '2-3-4' | '3-4-5' | '4-5-6' | 'full' | 'mixed';

export type GuitarDifficulty = 'iniciante' | 'intermediario' | 'avancado';

export type GuitarCagedForm = 'C' | 'A' | 'G' | 'E' | 'D';

export interface GuitarChordFormulaDef {
  id: GuitarChordFamilyId;
  symbolSuffix: string;
  namePt: string;
  categoryGroup: GuitarChordCategoryGroup;
  intervals: number[]; // semitons a partir da tônica (ex: [0, 4, 7])
  intervalLabels: string[]; // rótulos musicais (ex: ['R', '3', '5'])
  requiredSemitones?: number[]; // intervalos essenciais para validação de voicings com omissão de 5ª
  diatonicSteps: number[]; // passos diatônicos para ortografia enarmônica correta
  explanation: string;
}

export interface GuitarStringNote {
  stringIndex: number; // 0 (6ª corda) a 5 (1ª corda)
  stringNumber: number; // 6 a 1
  fret: number; // -1 = abafada, 0 = solta, >=1 = casa
  finger: number; // 0 = sem dedo, 1..4 = dedos
  note: string;
  notePt: string;
  octave: number;
  midi: number;
  frequencyHz: number;
  interval: string;
  isRoot: boolean;
}

export interface GuitarChordPosition {
  id: string;
  symbol: string;
  namePt: string;
  root: string;
  rootEnharmonic?: string;
  familyId: GuitarChordFamilyId;
  categoryGroup: GuitarChordCategoryGroup;
  tuningId: GuitarTuningId;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  baseFret: number;
  barre?: { fret: number; fromString: number; toString: number };
  cagedForm: GuitarCagedForm | null;
  voicingType: GuitarVoicingType;
  stringGroup: GuitarStringGroup;
  region: GuitarNeckRegion;
  difficulty: GuitarDifficulty;
  inversion: string; // 'Fundamental' | '1ª Inversão' | '2ª Inversão' | '3ª Inversão' | 'Baixo Alternativo'
  bassNote: string;
  formulaIntervals: number[];
  formulaLabels: string[];
  notes: string[]; // notas teóricas do acorde
  notesPt: string[];
  notesPlayed: string[]; // notas efetivamente produzidas (grave -> agudo)
  stringNotes: GuitarStringNote[];
  harmonicExplanation: string;
  tips: string;
}
