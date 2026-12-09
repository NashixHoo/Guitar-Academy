import {
  FretboardPositionNote,
  MusicChordQualityId,
  ValidatedFretboardChord,
} from '../../types';
import { calculateChord, MUSIC_CHORD_FORMULAS } from '../../core/chords/chordTheory';
import { getSemitoneIndex, midiToMusicNote, noteToMidi, normalizeNoteName } from '../../core/notes/noteTheory';
import { generateScale } from '../../core/scales/scaleEngine';
import { validateFretboardChordPhysicalAndHarmonic } from '../../validation/musicalValidator';

export type ViolaoTuningId = 'standard' | 'drop-d' | 'dadgad' | 'half-step-down';

export interface ViolaoTuningDef {
  id: ViolaoTuningId;
  namePt: string;
  strings: [string, string, string, string, string, string]; // 6th to 1st
}

export const VIOLAO_TUNINGS: Record<ViolaoTuningId, ViolaoTuningDef> = {
  standard: { id: 'standard', namePt: 'Padrão (E-A-D-G-B-E)', strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  'drop-d': { id: 'drop-d', namePt: 'Drop D (D-A-D-G-B-E)', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  dadgad: { id: 'dadgad', namePt: 'DADGAD (Modal / Fingerstyle)', strings: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
  'half-step-down': { id: 'half-step-down', namePt: 'Meio Tom Abaixo (Eb-Ab-Db-Gb-Bb-Eb)', strings: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
};

export interface ViolaoFingerpickingPattern {
  id: string;
  namePt: string;
  timeSignature: string;
  pimaSequence: string[]; // ['p', 'i', 'm', 'a', ...]
  stringOffsetsFromBass: ('bass' | 3 | 2 | 1)[];
  styleHint: string;
}

export const VIOLAO_FINGERPICKING_PATTERNS: ViolaoFingerpickingPattern[] = [
  {
    id: 'pima-arpeggio-4',
    namePt: 'Dedilhado Clássico P-I-M-A-M-I',
    timeSignature: '4/4',
    pimaSequence: ['p', 'i', 'm', 'a', 'm', 'i', 'm', 'a'],
    stringOffsetsFromBass: ['bass', 3, 2, 1, 2, 3, 2, 1],
    styleHint: 'MPB, Baladas e Violão Clássico',
  },
  {
    id: 'bossa-pima-sync',
    namePt: 'Levada Bossa Nova (Polegar + Bloco IMA)',
    timeSignature: '2/4',
    pimaSequence: ['p+ima', 'ima', 'p', 'ima', 'p+ima', 'ima'],
    stringOffsetsFromBass: ['bass', 2, 'bass', 1, 'bass', 2],
    styleHint: 'Bossa Nova / Samba Canção',
  },
  {
    id: 'travis-picking',
    namePt: 'Travis Picking Alternado',
    timeSignature: '4/4',
    pimaSequence: ['p', 'm', 'p', 'i', 'p', 'a', 'p', 'i'],
    stringOffsetsFromBass: ['bass', 2, 'bass', 3, 'bass', 1, 'bass', 3],
    styleHint: 'Folk, Country e Fingerstyle',
  },
];

interface MovableTemplate {
  cagedForm: 'C' | 'A' | 'G' | 'E' | 'D' | null;
  voicingTag: ValidatedFretboardChord['voicingTag'];
  qualityId: MusicChordQualityId;
  rootStringIndex: number; // 0 = 6th .. 5 = 1st
  offsets: (number | null)[]; // null = muted, number = offset relative to anchorFret
  fingers: number[];
  barreStrings?: [number, number];
  inversion?: string;
  tips: string;
}

const MOVABLE_TEMPLATES_STANDARD: MovableTemplate[] = [
  // =========================================================================
  // CAGED — E-SHAPE (6ª corda)
  // =========================================================================
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: 'major', rootStringIndex: 0, offsets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1], barreStrings: [6, 1], tips: 'Pestana completa na forma de E; mantenha o polegar atrás do dedo médio.' },
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: 'minor', rootStringIndex: 0, offsets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1], barreStrings: [6, 1], tips: 'Pestana menor na forma de Em.' },
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: '7', rootStringIndex: 0, offsets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1], barreStrings: [6, 1], tips: 'Dominante com 7ª menor na 4ª corda (forma de E7).' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'maj7', rootStringIndex: 0, offsets: [0, null, 1, 1, 0, null], fingers: [1, 0, 3, 4, 2, 0], tips: 'Voicing sofisticado de violão MPB/Bossa sem pestana cheia.' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'm7', rootStringIndex: 0, offsets: [0, null, 0, 0, 0, null], fingers: [1, 0, 2, 3, 4, 0], tips: 'Menor com 7ª ideal para dedilhado e levada com abafamento natural.' },
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: 'sus4', rootStringIndex: 0, offsets: [0, 2, 2, 2, 0, 0], fingers: [1, 2, 3, 4, 1, 1], barreStrings: [6, 1], tips: 'Forma de Esus4 móvel — basta apoiar o dedo mínimo para suspender a 3ª.' },
  { cagedForm: 'E', voicingTag: 'pestana', qualityId: '7sus4', rootStringIndex: 0, offsets: [0, 2, 0, 2, 0, 0], fingers: [1, 3, 1, 4, 1, 1], barreStrings: [6, 1], tips: 'Dominante suspenso com 4ª na forma de E7sus4.' },
  { cagedForm: 'E', voicingTag: 'extensao', qualityId: '6', rootStringIndex: 0, offsets: [0, null, -1, 1, 0, null], fingers: [2, 0, 1, 4, 3, 0], tips: 'Acorde com 6ª na 4ª corda — clássico em Bossa Nova e Samba.' },
  { cagedForm: 'E', voicingTag: 'extensao', qualityId: 'm6', rootStringIndex: 0, offsets: [0, null, -1, 0, 0, null], fingers: [2, 0, 1, 3, 4, 0], tips: 'Menor com sexta maior (sonoridade dórica/melódica).' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'm7b5', rootStringIndex: 0, offsets: [0, null, 0, 0, -1, null], fingers: [2, 0, 3, 4, 1, 0], tips: 'Meio-diminuto móvel com fundamental na 6ª corda.' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'dim7', rootStringIndex: 0, offsets: [0, null, -1, 0, -1, null], fingers: [2, 0, 1, 3, 1, 0], tips: 'Diminuto simétrico com fundamental na 6ª corda.' },
  { cagedForm: 'E', voicingTag: 'extensao', qualityId: 'add9', rootStringIndex: 0, offsets: [0, 2, 2, 1, 0, 2], fingers: [1, 3, 4, 2, 1, 4], barreStrings: [6, 2], tips: 'Tríade com nona adicionada na ponta aguda.' },
  { cagedForm: 'E', voicingTag: 'extensao', qualityId: 'm9', rootStringIndex: 0, offsets: [0, 2, 0, 0, 0, 2], fingers: [1, 3, 1, 1, 1, 4], barreStrings: [6, 2], tips: 'Menor com 7ª e 9ª cheia na ponta aguda.' },
  { cagedForm: 'E', voicingTag: 'extensao', qualityId: '13', rootStringIndex: 0, offsets: [0, null, 0, 1, 2, null], fingers: [1, 0, 2, 3, 4, 0], tips: 'Dominante com 13ª na 2ª corda, indispensável em Jazz e MPB.' },
  { cagedForm: 'E', voicingTag: 'movel', qualityId: 'dim', rootStringIndex: 0, offsets: [0, 1, 2, 0, null, null], fingers: [1, 2, 4, 1, 0, 0], tips: 'Tríade diminuta fechada com fundamental na 6ª corda.' },

  // =========================================================================
  // CAGED — A-SHAPE (5ª corda)
  // =========================================================================
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'major', rootStringIndex: 1, offsets: [null, 0, 2, 2, 2, 0], fingers: [0, 1, 2, 3, 4, 1], barreStrings: [5, 1], tips: 'Forma de A móvel; abafe a 6ª corda suavemente com a ponta do indicador.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'minor', rootStringIndex: 1, offsets: [null, 0, 2, 2, 1, 0], fingers: [0, 1, 3, 4, 2, 1], barreStrings: [5, 1], tips: 'Pestana menor clássica na 5ª corda.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: '7', rootStringIndex: 1, offsets: [null, 0, 2, 0, 2, 0], fingers: [0, 1, 3, 1, 4, 1], barreStrings: [5, 1], tips: 'Dominante com 7ª na forma de A7.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'm7', rootStringIndex: 1, offsets: [null, 0, 2, 0, 1, 0], fingers: [0, 1, 3, 1, 2, 1], barreStrings: [5, 1], tips: 'Forma de Am7 muito usada em progressões ii-V-I no violão.' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'maj7', rootStringIndex: 1, offsets: [null, 0, 2, 1, 2, 0], fingers: [0, 1, 3, 2, 4, 1], barreStrings: [5, 1], tips: 'Maj7 aberto e ressonante na forma A.' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'mMaj7', rootStringIndex: 1, offsets: [null, 0, 2, 1, 1, 0], fingers: [0, 1, 4, 2, 3, 1], barreStrings: [5, 1], tips: 'Menor com 7ª maior (sonoridade cinematográfica e MPB).' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'm7b5', rootStringIndex: 1, offsets: [null, 0, 1, 0, 1, null], fingers: [0, 1, 3, 2, 4, 0], tips: 'Meio-diminuto clássico na 5ª corda (muito usado no iiø7 menor).' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'dim7', rootStringIndex: 1, offsets: [null, 0, 1, -1, 1, null], fingers: [0, 2, 3, 1, 4, 0], tips: 'Diminuto com sétima diminuta na 5ª corda — nota de passagem cromática.' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'dim', rootStringIndex: 1, offsets: [null, 0, 1, 2, 1, null], fingers: [0, 1, 2, 4, 3, 0], tips: 'Tríade diminuta com dobra de tônica na 5ª corda.' },
  { cagedForm: 'A', voicingTag: 'movel', qualityId: 'aug', rootStringIndex: 1, offsets: [null, 0, -1, -2, -2, null], fingers: [0, 4, 3, 1, 2, 0], tips: 'Tríade aumentada móvel com 5ª aumentada na 3ª corda.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'sus2', rootStringIndex: 1, offsets: [null, 0, 2, 2, 0, 0], fingers: [0, 1, 3, 4, 1, 1], barreStrings: [5, 1], tips: 'Acorde suspenso com 2ª aberta na forma de Asus2.' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: 'sus4', rootStringIndex: 1, offsets: [null, 0, 2, 2, 3, 0], fingers: [0, 1, 2, 3, 4, 1], barreStrings: [5, 1], tips: 'Suspenso com 4ª na 5ª corda (resolução natural para o dedo na 3ª).' },
  { cagedForm: 'A', voicingTag: 'pestana', qualityId: '7sus4', rootStringIndex: 1, offsets: [null, 0, 2, 0, 3, 0], fingers: [0, 1, 2, 1, 4, 1], barreStrings: [5, 1], tips: 'Dominante suspenso com 4ª na forma A7sus4.' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: '6', rootStringIndex: 1, offsets: [null, 0, 2, 2, 2, 2], fingers: [0, 1, 3, 3, 3, 3], tips: 'Acorde maior com 6ª (meia-pestana dos dedos 3 ou 2 nas agudas).' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: 'm6', rootStringIndex: 1, offsets: [null, 0, 2, -1, 1, null], fingers: [0, 2, 4, 1, 3, 0], tips: 'Acorde menor com 6ª maior na 5ª corda.' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: '6/9', rootStringIndex: 1, offsets: [null, 0, -1, -1, 0, 0], fingers: [0, 2, 1, 1, 3, 4], tips: 'Acorde 6/9 clássico de Bossa Nova e Samba (R-3-6-9-5).' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: '9', rootStringIndex: 1, offsets: [null, 0, -1, 0, 0, 0], fingers: [0, 2, 1, 3, 3, 3], tips: 'Modelo clássico de 9ª dominante (R-3-b7-9-5).' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: 'maj9', rootStringIndex: 1, offsets: [null, 0, -1, 1, 0, null], fingers: [0, 2, 1, 4, 3, 0], tips: 'Maj9 aberto para MPB, Soul e Pop Acústico.' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: 'm9', rootStringIndex: 1, offsets: [null, 0, -2, 0, 0, null], fingers: [0, 2, 1, 3, 4, 0], tips: 'Menor com 7ª e 9ª na 5ª corda (muito usado em Samba, MPB e Neo-Soul).' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: '11', rootStringIndex: 1, offsets: [null, 0, 0, 0, 0, null], fingers: [0, 1, 1, 1, 1, 0], tips: 'Dominante com 11ª (R-11-b7-9) em pestana reta.' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: 'm11', rootStringIndex: 1, offsets: [null, 0, 0, 0, 1, null], fingers: [0, 1, 1, 1, 2, 0], tips: 'Menor com 11ª moderna (R-11-b7-b3) em pestana compacta.' },
  { cagedForm: 'A', voicingTag: 'extensao', qualityId: 'add9', rootStringIndex: 1, offsets: [null, 0, -1, -3, 0, null], fingers: [0, 3, 2, 1, 4, 0], tips: 'Add9 aberto com 3ª na 4ª corda e 9ª na 2ª corda.' },

  // =========================================================================
  // CAGED — C & G SHAPES
  // =========================================================================
  { cagedForm: 'C', voicingTag: 'movel', qualityId: 'major', rootStringIndex: 1, offsets: [null, 0, -1, -3, -2, -3], fingers: [0, 4, 3, 1, 2, 1], barreStrings: [3, 1], tips: 'Forma móvel de C (CAGED) com meia-pestana na terça maior.' },
  { cagedForm: 'C', voicingTag: 'movel', qualityId: 'maj7', rootStringIndex: 1, offsets: [null, 0, -1, -3, -3, -3], fingers: [0, 3, 2, 1, 1, 1], barreStrings: [3, 1], tips: 'Forma de Cmaj7 transposta pelo braço com brilho acústico.' },
  { cagedForm: 'C', voicingTag: 'movel', qualityId: '7', rootStringIndex: 1, offsets: [null, 0, -1, 0, -2, null], fingers: [0, 3, 2, 4, 1, 0], tips: 'Forma de C7 sem corda solta — ideal para condução rítmica limpa.' },
  { cagedForm: 'G', voicingTag: 'movel', qualityId: 'major', rootStringIndex: 0, offsets: [0, -1, -3, -3, -3, 0], fingers: [3, 2, 1, 1, 1, 4], barreStrings: [4, 2], tips: 'Forma móvel de G (CAGED) para dedilhados e arpejos.' },

  // =========================================================================
  // DROP 2 & TOP-4 STRING SHAPES (Cordas 1-2-3-4) — FUNDAMENTAL E INVERSÕES
  // =========================================================================
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'major', rootStringIndex: 2, offsets: [null, null, 0, 2, 3, 2], fingers: [0, 0, 1, 2, 4, 3], tips: 'Forma de D (CAGED) nas 4 cordas agudas.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'minor', rootStringIndex: 2, offsets: [null, null, 0, 2, 3, 1], fingers: [0, 0, 1, 3, 4, 2], tips: 'Forma de Dm móvel nas 4 cordas agudas.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'aug', rootStringIndex: 2, offsets: [null, null, 0, -1, -1, -2], fingers: [0, 0, 4, 2, 3, 1], tips: 'Tríade aumentada compacta nas 4 cordas agudas.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'maj7', rootStringIndex: 2, offsets: [null, null, 0, 2, 2, 2], fingers: [0, 0, 1, 2, 3, 4], tips: 'Drop 2 agudo nas 4 primeiras cordas — clareza absoluta em arranjos.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'm7', rootStringIndex: 2, offsets: [null, null, 0, 2, 1, 1], fingers: [0, 0, 1, 3, 2, 2], tips: 'Drop 2 menor nas cordas agudas.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: '7', rootStringIndex: 2, offsets: [null, null, 0, 2, 1, 2], fingers: [0, 0, 1, 3, 2, 4], tips: 'Drop 2 dominante para condução de vozes.' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'm7b5', rootStringIndex: 2, offsets: [null, null, 0, 1, 1, 1], fingers: [0, 0, 1, 2, 3, 4], tips: 'Drop 2 meio-diminuto (meia-pestana nas 3 cordas agudas).' },
  { cagedForm: 'D', voicingTag: 'drop2', qualityId: 'dim7', rootStringIndex: 2, offsets: [null, null, 0, 1, 0, 1], fingers: [0, 0, 1, 3, 2, 4], tips: 'Diminuto simétrico nas cordas agudas.' },

  // Drop 2 Inversões (1ª, 2ª e 3ª inversões em tétrades)
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'maj7', rootStringIndex: 4, offsets: [null, null, 1, 3, 0, 2], fingers: [0, 0, 2, 4, 1, 3], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Drop 2 em 1ª inversão (terça no baixo da 4ª corda).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'maj7', rootStringIndex: 3, offsets: [null, null, 0, 0, 0, 2], fingers: [0, 0, 1, 1, 1, 3], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Drop 2 em 2ª inversão (quinta no baixo da 4ª corda).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'maj7', rootStringIndex: 5, offsets: [null, null, 1, 1, 0, 0], fingers: [0, 0, 3, 4, 1, 2], inversion: '3ª Inversão (baixo na 7ª)', tips: 'Drop 2 em 3ª inversão (sétima maior no baixo da 4ª corda).' },

  { cagedForm: null, voicingTag: 'inversao', qualityId: '7', rootStringIndex: 4, offsets: [null, null, 1, 2, 0, 2], fingers: [0, 0, 2, 3, 1, 4], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Drop 2 dominante em 1ª inversão (3ª no baixo).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: '7', rootStringIndex: 3, offsets: [null, null, 0, 0, 0, 1], fingers: [0, 0, 1, 1, 1, 2], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Drop 2 dominante em 2ª inversão (5ª no baixo).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: '7', rootStringIndex: 5, offsets: [null, null, 0, 1, 0, 0], fingers: [0, 0, 1, 3, 1, 1], inversion: '3ª Inversão (baixo na b7ª)', tips: 'Drop 2 dominante em 3ª inversão (7ª menor no baixo).' },

  { cagedForm: null, voicingTag: 'inversao', qualityId: 'm7', rootStringIndex: 4, offsets: [null, null, 0, 2, 0, 2], fingers: [0, 0, 1, 3, 2, 4], inversion: '1ª Inversão (baixo na b3ª)', tips: 'Drop 2 m7 em 1ª inversão (terça menor no baixo).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'm7', rootStringIndex: 3, offsets: [null, null, 0, 0, -1, 1], fingers: [0, 0, 2, 3, 1, 4], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Drop 2 m7 em 2ª inversão (quinta no baixo).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'm7', rootStringIndex: 5, offsets: [null, null, 0, 0, 0, 0], fingers: [0, 0, 1, 1, 1, 1], inversion: '3ª Inversão (baixo na b7ª)', tips: 'Drop 2 m7 em 3ª inversão com pestana reta.' },

  // =========================================================================
  // TRÍADES POR GRUPO DE CORDAS (1-2-3, 2-3-4, 3-4-5, 4-5-6) + SLASH INVERSÕES
  // =========================================================================
  // Grupo 1-2-3
  { cagedForm: null, voicingTag: 'triade', qualityId: 'major', rootStringIndex: 3, offsets: [null, null, null, 0, 0, -2], fingers: [0, 0, 0, 2, 3, 1], tips: 'Tríade maior fechada (grupo 1-2-3) em posição fundamental.' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'major', rootStringIndex: 5, offsets: [null, null, null, 1, 0, 0], fingers: [0, 0, 0, 2, 1, 1], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Tríade maior em 1ª inversão no grupo agudo 1-2-3.' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'major', rootStringIndex: 4, offsets: [null, null, null, -1, 0, -1], fingers: [0, 0, 0, 1, 3, 2], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Tríade maior em 2ª inversão no grupo agudo 1-2-3.' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'minor', rootStringIndex: 3, offsets: [null, null, null, 0, -1, -2], fingers: [0, 0, 0, 3, 2, 1], tips: 'Tríade menor (grupo 1-2-3) em posição fundamental.' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'minor', rootStringIndex: 5, offsets: [null, null, null, 0, 0, 0], fingers: [0, 0, 0, 1, 1, 1], inversion: '1ª Inversão (baixo na b3ª)', tips: 'Tríade menor em 1ª inversão (grupo 1-2-3).' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'minor', rootStringIndex: 4, offsets: [null, null, null, -1, 0, -2], fingers: [0, 0, 0, 2, 3, 1], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Tríade menor em 2ª inversão no grupo agudo 1-2-3.' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'dim', rootStringIndex: 3, offsets: [null, null, null, 0, -1, -3], fingers: [0, 0, 0, 4, 3, 1], tips: 'Tríade diminuta no grupo 1-2-3.' },
  // Grupo 2-3-4
  { cagedForm: null, voicingTag: 'triade', qualityId: 'major', rootStringIndex: 2, offsets: [null, null, 0, -1, -2, null], fingers: [0, 0, 3, 2, 1, 0], tips: 'Tríade maior fechada nas cordas centrais (2-3-4).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 4, offsets: [null, null, 1, -1, 0, null], fingers: [0, 0, 3, 1, 2, 0], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Tríade maior em 1ª inversão no grupo 2-3-4.' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 3, offsets: [null, null, 0, 0, 0, null], fingers: [0, 0, 1, 1, 1, 0], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Tríade maior em 2ª inversão (pestana simples nas cordas 2-3-4).' },
  { cagedForm: null, voicingTag: 'triade', qualityId: 'minor', rootStringIndex: 2, offsets: [null, null, 0, -2, -2, null], fingers: [0, 0, 3, 1, 1, 0], tips: 'Tríade menor nas cordas centrais (2-3-4).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'minor', rootStringIndex: 4, offsets: [null, null, 0, -1, 0, null], fingers: [0, 0, 2, 1, 3, 0], inversion: '1ª Inversão (baixo na b3ª)', tips: 'Tríade menor em 1ª inversão no grupo 2-3-4.' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'minor', rootStringIndex: 3, offsets: [null, null, 0, 0, -1, null], fingers: [0, 0, 2, 3, 1, 0], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Tríade menor em 2ª inversão no grupo 2-3-4.' },
  // Grupo 3-4-5
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 3, offsets: [null, 2, 0, 0, null, null], fingers: [0, 4, 1, 1, 0, 0], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Baixo na terça maior nas cordas graves/centrais (grupo 3-4-5).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 2, offsets: [null, 0, 0, -1, null, null], fingers: [0, 2, 3, 1, 0, 0], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Baixo na quinta justa no grupo 3-4-5.' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'minor', rootStringIndex: 3, offsets: [null, 1, 0, 0, null, null], fingers: [0, 3, 1, 1, 0, 0], inversion: '1ª Inversão (baixo na b3ª)', tips: 'Baixo na terça menor no grupo 3-4-5.' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'minor', rootStringIndex: 2, offsets: [null, 0, 0, -2, null, null], fingers: [0, 2, 3, 1, 0, 0], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Tríade menor em 2ª inversão (grupo 3-4-5).' },
  // Grupo 4-5-6 (bordões)
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 2, offsets: [2, 0, 0, null, null, null], fingers: [3, 1, 1, 0, 0, 0], inversion: '1ª Inversão (baixo na 3ª)', tips: 'Baixo na terça maior na 6ª corda (grupo 4-5-6).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'major', rootStringIndex: 1, offsets: [0, 0, -1, null, null, null], fingers: [2, 3, 1, 0, 0, 0], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Baixo na quinta justa na 6ª corda (grupo 4-5-6).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'minor', rootStringIndex: 2, offsets: [1, 0, 0, null, null, null], fingers: [2, 1, 1, 0, 0, 0], inversion: '1ª Inversão (baixo na b3ª)', tips: 'Baixo na terça menor na 6ª corda (grupo 4-5-6).' },
  { cagedForm: null, voicingTag: 'inversao', qualityId: 'minor', rootStringIndex: 1, offsets: [0, 0, -2, null, null, null], fingers: [2, 3, 1, 0, 0, 0], inversion: '2ª Inversão (baixo na 5ª)', tips: 'Tríade menor em 2ª inversão nos bordões (grupo 4-5-6).' },
];

const OPEN_CHORDS_STANDARD: {
  root: string;
  qualityId: MusicChordQualityId;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  cagedForm: 'C' | 'A' | 'G' | 'E' | 'D' | null;
  inversion?: string;
  voicingTag?: ValidatedFretboardChord['voicingTag'];
  tips: string;
}[] = [
  { root: 'C', qualityId: 'major', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], cagedForm: 'C', tips: 'Arqueie os dedos para deixar a 3ª e 1ª cordas livres.' },
  { root: 'C', qualityId: 'maj7', frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], cagedForm: 'C', tips: 'Basta levantar o dedo 1 da 2ª corda para soar a 7ª maior.' },
  { root: 'C', qualityId: '7', frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], cagedForm: 'C', tips: 'Dedo mínimo acrescenta a sétima menor (Bb) na 3ª corda.' },
  { root: 'C', qualityId: 'add9', frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], cagedForm: 'C', tips: 'Muito usado em pop acústico e worship.' },
  { root: 'C', qualityId: 'major', frets: [0, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], cagedForm: 'C', inversion: '1ª Inversão (C/E)', voicingTag: 'inversao', tips: '6ª corda solta (E) cria 1ª inversão (baixo na terça).' },
  { root: 'C', qualityId: 'major', frets: [3, 3, 2, 0, 1, 0], fingers: [3, 4, 2, 0, 1, 0], cagedForm: 'C', inversion: '2ª Inversão (C/G)', voicingTag: 'inversao', tips: 'Baixo na quinta (Sol na 6ª corda) para sonoridade mais cheia.' },

  { root: 'A', qualityId: 'major', frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], cagedForm: 'A', tips: 'Mantenha os três dedos alinhados atrás do traste da casa 2.' },
  { root: 'A', qualityId: 'minor', frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], cagedForm: 'A', tips: 'Base para pestanas menores no braço todo.' },
  { root: 'A', qualityId: 'm7', frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], cagedForm: 'A', tips: 'Corda Sol solta forma a sétima menor com apenas 2 dedos.' },
  { root: 'A', qualityId: 'maj7', frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], cagedForm: 'A', tips: 'Amaj7 aberto e luminoso.' },
  { root: 'A', qualityId: '7', frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], cagedForm: 'A', tips: 'A7 aberto com apenas 2 dedos.' },
  { root: 'A', qualityId: 'sus2', frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], cagedForm: 'A', tips: 'Sonoridade aberta com a 2ª corda solta.' },
  { root: 'A', qualityId: 'sus4', frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], cagedForm: 'A', tips: 'Suspensão com 4ª na 2ª corda casa 3.' },
  { root: 'A', qualityId: 'minor', frets: [-1, 3, 2, 2, 1, 0], fingers: [0, 4, 2, 3, 1, 0], cagedForm: 'A', inversion: '1ª Inversão (Am/C)', voicingTag: 'inversao', tips: 'Inversão clássica com baixo em C conduzindo descidas cromáticas.' },

  { root: 'G', qualityId: 'major', frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], cagedForm: 'G', tips: 'Voicing cheio e equilibrado para violão de aço ou nylon.' },
  { root: 'G', qualityId: '6', frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0], cagedForm: 'G', tips: 'Acorde aberto leve com 6ª na 1ª corda.' },
  { root: 'G', qualityId: '7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], cagedForm: 'G', tips: 'Sétima menor (Fá) na 1ª corda casa 1.' },
  { root: 'G', qualityId: 'maj7', frets: [3, -1, 0, 0, 0, 2], fingers: [2, 0, 0, 0, 0, 1], cagedForm: 'G', tips: 'Gmaj7 aberto com abafamento leve da 5ª corda.' },
  { root: 'G', qualityId: 'add9', frets: [3, 0, 0, 2, 0, 3], fingers: [2, 0, 0, 1, 0, 3], cagedForm: 'G', tips: 'Lá na 3ª corda casa 2 adiciona brilho de nona ao Sol aberto.' },
  { root: 'G', qualityId: 'major', frets: [-1, 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], cagedForm: 'G', inversion: '1ª Inversão (G/B)', voicingTag: 'inversao', tips: 'Ligação clássica entre C e Am na condução de baixo.' },

  { root: 'E', qualityId: 'major', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], cagedForm: 'E', tips: 'Todos os 6 bordões e primas soam em ressonância cheia.' },
  { root: 'E', qualityId: 'minor', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], cagedForm: 'E', tips: 'Acorde fundamental aberto do violão.' },
  { root: 'E', qualityId: 'm7', frets: [0, 2, 0, 0, 0, 0], fingers: [0, 1, 0, 0, 0, 0], cagedForm: 'E', tips: 'Em7 aberto com 1 dedo.' },
  { root: 'E', qualityId: '7', frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], cagedForm: 'E', tips: 'E7 aberto com 2 dedos.' },
  { root: 'E', qualityId: 'maj7', frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], cagedForm: 'E', tips: 'Emaj7 aberto na primeira posição.' },

  { root: 'D', qualityId: 'major', frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], cagedForm: 'D', tips: 'Toque a partir da 4ª corda solta (Ré).' },
  { root: 'D', qualityId: 'minor', frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], cagedForm: 'D', tips: 'Tríade menor aberta nas 4 cordas agudas.' },
  { root: 'D', qualityId: '7', frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], cagedForm: 'D', tips: 'D7 aberto invertendo o triângulo na 2ª corda.' },
  { root: 'D', qualityId: 'maj7', frets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 1, 1], cagedForm: 'D', tips: 'Meia pestana na casa 2 nas 3 primeiras cordas.' },
  { root: 'D', qualityId: 'm7', frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], cagedForm: 'D', tips: 'Dm7 aberto na primeira posição.' },
  { root: 'D', qualityId: 'sus2', frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], cagedForm: 'D', tips: 'Libere o dedo da 1ª corda para alternar D e Dsus2.' },
  { root: 'D', qualityId: 'sus4', frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], cagedForm: 'D', tips: 'Dedo mínimo na 3ª casa da 1ª corda.' },
  { root: 'D', qualityId: 'major', frets: [2, -1, 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], cagedForm: 'D', inversion: '1ª Inversão (D/F#)', voicingTag: 'inversao', tips: 'F# na 6ª corda cria passagem suave entre G e Em.' },
];

