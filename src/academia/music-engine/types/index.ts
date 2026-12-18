// =========================================================================
// GUITAR ACADEMY — MUSIC ENGINE V1.0
// Contratos e tipos centrais multinstrumentistas
// =========================================================================

export type MusicInstrumentId = 'violao' | 'guitarra' | 'baixo' | 'teclado' | 'bateria';

export type SkillLevelId = 'iniciante' | 'intermediario' | 'avancado';

export type NotationSystem = 'international' | 'brazilian' | 'both';

export type AccidentalPreference = 'sharp' | 'flat' | 'auto';

export interface MusicNote {
  name: string;        // C, C#, Db...
  namePt: string;      // Dó, Dó#, Réb...
  semitone: number;    // 0..11
  octave?: number;
  midi?: number;
  frequencyHz?: number;
  enharmonic?: string;
  enharmonicPt?: string;
}

export interface IntervalDefinition {
  id: string;
  semitones: number;
  shortLabel: string;  // 1J, b2, 2M, b3, 3M, 4J, b5, 5J, #5, 6M, b7, 7M, 8J, b9, 9M, #9, 11J, #11, b13, 13M
  chordLabel: string;  // R, b2, 2, b3, 3, 4, b5, 5, #5, 6, b7, 7, 8, b9, 9, #9, 11, #11, b13, 13
  namePt: string;
  isCompound: boolean;
  quality: 'justo' | 'maior' | 'menor' | 'aumentado' | 'diminuto';
}

export interface ScaleDefinitionV1 {
  id: string;
  namePt: string;
  category: 'maior_menor' | 'pentatonica_blues' | 'modos_gregos' | 'simetrica_exotica';
  intervals: number[]; // semitones from root (0..11)
  degrees: string[];   // ['1', '2', '3', '4', '5', '6', '7']
  parentModeDegree?: number;
  characteristicIntervals: string[];
  compatibleChords: string[];
  description: string;
}

export interface GeneratedScale {
  id: string;
  namePt: string;
  root: string;
  rootPt: string;
  notes: string[];
  notesPt: string[];
  intervals: number[];
  degrees: string[];
  description: string;
}

export type MusicChordQualityId =
  | 'major'
  | 'minor'
  | 'power'
  | 'dim'
  | 'aug'
  | 'sus2'
  | 'sus4'
  | '7sus4'
  | '6'
  | 'm6'
  | '6/9'
  | 'maj7'
  | 'm7'
  | '7'
  | 'm7b5'
  | 'dim7'
  | 'mMaj7'
  | 'maj7#5'
  | 'add9'
  | 'add11'
  | '9'
  | 'maj9'
  | 'm9'
  | '11'
  | 'm11'
  | 'maj11'
  | '13'
  | 'm13'
  | 'maj13'
  | '7alt'
  | '7b9'
  | '7#9'
  | '7#11'
  | '7b13'
  | '7#5'
  | '7b5'
  | 'quartal';

export interface MusicChordFormula {
  id: MusicChordQualityId;
  symbolSuffix: string;
  namePt: string;
  category: 'triade' | 'suspenso' | 'sexta' | 'tetrade' | 'extensao' | 'alterado' | 'quartal';
  intervals: number[];
  degrees: string[];
  essentialSemitones: number[];
  tensionSemitones: number[];
  compatibleScaleIds: string[];
}

export interface ParsedChordComponents {
  raw: string;
  root: string;
  quality: MusicChordQualityId | 'unsupported';
  extensions: string[];
  alterations: string[];
  bass?: string;
}

export interface CalculatedChord {
  symbol: string;
  root: string;
  rootPt: string;
  qualityId: MusicChordQualityId;
  namePt: string;
  bassNote: string;
  isSlashChord: boolean;
  inversionIndex: number;
  notes: string[];
  notesPt: string[];
  intervals: number[];
  degrees: string[];
  notesWithOctave: string[];
  frequenciesHz: number[];
  isSupported?: boolean;
  parseError?: string;
  parsedComponents?: ParsedChordComponents;
}