const DADGAD_CHORDS: {
  root: string;
  qualityId: MusicChordQualityId;
  frets: [number, number, number, number, number, number];
  fingers: [number, number, number, number, number, number];
  tips: string;
}[] = [
  { root: 'D', qualityId: 'sus4', frets: [0, 0, 0, 0, 0, 0], fingers: [0, 0, 0, 0, 0, 0], tips: 'Afinação DADGAD inteiramente solta produz Dsus4 modal ressonante.' },
  { root: 'D', qualityId: 'major', frets: [0, 0, 0, 2, 0, 4], fingers: [0, 0, 0, 1, 0, 3], tips: 'Terça maior (F#) na 1ª corda casa 4 mantendo bordões em D.' },
  { root: 'G', qualityId: 'add9', frets: [5, 5, 0, 0, 0, 0], fingers: [2, 3, 0, 0, 0, 0], tips: 'Gadd9 exuberante aproveitando cordas primas soltas em DADGAD.' },
  { root: 'A', qualityId: 'sus4', frets: [7, 0, 0, 2, 0, 0], fingers: [3, 0, 0, 1, 0, 0], tips: 'Baixo em A com cordas centrais criando pedal modal.' },
];

export function getViolaoFretboardNotes(
  tuningId: ViolaoTuningId = 'standard',
  maxFret = 17
): FretboardPositionNote[] {
  const tuning = VIOLAO_TUNINGS[tuningId] || VIOLAO_TUNINGS.standard;
  const notes: FretboardPositionNote[] = [];

  for (let sIdx = 0; sIdx < tuning.strings.length; sIdx++) {
    const openMidi = noteToMidi(tuning.strings[sIdx]);
    for (let fret = 0; fret <= maxFret; fret++) {
      const midi = openMidi + fret;
      const resolved = midiToMusicNote(midi, tuningId === 'half-step-down');
      notes.push({
        stringIndex: sIdx,
        stringNumber: 6 - sIdx,
        fret,
        note: resolved.name,
        notePt: resolved.namePt,
        octave: resolved.octave ?? 3,
        midi,
        frequencyHz: resolved.frequencyHz ?? 110,
      });
    }
  }
  return notes;
}