export type TonalFunction = 'tonica' | 'subdominante' | 'dominante' | 'secundaria' | 'emprestimo';

export interface HarmonicFieldDegree {
  degreeIndex: number; // 1..7
  roman: string;
  root: string;
  chordSymbol: string;
  qualityId: MusicChordQualityId;
  notes: string[];
  tonalFunction: TonalFunction;
  modeSuggestion: string;
  scaleId: string;
}

export interface HarmonicFieldResult {
  key: string;
  mode: 'maior' | 'menor_natural' | 'menor_harmonica' | 'menor_melodica';
  voicingDepth: 'triades' | 'tetrades';
  degrees: HarmonicFieldDegree[];
  secondaryDominants: { targetRoman: string; dominantSymbol: string; resolvesTo: string }[];
  modalBorrowing: { sourceMode: string; roman: string; symbol: string; colorNote: string }[];
  cadences: { namePt: string; romanProgression: string[]; chords: string[]; feeling: string }[];
  substitutions: { originalSymbol: string; substituteSymbol: string; type: 'relativa' | 'subV7' | 'diatonica'; explanation: string }[];
}

export type ArpeggioDirection = 'ascending' | 'descending' | 'asc_desc' | 'pivot';

export interface ArpeggioPattern {
  id: string;
  chordSymbol: string;
  root: string;
  qualityId: MusicChordQualityId;
  direction: ArpeggioDirection;
  sequence: { note: string; octave: number; midi: number; frequencyHz: number; degree: string }[];
}

export interface FretboardPositionNote {
  stringIndex: number; // 0 = lowest pitch string
  stringNumber: number; // 1 = highest pitch string
  fret: number;
  note: string;
  notePt: string;
  octave: number;
  midi: number;
  frequencyHz: number;
  intervalFromRoot?: string;
  isRoot?: boolean;
}

export interface ValidatedFretboardChord {
  id: string;
  instrument: 'violao' | 'guitarra' | 'baixo';
  symbol: string;
  namePt: string;
  root: string;
  qualityId: MusicChordQualityId;
  tuningId: string;
  frets: number[];   // -1 = muted, 0 = open, >=1 = fret
  fingers: number[]; // 0 = none, 1..4 = finger
  baseFret: number;
  barre?: { fret: number; fromString: number; toString: number };
  cagedForm?: 'C' | 'A' | 'G' | 'E' | 'D' | null;
  voicingTag: 'aberto' | 'pestana' | 'movel' | 'triade' | 'inversao' | 'drop2' | 'drop3' | 'shell' | 'extensao' | 'power';
  region: 'aberta' | 'media' | 'aguda';
  inversion: string;
  bassNote: string;
  notesTheoretical: string[];
  notesPlayed: string[];
  stringNotes: FretboardPositionNote[];
  isValid: boolean;
  validationErrors: string[];
  tips: string;
}

export interface KeyboardKeySpec {
  keyIndex: number;
  note: string;
  notePt: string;
  octave: number;
  midi: number;
  frequencyHz: number;
  isBlack: boolean;
}

export interface KeyboardChordVoicingV1 {
  id: string;
  symbol: string;
  root: string;
  qualityId: MusicChordQualityId;
  voicingStyle: 'close' | 'open_spread' | 'drop2' | 'shell_lh_rh' | 'rootless';
  inversionIndex: number;
  inversionName: string;
  bassNote: string;
  leftHandNotes: { note: string; octave: number; midi: number; finger: number; frequencyHz: number }[];
  rightHandNotes: { note: string; octave: number; midi: number; finger: number; frequencyHz: number }[];
  allNotes: string[];
  frequenciesHz: number[];
  description: string;
}

export type DrumLimb = 'RH' | 'LH' | 'RF' | 'LF';
export type DrumPiece = 'kick' | 'snare' | 'hihat_closed' | 'hihat_open' | 'ride' | 'crash' | 'tom_high' | 'tom_mid' | 'floor_tom';
export type DrumDynamic = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