export function generateViolaoChordsFor(
  rootInput: string,
  qualityId: MusicChordQualityId = 'major',
  tuningId: ViolaoTuningId = 'standard'
): ValidatedFretboardChord[] {
  const tuning = VIOLAO_TUNINGS[tuningId] || VIOLAO_TUNINGS.standard;
  const root = normalizeNoteName(rootInput);
  const rootSemi = getSemitoneIndex(root);
  const theoretical = calculateChord(root, qualityId);
  const results: ValidatedFretboardChord[] = [];
  const seenKeys = new Set<string>();

  const pushIfValid = (
    frets: number[],
    fingers: number[],
    voicingTag: ValidatedFretboardChord['voicingTag'],
    cagedForm: ValidatedFretboardChord['cagedForm'],
    inversionLabel: string,
    tips: string,
    barre?: { fret: number; fromString: number; toString: number }
  ) => {
    const key = frets.join(',');
    if (seenKeys.has(key)) return;
    const validation = validateFretboardChordPhysicalAndHarmonic({
      instrument: 'violao',
      root,
      qualityId,
      frets,
      fingers,
      tuningNotesWithOctave: tuning.strings,
      allowOmittedFifth: true,
    });
    if (!validation.isValid) return;

    seenKeys.add(key);
    const activeFrets = frets.filter((f) => f > 0);
    const minFret = activeFrets.length > 0 ? Math.min(...activeFrets) : 0;
    const region: ValidatedFretboardChord['region'] =
      minFret <= 4 ? 'aberta' : minFret <= 9 ? 'media' : 'aguda';

    results.push({
      id: `violao-${tuningId}-${root}-${qualityId}-${key}`,
      instrument: 'violao',
      symbol: theoretical.symbol,
      namePt: theoretical.namePt,
      root,
      qualityId,
      tuningId,
      frets,
      fingers,
      baseFret: Math.max(1, minFret),
      barre,
      cagedForm,
      voicingTag,
      region,
      inversion: inversionLabel,
      bassNote: validation.bassNote,
      notesTheoretical: theoretical.notes,
      notesPlayed: validation.notesPlayed,
      stringNotes: validation.stringNotes,
      isValid: true,
      validationErrors: [],
      tips,
    });
  };

  // 1. Open shapes & open slash inversions on standard tuning
  if (tuningId === 'standard') {
    for (const open of OPEN_CHORDS_STANDARD) {
      if (getSemitoneIndex(open.root) === rootSemi && open.qualityId === qualityId) {
        pushIfValid(
          open.frets,
          open.fingers,
          open.voicingTag || 'aberto',
          open.cagedForm,
          open.inversion || 'Fundamental',
          open.tips
        );
      }
    }

    // 2. Movable shapes across frets 1..15 (open, medium, high neck regions)
    for (const tpl of MOVABLE_TEMPLATES_STANDARD) {
      if (tpl.qualityId !== qualityId) continue;
      const openSemi = getSemitoneIndex(tuning.strings[tpl.rootStringIndex]);
      const baseAnchor = (((rootSemi - openSemi) % 12) + 12) % 12;

      for (const anchor of [baseAnchor, baseAnchor + 12]) {
        if (anchor === 0 || anchor > 14) continue;
        const frets = tpl.offsets.map((off) => (off === null ? -1 : anchor + off));
        if (frets.some((f) => f < -1 || f > 17)) continue;
        const barre = tpl.barreStrings
          ? { fret: anchor, fromString: tpl.barreStrings[0], toString: tpl.barreStrings[1] }
          : undefined;
        pushIfValid(
          frets,
          tpl.fingers,
          tpl.voicingTag,
          tpl.cagedForm,
          tpl.inversion || 'Fundamental',
          tpl.tips,
          barre
        );
      }
    }
  }

  // 3. DADGAD modal shapes
  if (tuningId === 'dadgad') {
    for (const shape of DADGAD_CHORDS) {
      if (getSemitoneIndex(shape.root) === rootSemi && shape.qualityId === qualityId) {
        pushIfValid(shape.frets, shape.fingers, 'aberto', null, 'Fundamental (DADGAD)', shape.tips);
      }
    }
  }

  // 4. Universal algorithmic 3/4-string voicing search across all tunings if fewer than 2 shapes found
  if (results.length < 2) {
    const chordSemis = new Set(MUSIC_CHORD_FORMULAS[qualityId].intervals.map((i) => (rootSemi + i) % 12));
    for (let baseFret = 1; baseFret <= 12 && results.length < 4; baseFret++) {
      const frets: number[] = [-1, -1, -1, -1, -1, -1];
      const fingers: number[] = [0, 0, 0, 0, 0, 0];
      let assignedFinger = 1;
      for (let s = 1; s < 6; s++) {
        const openSemi = getSemitoneIndex(tuning.strings[s]);
        for (let f = baseFret; f <= baseFret + 3; f++) {
          if (chordSemis.has((openSemi + f) % 12)) {
            frets[s] = f;
            fingers[s] = Math.min(4, assignedFinger++);
            break;
          }
        }
      }
      pushIfValid(
        frets,
        fingers,
        'movel',
        null,
        'Posição Móvel',
        `Forma móvel na região da ${baseFret}ª casa (${tuning.namePt}).`
      );
    }
  }

  return results;
}

export function getViolaoScaleBoxPositions(
  root: string,
  scaleId: string,
  tuningId: ViolaoTuningId = 'standard',
  fretRange: [number, number] = [0, 5]
): FretboardPositionNote[] {
  const scale = generateScale(root, scaleId);
  const scaleSemitones = new Set(scale.notes.map((n) => getSemitoneIndex(n)));
  const rootSemi = getSemitoneIndex(scale.root);

  return getViolaoFretboardNotes(tuningId, fretRange[1]).filter(
    (item) =>
      item.fret >= fretRange[0] &&
      item.fret <= fretRange[1] &&
      scaleSemitones.has(getSemitoneIndex(item.note))
  ).map((item) => ({
    ...item,
    isRoot: getSemitoneIndex(item.note) === rootSemi,
  }));
}