export interface DrumStepHit {
  stepIndex: number; // 0..stepsPerBar-1
  limb: DrumLimb;
  piece: DrumPiece;
  sticking?: 'R' | 'L';
  accent?: boolean;
  ghost?: boolean;
  flam?: boolean;
  drag?: boolean;
  dynamic: DrumDynamic;
}

export interface DrumExerciseUnit {
  id: string;
  title: string;
  category: 'rudimento' | 'coordenacao' | 'groove' | 'virada' | 'polirritmia' | 'solo';
  styleId?: string;
  level: SkillLevelId;
  timeSignature: '4/4' | '3/4' | '2/4' | '6/8' | '5/4' | '7/8';
  subdivision: 'colcheia' | 'tercina' | 'semicolcheia' | 'sextina';
  stepsPerBar: number;
  recommendedBpmRange: [number, number];
  stickingPattern?: string[];
  polyrhythmRatio?: string;
  description: string;
  hits: DrumStepHit[];
}

export interface BassLinePattern {
  id: string;
  title: string;
  technique: 'pizzicato' | 'slap_pop' | 'walking_bass' | 'groove' | 'ghost_notes' | 'slides' | 'solo';
  tuningId: string;
  stringsCount: 4 | 5;
  timeSignature: string;
  bpm: number;
  chordProgression: string[];
  notes: {
    step: number;
    stringNumber: number;
    fret: number;
    note: string;
    octave: number;
    frequencyHz: number;
    articulation: 'normal' | 'slap' | 'pop' | 'ghost' | 'slide' | 'hammer';
  }[];
  tablatureText: string;
  description: string;
}

export interface PhraseStep {
  beatIndex: number;
  durationBeats: number;
  note: string;
  octave: number;
  midi: number;
  frequencyHz: number;
  degreeFromChord: string;
  isChordTarget: boolean;
  stringNumber?: number; // for stringed instruments
  fret?: number;
  technique?: 'normal' | 'bend' | 'vibrato' | 'slide' | 'hammer' | 'pull' | 'slap' | 'pop' | 'ghost' | 'legato';
  hand?: 'LH' | 'RH'; // for keyboard
}

export interface GeneratedMusicalPhrase {
  id: string;
  title: string;
  instrument: MusicInstrumentId;
  key: string;
  styleId: string;
  level: SkillLevelId;
  timeSignature: string;
  bpm: number;
  progression: string[];
  measureAnalysis: {
    measureNumber: number;
    chordSymbol: string;
    romanNumeral: string;
    recommendedScaleId: string;
    recommendedScaleName: string;
    targetNotes: string[];
  }[];
  sections: {
    antecedent: PhraseStep[];
    development: PhraseStep[];
    resolution: PhraseStep[];
  };
  steps: PhraseStep[];
  tablatureText?: string;
  notationSummary: string;
  drumCompanion?: DrumExerciseUnit;
}

export interface MusicalStyleDefinition {
  id: string;
  namePt: string;
  category: 'brasileiro' | 'jazz_blues_soul' | 'rock_metal' | 'pop_worship_country';
  tonality: 'maior' | 'menor' | 'modal';
  progressionTonalities?: ('maior' | 'menor' | 'modal')[];
  typicalBpmRange: [number, number];
  typicalTimeSignatures: string[];
  harmonicTraits: string[];
  recommendedProgressions: string[][];
  recommendedScaleIds: string[];
  rhythmicFeel: string;
  instrumentApplications: Record<MusicInstrumentId, {
    focus: string;
    techniques: string[];
    voicingOrGrooveHint: string;
  }>;
}

export interface MusicEnginePracticeItem {
  id: string;
  kind: 'chord' | 'scale' | 'arpeggio' | 'notes_drill' | 'phrase_solo' | 'groove_rudiment';
  instrument: MusicInstrumentId;
  title: string;
  key: string;
  bpm: number;
  styleId?: string;
  payloadSummary: string;
  tablatureOrNotation?: string;
  frequenciesHz?: number[];
  createdAt: string;
}
