// =============================================================
// GUITAR ACADEMY — PATCH V3.4: MOTOR DE INTELIGÊNCIA AUDITIVA
// src/academia/ouvido/earTrainingEngine.ts
//
// Biblioteca determinística e motor pedagógico para os 6 módulos:
// 1. Identificação de Notas (12 notas, oitavas, enarmonia, registros)
// 2. Intervalos (13 intervalos da oitava, asc/desc/simultâneo)
// 3. Reconhecimento de Acordes (catálogo oficial da guitarra + inversões)
// 4. Progressões Harmônicas (I-IV-V, I-V-vi-IV, ii-V-I, menores, cadências)
// 5. Transcrição Musical (melodias, frases, solos, comparação)
// 6. Percepção Rítmica (pulsação, subdivisões, tercinas, síncopes, compassos)
// =============================================================

import {
  EarTrainingExerciseStats,
  EarTrainingIndicatorId,
  EarTrainingLevel,
  EarTrainingModuleId,
  EarTrainingModuleProgress,
  EarTrainingSpacedItem,
  UserProgress,
} from '../../types';
import { getGuitarCatalog } from '../biblioteca/instruments/guitarra/guitarLibrary';
import { GuitarChordFamilyId, GuitarChordPosition } from '../biblioteca/instruments/guitarra/guitarTypes';

export interface EarTrainingModuleMeta {
  id: EarTrainingModuleId;
  indicatorId: EarTrainingIndicatorId;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  pedagogicalObjective: string;
  skillId: string;
}

export const EAR_TRAINING_MODULES: EarTrainingModuleMeta[] = [
  {
    id: 'note_recognition',
    indicatorId: 'note_recognition',
    order: 1,
    title: 'Identificação de Notas',
    shortTitle: 'Notas',
    subtitle: '12 notas cromáticas, oitavas, acidentes, enarmonia e memória tonal.',
    pedagogicalObjective: 'Reconhecer alturas exatas por audição, comparar com nota de referência e distinguir registros da guitarra.',
    skillId: 'skill-cipher-notes',
  },
  {
    id: 'intervals',
    indicatorId: 'intervals',
    order: 2,
    title: 'Intervalos',
    shortTitle: 'Intervalos',
    subtitle: 'Todos os 13 intervalos (Uníssono à 8ª) ascendentes, descendentes e simultâneos.',
    pedagogicalObjective: 'Identificar distâncias melódicas e harmônicas sem depender apenas da leitura visual no braço.',
    skillId: 'skill-ear-intervals',
  },
  {
    id: 'chord_recognition',
    indicatorId: 'chords',
    order: 3,
    title: 'Reconhecimento de Acordes',
    shortTitle: 'Acordes',
    subtitle: 'Tríades, dim/aug, sus, tétrades, extensões e inversões do catálogo oficial da guitarra.',
    pedagogicalObjective: 'Diferenciar qualidades harmônicas e identificar notas do baixo (inversões) em voicings reais de guitarra.',
    skillId: 'skill-triads-tetrads',
  },
  {
    id: 'progressions',
    indicatorId: 'progressions',
    order: 4,
    title: 'Progressões Harmônicas',
    shortTitle: 'Progressões',
    subtitle: 'I-IV-V, I-V-vi-IV, ii-V-I, progressões menores, cadências, funções e centro tonal.',
    pedagogicalObjective: 'Perceber movimento harmônico, tensão/resolução e centro tonal em sequências reais.',
    skillId: 'skill-harmonic-field',
  },
  {
    id: 'transcription',
    indicatorId: 'transcription',
    order: 5,
    title: 'Transcrição Musical',
    shortTitle: 'Transcrição',
    subtitle: 'Melodias curtas, frases de blues/rock e pequenos solos com comparação real.',
    pedagogicalObjective: 'Traduzir frases ouvidas em sequências de notas corretas ou executá-las na guitarra via microfone.',
    skillId: 'skill-solo-improvisation',
  },
  {
    id: 'rhythm',
    indicatorId: 'rhythm',
    order: 6,
    title: 'Percepção Rítmica',
    shortTitle: 'Ritmo',
    subtitle: 'Pulsação, semínimas, colcheias, semicolcheias, tercinas, síncopes e compassos.',
    pedagogicalObjective: 'Reconhecer subdivisões e reproduzir pulsos e síncopes com precisão temporal medida em ms.',
    skillId: 'skill-metronome-44',
  },
];

export const EAR_LEVEL_META: Record<
  EarTrainingLevel,
  {
    label: string;
    description: string;
    requirementHint: string;
  }
> = {
  iniciante: {
    label: 'Iniciante',
    description: 'Foco em referências claras, consonâncias fundamentais, tríades básicas e subdivisões diretas.',
    requirementHint: 'Disponível desde o início.',
  },
  intermediario: {
    label: 'Intermediário',
    description: 'Acidentes, intervalos descendentes, tétrades, inversões, cadências e síncopes.',
    requirementHint: 'Desbloqueado após comprovar ≥ 3 acertos com ≥ 75% de aproveitamento no nível Iniciante.',
  },
  avancado: {
    label: 'Avançado',
    description: 'Registros estendidos, intervalos simultâneos, extensões/alterados, solos e compassos compostos.',
    requirementHint: 'Desbloqueado após comprovar ≥ 3 acertos com ≥ 75% de aproveitamento no nível Intermediário.',
  },
};

export const EAR_INDICATOR_LABELS: Record<EarTrainingIndicatorId, string> = {
  note_recognition: 'Reconhecimento de Notas',
  intervals: 'Intervalos',
  chords: 'Acordes e Inversões',
  progressions: 'Progressões Harmônicas',
  transcription: 'Transcrição Musical',
  rhythm: 'Ritmo e Subdivisão',
};

// =============================================================
// 1. NÚCLEO DE ALTURAS, FREQUÊNCIAS EXATAS E ENARMONIA
// =============================================================
const CHROMATIC_SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const CHROMATIC_FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NOTE_SEMITONE_MAP: Record<string, number> = {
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

const NOTE_PT_NAMES: Record<string, string> = {
  C: 'Dó', 'C#': 'Dó#', Db: 'Réb', 'B#': 'Si#',
  D: 'Ré', 'D#': 'Ré#', Eb: 'Mib',
  E: 'Mi', Fb: 'Fáb',
  F: 'Fá', 'F#': 'Fá#', Gb: 'Solb', 'E#': 'Mi#',
  G: 'Sol', 'G#': 'Sol#', Ab: 'Láb',
  A: 'Lá', 'A#': 'Lá#', Bb: 'Sib',
  B: 'Si', Cb: 'Dób',
};

export function normalizeEarNoteName(input: string): string {
  const cleaned = String(input || '').trim().replace(/-?\d+$/, '');
  if (!cleaned) return '';
  const letter = cleaned.charAt(0).toUpperCase();
  const accidental = cleaned.slice(1);
  return `${letter}${accidental}`;
}

export function earNoteToSemitone(note: string): number {
  const norm = normalizeEarNoteName(note);
  const st = NOTE_SEMITONE_MAP[norm];
  if (st === undefined) {
    throw new Error(`Nota musical desconhecida no motor auditivo: ${note}`);
  }
  return st;
}

export function areEarNotesEnharmonic(noteA: string, noteB: string): boolean {
  try {
    return earNoteToSemitone(noteA) === earNoteToSemitone(noteB);
  } catch {
    return false;
  }
}

export function resolveEarNoteFrequency(
  note: string,
  octave: number
): {
  note: string;
  canonicalSharp: string;
  canonicalFlat: string;
  enharmonicAlt?: string;
  ptLabel: string;
  octave: number;
  midi: number;
  frequencyHz: number;
} {
  const norm = normalizeEarNoteName(note);
  const semitone = earNoteToSemitone(norm);
  // Ajuste de oitava para B# (equivale a C da oitava seguinte) e Cb (equivale a B da oitava anterior)
  let effectiveOctave = octave;
  if (norm === 'B#') effectiveOctave += 1;
  if (norm === 'Cb') effectiveOctave -= 1;

  const midi = (effectiveOctave + 1) * 12 + semitone;
  const frequencyHz = Number((440 * Math.pow(2, (midi - 69) / 12)).toFixed(2));
  const canonicalSharp = CHROMATIC_SHARPS[semitone];
  const canonicalFlat = CHROMATIC_FLATS[semitone];
  const enharmonicAlt =
    canonicalSharp !== canonicalFlat
      ? norm === canonicalFlat
        ? canonicalSharp
        : canonicalFlat
      : undefined;

  return {
    note: norm,
    canonicalSharp,
    canonicalFlat,
    enharmonicAlt,
    ptLabel: NOTE_PT_NAMES[norm] || NOTE_PT_NAMES[canonicalSharp] || norm,
    octave,
    midi,
    frequencyHz,
  };
}

export function midiToEarNote(midi: number, preferFlat = false): {
  note: string;
  octave: number;
  frequencyHz: number;
} {
  const semitone = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const note = preferFlat ? CHROMATIC_FLATS[semitone] : CHROMATIC_SHARPS[semitone];
  const frequencyHz = Number((440 * Math.pow(2, (midi - 69) / 12)).toFixed(2));
  return { note, octave, frequencyHz };
}

// =============================================================
// 2. DEFINIÇÃO CANÔNICA DOS 13 INTERVALOS DA OITAVA
// =============================================================
export type EarIntervalDirection = 'ascending' | 'descending' | 'harmonic';

export interface EarIntervalDef {
  id: string;
  semitones: number;
  shortName: string;
  namePt: string;
  character: string;
  guitarReference: string;
}

export const CANONICAL_EAR_INTERVALS: EarIntervalDef[] = [
  { id: '1J', semitones: 0, shortName: '1J', namePt: 'Uníssono', character: 'Identidade perfeita, mesma altura', guitarReference: 'Mesma casa e mesma corda (ou uníssono entre cordas)' },
  { id: '2m', semitones: 1, shortName: '2ªm', namePt: 'Segunda Menor', character: 'Meio-tom tenso e dramático', guitarReference: '1 casa acima na mesma corda' },
  { id: '2M', semitones: 2, shortName: '2ªM', namePt: 'Segunda Maior', character: 'Tom inteiro natural e melódico', guitarReference: '2 casas acima na mesma corda' },
  { id: '3m', semitones: 3, shortName: '3ªm', namePt: 'Terça Menor', character: 'Caráter menor, introspectivo', guitarReference: '3 casas acima (ou 2 casas abaixo na corda vizinha aguda)' },
  { id: '3M', semitones: 4, shortName: '3ªM', namePt: 'Terça Maior', character: 'Caráter maior, aberto e luminoso', guitarReference: '4 casas acima (ou 1 casa abaixo na corda vizinha)' },
  { id: '4J', semitones: 5, shortName: '4ªJ', namePt: 'Quarta Justa', character: 'Consonância aberta, suspensão sus4', guitarReference: 'Mesma casa na corda imediatamente mais aguda (exceto G→B)' },
  { id: 'TT', semitones: 6, shortName: 'Trítono', namePt: 'Trítono (4ªA / 5ªdim)', character: 'Máxima tensão harmônica, pede resolução', guitarReference: '1 casa à frente na corda mais aguda (ex: power chord b5)' },
  { id: '5J', semitones: 7, shortName: '5ªJ', namePt: 'Quinta Justa', character: 'Base do Power Chord, firme e estável', guitarReference: '2 casas à frente na corda mais aguda' },
  { id: '6m', semitones: 8, shortName: '6ªm', namePt: 'Sexta Menor', character: 'Melancólica e expressiva', guitarReference: '3 casas à frente na corda mais aguda' },
  { id: '6M', semitones: 9, shortName: '6ªM', namePt: 'Sexta Maior', character: 'Doce, blues/country e lírica', guitarReference: '4 casas à frente na corda mais aguda' },
  { id: '7m', semitones: 10, shortName: '7ªm', namePt: 'Sétima Menor', character: 'Tensão dominante/bluesy', guitarReference: 'Mesma casa pulando 1 corda (ex: 6ª→4ª)' },
  { id: '7M', semitones: 11, shortName: '7ªM', namePt: 'Sétima Maior', character: 'Sonoridade sofisticada, sensível ao repouso', guitarReference: '1 casa à frente pulando 1 corda' },
  { id: '8J', semitones: 12, shortName: '8ªJ', namePt: 'Oitava Justa', character: 'Mesma nota em registro superior/inferior', guitarReference: '2 casas à frente pulando 1 corda' },
];

// =============================================================
// 3. ESTRUTURA DE EXERCÍCIOS E DESAFIOS DETERMINÍSTICOS
// =============================================================
export interface EarNoteStep {
  note: string;
  octave: number;
  frequencyHz: number;
  durationBeats?: number;
}

export interface EarChordStep {
  symbol: string;
  degreeLabel?: string;
  functionLabel?: string;
  frequenciesHz: number[];
  notes: string[];
  inversion?: string;
  chordPositionId?: string;
}

export interface EarChallengeOption {
  id: string;
  label: string;
  sublabel?: string;
  enharmonicMatch?: string;
}

export interface EarTrainingChallenge {
  id: string;
  spacedKey: string;
  exerciseId: string;
  moduleId: EarTrainingModuleId;
  level: EarTrainingLevel;
  promptTitle: string;
  promptInstruction: string;
  referenceNote?: EarNoteStep;
  notes?: EarNoteStep[];
  intervalDirection?: EarIntervalDirection;
  intervalSemitones?: number;
  chordStep?: EarChordStep;
  progression?: {
    keyCenter: string;
    mode: 'major' | 'minor';
    romanNumerals: string[];
    chords: EarChordStep[];
  };
  rhythmPattern?: {
    timeSignature: '4/4' | '3/4' | '2/4' | '6/8';
    bpm: number;
    beatsPerMeasure: number;
    subdivisionLabel: string;
    notationGrid: string;
    beatOffsetsBeats: number[];
    measureCount: number;
  };
  options: EarChallengeOption[];
  correctOptionId: string;
  correctDisplayLabel: string;
  expectedNoteSequence?: string[]; // usado no Módulo 5 (Transcrição)
  explanation: string;
  guitarApplicationTip: string;
}

export interface EarTrainingExercise {
  id: string;
  moduleId: EarTrainingModuleId;
  level: EarTrainingLevel;
  title: string;
  subtitle: string;
  focusTags: string[];
  supportsMicComparison?: boolean;
  supportsTapTiming?: boolean;
  challenges: EarTrainingChallenge[];
}

// Helper interno para montar opções a partir do catálogo oficial da guitarra
function findCatalogChordVoicing(
  root: string,
  familyId: GuitarChordFamilyId,
  preferredInversion?: string
): GuitarChordPosition | undefined {
  const catalog = getGuitarCatalog('standard');
  const candidates = catalog.filter(
    (p) =>
      p.familyId === familyId &&
      (areEarNotesEnharmonic(p.root, root) || p.root === root)
  );
  if (candidates.length === 0) return undefined;
  if (preferredInversion) {
    const exactInv = candidates.find((p) => p.inversion === preferredInversion);
    if (exactInv) return exactInv;
  }
  const fundamental = candidates.find((p) => p.inversion === 'Fundamental');
  return fundamental || candidates[0];
}

function buildChordStepFromCatalog(
  root: string,
  octaveFallback: number,
  familyId: GuitarChordFamilyId,
  preferredInversion?: string,
  degreeLabel?: string,
  functionLabel?: string
): EarChordStep {
  const pos = findCatalogChordVoicing(root, familyId, preferredInversion);
  if (pos && pos.stringNotes.length >= 2) {
    return {
      symbol: pos.symbol,
      degreeLabel,
      functionLabel,
      frequenciesHz: pos.stringNotes.map((sn) => sn.frequencyHz),
      notes: pos.stringNotes.map((sn) => `${sn.note}${sn.octave}`),
      inversion: pos.inversion,
      chordPositionId: pos.id,
    };
  }
  // Fallback determinístico fiel à fórmula harmônica caso o voicing específico de inversão não exista no catálogo aberto
  const formulaMap: Record<string, number[]> = {
    major: [0, 4, 7],
    minor: [0, 3, 7],
    power: [0, 7, 12],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    '7': [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    m7b5: [0, 3, 6, 10],
    dim7: [0, 3, 6, 9],
    mMaj7: [0, 3, 7, 11],
    add9: [0, 4, 7, 14],
    '9': [0, 4, 7, 10, 14],
    maj9: [0, 4, 7, 11, 14],
    m9: [0, 3, 7, 10, 14],
    '6': [0, 4, 7, 9],
    m6: [0, 3, 7, 9],
    '6/9': [0, 4, 7, 9, 14],
    '11': [0, 4, 7, 10, 14, 17],
    '13': [0, 4, 7, 10, 14, 21],
    '7#9': [0, 4, 7, 10, 15],
    '7b9': [0, 4, 7, 10, 13],
    '7#5': [0, 4, 8, 10],
    '7sus4': [0, 5, 7, 10],
  };
  const rootInfo = resolveEarNoteFrequency(root, octaveFallback);
  const intervals = formulaMap[familyId] || [0, 4, 7];
  const notesWithMidi = intervals.map((st) => midiToEarNote(rootInfo.midi + st));
  const suffix = familyId === 'major' ? '' : familyId === 'minor' ? 'm' : familyId === 'power' ? '5' : familyId;
  return {
    symbol: `${root}${suffix}`,
    degreeLabel,
    functionLabel,
    frequenciesHz: notesWithMidi.map((n) => n.frequencyHz),
    notes: notesWithMidi.map((n) => `${n.note}${n.octave}`),
    inversion: 'Fundamental',
  };
}

// =============================================================
// CONSTRUÇÃO DOS 18 EXERCÍCIOS ESTRUTURADOS (6 MÓDULOS × 3 NÍVEIS)
// COM 54 DESAFIOS AUDITIVOS DETERMINÍSTICOS
// =============================================================
function noteChallenge(
  id: string,
  exerciseId: string,
  level: EarTrainingLevel,
  target: { note: string; octave: number },
  candidates: Array<{ note: string; octave?: number; label?: string; sublabel?: string }>,
  reference?: { note: string; octave: number },
  includeOctaveInAnswer = false,
  tip = 'Compare mentalmente a altura da nota ouvida com a nota de referência antes de olhar no braço.'
): EarTrainingChallenge {
  const resolved = resolveEarNoteFrequency(target.note, target.octave);
  const correctLabel = includeOctaveInAnswer
    ? `${resolved.note}${resolved.octave}`
    : resolved.enharmonicAlt
      ? `${resolved.canonicalSharp} / ${resolved.canonicalFlat}`
      : resolved.note;

  return {
    id,
    spacedKey: `note:${resolved.note}${resolved.octave}`,
    exerciseId,
    moduleId: 'note_recognition',
    level,
    promptTitle: includeOctaveInAnswer
      ? 'Identifique a nota e a oitava exata'
      : reference
        ? `Ouça a referência (${reference.note}${reference.octave}) e identifique a nota-alvo`
        : 'Identifique a nota musical ouvida',
    promptInstruction: includeOctaveInAnswer
      ? 'Distinga não apenas o nome da nota, mas também em qual registro/oitava da guitarra ela soa.'
      : 'Toque o exemplo, compare com a referência e selecione a nota correspondente.',
    referenceNote: reference
      ? { note: reference.note, octave: reference.octave, frequencyHz: resolveEarNoteFrequency(reference.note, reference.octave).frequencyHz }
      : undefined,
    notes: [{ note: resolved.note, octave: resolved.octave, frequencyHz: resolved.frequencyHz, durationBeats: 2 }],
    options: candidates.map((c) => {
      const cOct = c.octave ?? resolved.octave;
      const cInfo = resolveEarNoteFrequency(c.note, cOct);
      const optId = includeOctaveInAnswer ? `${cInfo.note}${cInfo.octave}` : cInfo.canonicalSharp;
      return {
        id: optId,
        label:
          c.label ||
          (includeOctaveInAnswer
            ? `${cInfo.note}${cInfo.octave}`
            : cInfo.enharmonicAlt
              ? `${cInfo.canonicalSharp} / ${cInfo.canonicalFlat}`
              : cInfo.note),
        sublabel: c.sublabel || `${cInfo.ptLabel}${includeOctaveInAnswer ? ` (${cInfo.frequencyHz} Hz)` : ''}`,
        enharmonicMatch: cInfo.canonicalFlat,
      };
    }),
    correctOptionId: includeOctaveInAnswer ? `${resolved.note}${resolved.octave}` : resolved.canonicalSharp,
    correctDisplayLabel: correctLabel,
    explanation: `A nota tocada foi ${resolved.note}${resolved.octave} (${resolved.ptLabel}, ${resolved.frequencyHz} Hz${resolved.enharmonicAlt ? `, enarmônica de ${resolved.enharmonicAlt}` : ''}).`,
    guitarApplicationTip: tip,
  };
}

function intervalChallenge(
  id: string,
  exerciseId: string,
  level: EarTrainingLevel,
  root: { note: string; octave: number },
  targetIntervalId: string,
  direction: EarIntervalDirection,
  candidateIntervalIds: string[]
): EarTrainingChallenge {
  const def = CANONICAL_EAR_INTERVALS.find((i) => i.id === targetIntervalId) || CANONICAL_EAR_INTERVALS[4];
  const rootInfo = resolveEarNoteFrequency(root.note, root.octave);
  const deltaSemitones = direction === 'descending' ? -def.semitones : def.semitones;
  const second = midiToEarNote(rootInfo.midi + deltaSemitones);

  const dirLabel =
    direction === 'ascending'
      ? 'Ascendente'
      : direction === 'descending'
        ? 'Descendente'
        : 'Simultâneo (Harmônico)';

  return {
    id,
    spacedKey: `interval:${def.id}:${direction}`,
    exerciseId,
    moduleId: 'intervals',
    level,
    promptTitle: `Identifique o intervalo (${dirLabel})`,
    promptInstruction:
      direction === 'harmonic'
        ? 'As duas notas soam juntas. Perceba o grau de consonância ou tensão entre elas.'
        : `Ouça a primeira nota (${rootInfo.note}${rootInfo.octave}) e identifique a distância até a segunda.`,
    referenceNote: { note: rootInfo.note, octave: rootInfo.octave, frequencyHz: rootInfo.frequencyHz },
    notes: [
      { note: rootInfo.note, octave: rootInfo.octave, frequencyHz: rootInfo.frequencyHz, durationBeats: 1 },
      { note: second.note, octave: second.octave, frequencyHz: second.frequencyHz, durationBeats: 1.5 },
    ],
    intervalDirection: direction,
    intervalSemitones: def.semitones,
    options: candidateIntervalIds.map((cid) => {
      const cDef = CANONICAL_EAR_INTERVALS.find((x) => x.id === cid)!;
      return {
        id: cDef.id,
        label: `${cDef.shortName} — ${cDef.namePt}`,
        sublabel: `${cDef.semitones} semitons · ${cDef.character}`,
      };
    }),
    correctOptionId: def.id,
    correctDisplayLabel: `${def.shortName} (${def.namePt})`,
    explanation: `Intervalo ${dirLabel.toLowerCase()} de ${def.namePt} (${def.semitones} semitons): ${rootInfo.note}${rootInfo.octave} → ${second.note}${second.octave}. ${def.character}.`,
    guitarApplicationTip: def.guitarReference,
  };
}

function chordChallenge(
  id: string,
  exerciseId: string,
  level: EarTrainingLevel,
  root: string,
  targetFamily: GuitarChordFamilyId,
  targetInversion: string | undefined,
  mode: 'quality' | 'inversion',
  optionsList: Array<{ id: string; label: string; sublabel: string }>
): EarTrainingChallenge {
  const step = buildChordStepFromCatalog(root, 3, targetFamily, targetInversion);
  const correctId = mode === 'inversion' ? (step.inversion || 'Fundamental') : targetFamily;
  const correctOpt = optionsList.find((o) => o.id === correctId) || optionsList[0];

  return {
    id,
    spacedKey: `chord:${mode}:${targetFamily}:${step.inversion || 'Fundamental'}`,
    exerciseId,
    moduleId: 'chord_recognition',
    level,
    promptTitle:
      mode === 'inversion'
        ? `Identifique a inversão do acorde (${step.symbol.split('/')[0]})`
        : 'Identifique a qualidade / extensão deste acorde de guitarra',
    promptInstruction:
      mode === 'inversion'
        ? 'Preste atenção especial na nota mais grave (baixo) do voicing executado na guitarra.'
        : 'Ouça o acorde em bloco ou dedilhado e reconheça sua cor harmônica (tríade, tétrade ou extensão).',
    chordStep: step,
    options: optionsList,
    correctOptionId: correctId,
    correctDisplayLabel: correctOpt.label,
    explanation: `Voicing real da guitarra: ${step.symbol} (${step.inversion || 'Fundamental'}). Notas soando do grave ao agudo: ${step.notes.join(' – ')}.`,
    guitarApplicationTip:
      mode === 'inversion'
        ? 'Cante a nota mais grave do acorde antes de conferir as notas agudas; o baixo define a inversão.'
        : 'Dedilhe o acorde lentamente (arpejo) no player para ouvir terça, quinta, sétima e tensões separadamente.',
  };
}

function progressionChallenge(
  id: string,
  exerciseId: string,
  level: EarTrainingLevel,
  keyCenter: string,
  mode: 'major' | 'minor',
  promptKind: 'progression' | 'cadence' | 'tonal_center' | 'function',
  romanNumerals: string[],
  chordDefs: Array<{ root: string; family: GuitarChordFamilyId; degree: string; fn: string }>,
  correctId: string,
  optionsList: Array<{ id: string; label: string; sublabel: string }>,
  explanation: string
): EarTrainingChallenge {
  const chords = chordDefs.map((c) =>
    buildChordStepFromCatalog(c.root, 3, c.family, 'Fundamental', c.degree, c.fn)
  );
  const refInfo = resolveEarNoteFrequency(keyCenter, 3);
  const titleByKind: Record<typeof promptKind, string> = {
    progression: 'Identifique a progressão harmônica ouvida',
    cadence: 'Reconheça o tipo de cadência harmônica',
    tonal_center: 'Identifique o centro tonal (tônica de repouso)',
    function: 'Qual a função harmônica do acorde final/alvo?',
  };

  const correctOpt = optionsList.find((o) => o.id === correctId) || optionsList[0];

  return {
    id,
    spacedKey: `prog:${promptKind}:${romanNumerals.join('-')}:${keyCenter}`,
    exerciseId,
    moduleId: 'progressions',
    level,
    promptTitle: titleByKind[promptKind],
    promptInstruction:
      promptKind === 'tonal_center'
        ? 'Ouça a sequência completa e perceba em qual acorde a frase parece "voltar para casa".'
        : 'Acompanhe o movimento do baixo e o grau de tensão/resolução entre os acordes.',
    referenceNote: { note: refInfo.note, octave: refInfo.octave, frequencyHz: refInfo.frequencyHz },
    progression: {
      keyCenter,
      mode,
      romanNumerals,
      chords,
    },
    options: optionsList,
    correctOptionId: correctId,
    correctDisplayLabel: correctOpt.label,
    explanation: `${explanation} (${romanNumerals.join(' – ')} em ${keyCenter}${mode === 'minor' ? 'm' : ''}: ${chords.map((c) => c.symbol).join(' → ')}).`,
    guitarApplicationTip: 'Acompanhe o movimento da nota mais grave (tônica de cada acorde) na 6ª e 5ª cordas.',
  };
}

function transcriptionChallenge(
  id: string,
  exerciseId: string,
  level: EarTrainingLevel,
  title: string,
  rawNotes: Array<{ note: string; octave: number; beats?: number }>,
  keyLabel: string,
  distractorSequences: Array<{ id: string; seq: string[]; desc: string }>,
  fretHint: string
): EarTrainingChallenge {
  const resolvedNotes: EarNoteStep[] = rawNotes.map((n) => {
    const info = resolveEarNoteFrequency(n.note, n.octave);
    return {
      note: info.note,
      octave: info.octave,
      frequencyHz: info.frequencyHz,
      durationBeats: n.beats ?? 1,
    };
  });
  const canonicalSeq = resolvedNotes.map((n) => n.note);
  const ref = resolvedNotes[0];

  return {
    id,
    spacedKey: `trans:${canonicalSeq.join('-')}`,
    exerciseId,
    moduleId: 'transcription',
    level,
    promptTitle: title,
    promptInstruction: `Tom de referência: ${keyLabel}. Ouça a frase, transcreva a sequência exata de notas ou toque na guitarra real via microfone.`,
    referenceNote: { note: ref.note, octave: ref.octave, frequencyHz: ref.frequencyHz },
    notes: resolvedNotes,
    expectedNoteSequence: canonicalSeq,
    options: [
      { id: canonicalSeq.join('-'), label: canonicalSeq.join(' → '), sublabel: `Frase correta em ${keyLabel}` },
      ...distractorSequences.map((d) => ({
        id: d.seq.join('-'),
        label: d.seq.join(' → '),
        sublabel: d.desc,
      })),
    ],
    correctOptionId: canonicalSeq.join('-'),
    correctDisplayLabel: canonicalSeq.join(' → '),
    explanation: `Frase de referência: ${resolvedNotes.map((n) => `${n.note}${n.octave}`).join(' → ')} (${keyLabel}).`,
    guitarApplicationTip: fretHint,
  };
}

function rhythmChallenge(
  id: string,
  exerciseId: string,
  level: EarTrainingLevel,
  title: string,
  pattern: NonNullable<EarTrainingChallenge['rhythmPattern']>,
  correctId: string,
  optionsList: Array<{ id: string; label: string; sublabel: string }>,
  explanation: string
): EarTrainingChallenge {
  const correctOpt = optionsList.find((o) => o.id === correctId) || optionsList[0];
  return {
    id,
    spacedKey: `rhythm:${pattern.timeSignature}:${pattern.subdivisionLabel}`,
    exerciseId,
    moduleId: 'rhythm',
    level,
    promptTitle: title,
    promptInstruction: `Andamento ${pattern.bpm} BPM (${pattern.timeSignature}). Ouça o clique de referência e reconheça o padrão ou reproduza no botão de Tap Rítmico.`,
    rhythmPattern: pattern,
    options: optionsList,
    correctOptionId: correctId,
    correctDisplayLabel: correctOpt.label,
    explanation: `${explanation} Contagem: ${pattern.notationGrid}.`,
    guitarApplicationTip: 'Mantenha o pulso constante com o pé ou balanço do braço de palhetada mesmo nas pausas e síncopes.',
  };
}

export const EAR_TRAINING_EXERCISES: EarTrainingExercise[] = [
  // =========================================================
  // MÓDULO 1 — IDENTIFICAÇÃO DE NOTAS (3 NÍVEIS)
  // =========================================================
  {
    id: 'ear-notes-iniciante',
    moduleId: 'note_recognition',
    level: 'iniciante',
    title: 'Notas Naturais & Cordas Soltas da Guitarra',
    subtitle: 'Reconheça as notas naturais e compare cada som com a nota de referência.',
    focusTags: ['C-D-E-F-G-A-B', 'Cordas Soltas', 'Referência Tonal'],
    challenges: [
      noteChallenge(
        'note-init-1',
        'ear-notes-iniciante',
        'iniciante',
        { note: 'E', octave: 2 },
        [
          { note: 'E', octave: 2, sublabel: 'Mi grave — 6ª corda solta' },
          { note: 'A', octave: 2, sublabel: 'Lá — 5ª corda solta' },
          { note: 'D', octave: 3, sublabel: 'Ré — 4ª corda solta' },
          { note: 'G', octave: 3, sublabel: 'Sol — 3ª corda solta' },
        ],
        { note: 'A', octave: 2 },
        false,
        'A 6ª corda solta (E2 = 82.41 Hz) é uma quarta abaixo da referência A2.'
      ),
      noteChallenge(
        'note-init-2',
        'ear-notes-iniciante',
        'iniciante',
        { note: 'C', octave: 4 },
        [
          { note: 'C', octave: 4 },
          { note: 'D', octave: 4 },
          { note: 'E', octave: 4 },
          { note: 'G', octave: 4 },
        ],
        { note: 'A', octave: 4 },
        false,
        'C4 (Dó central = 261.63 Hz) corresponde à 2ª corda casa 1 ou 3ª corda casa 5.'
      ),
      noteChallenge(
        'note-init-3',
        'ear-notes-iniciante',
        'iniciante',
        { note: 'G', octave: 3 },
        [
          { note: 'D', octave: 3 },
          { note: 'F', octave: 3 },
          { note: 'G', octave: 3 },
          { note: 'B', octave: 3 },
        ],
        { note: 'C', octave: 4 },
        false,
        'G3 (196.00 Hz) é a 3ª corda solta da guitarra.'
      ),
    ],
  },
  {
    id: 'ear-notes-intermediario',
    moduleId: 'note_recognition',
    level: 'intermediario',
    title: '12 Notas Cromáticas, Acidentes e Enarmonia',
    subtitle: 'Distinga sustenidos, bemóis e equivalências enarmônicas a partir de uma referência.',
    focusTags: ['12 Notas', 'Acidentes #/b', 'Enarmonia'],
    challenges: [
      noteChallenge(
        'note-inter-1',
        'ear-notes-intermediario',
        'intermediario',
        { note: 'F#', octave: 3 },
        [
          { note: 'F', octave: 3 },
          { note: 'F#', octave: 3 },
          { note: 'G', octave: 3 },
          { note: 'G#', octave: 3 },
        ],
        { note: 'E', octave: 3 },
        false,
        'F#3 (enarmônica de Gb3) está um tom acima de E3 (4ª corda casa 4).'
      ),
      noteChallenge(
        'note-inter-2',
        'ear-notes-intermediario',
        'intermediario',
        { note: 'Bb', octave: 3 },
        [
          { note: 'A', octave: 3 },
          { note: 'Bb', octave: 3 },
          { note: 'B', octave: 3 },
          { note: 'C', octave: 4 },
        ],
        { note: 'G', octave: 3 },
        false,
        'Bb3 / A#3 forma uma terça menor acima da 3ª corda solta G3 (casa 3 na 3ª corda).'
      ),
      noteChallenge(
        'note-inter-3',
        'ear-notes-intermediario',
        'intermediario',
        { note: 'C#', octave: 4 },
        [
          { note: 'C', octave: 4 },
          { note: 'C#', octave: 4 },
          { note: 'D', octave: 4 },
          { note: 'Eb', octave: 4 },
        ],
        { note: 'A', octave: 3 },
        false,
        'C#4 / Db4 é a terça maior de Lá (2ª corda casa 2).'
      ),
    ],
  },
  {
    id: 'ear-notes-avancado',
    moduleId: 'note_recognition',
    level: 'avancado',
    title: 'Oitavas & Diferenciação de Registros',
    subtitle: 'Identifique exatamente a nota e sua oitava nos registros grave, médio e agudo.',
    focusTags: ['Oitavas E2–E5', 'Registros', 'Memória Tonal'],
    challenges: [
      noteChallenge(
        'note-adv-1',
        'ear-notes-avancado',
        'avancado',
        { note: 'E', octave: 4 },
        [
          { note: 'E', octave: 2, sublabel: 'Mi2 — 6ª corda solta (82.41 Hz)' },
          { note: 'E', octave: 3, sublabel: 'Mi3 — 4ª corda casa 2 (164.81 Hz)' },
          { note: 'E', octave: 4, sublabel: 'Mi4 — 1ª corda solta (329.63 Hz)' },
          { note: 'B', octave: 3, sublabel: 'Si3 — 2ª corda solta (246.94 Hz)' },
        ],
        { note: 'A', octave: 3 },
        true,
        'E4 (329.63 Hz) é a 1ª corda solta da guitarra.'
      ),
      noteChallenge(
        'note-adv-2',
        'ear-notes-avancado',
        'avancado',
        { note: 'G#', octave: 4 },
        [
          { note: 'G#', octave: 3, sublabel: 'Sol#3 — 3ª corda casa 1 (207.65 Hz)' },
          { note: 'G#', octave: 4, sublabel: 'Sol#4 — 1ª corda casa 4 (415.30 Hz)' },
          { note: 'A', octave: 4, sublabel: 'Lá4 — Diapasão (440.00 Hz)' },
          { note: 'F#', octave: 4, sublabel: 'Fá#4 — 1ª corda casa 2 (369.99 Hz)' },
        ],
        { note: 'A', octave: 4 },
        true,
        'G#4 / Ab4 fica apenas meio tom abaixo do Lá 440 Hz.'
      ),
      noteChallenge(
        'note-adv-3',
        'ear-notes-avancado',
        'avancado',
        { note: 'D', octave: 5 },
        [
          { note: 'D', octave: 3, sublabel: 'Ré3 — 4ª corda solta (146.83 Hz)' },
          { note: 'D', octave: 4, sublabel: 'Ré4 — 2ª corda casa 3 (293.66 Hz)' },
          { note: 'D', octave: 5, sublabel: 'Ré5 — 1ª corda casa 10 (587.33 Hz)' },
          { note: 'C', octave: 5, sublabel: 'Dó5 — 1ª corda casa 8 (523.25 Hz)' },
        ],
        { note: 'E', octave: 4 },
        true,
        'D5 (587.33 Hz) soa no registro agudo da região média-alta (1ª corda casa 10).'
      ),
    ],
  },

  // =========================================================
  // MÓDULO 2 — INTERVALOS (13 INTERVALOS, ASC / DESC / HARMÔNICO)
  // =========================================================
  {
    id: 'ear-intervals-iniciante',
    moduleId: 'intervals',
    level: 'iniciante',
    title: 'Consonâncias & Intervalos Melódicos Básicos',
    subtitle: 'Uníssono, 2ªM, 3ªm, 3ªM, 4ªJ, 5ªJ e 8ªJ em movimento ascendente.',
    focusTags: ['Ascendente', '1J · 3m · 3M · 4J · 5J · 8J'],
    challenges: [
      intervalChallenge('int-init-1', 'ear-intervals-iniciante', 'iniciante', { note: 'C', octave: 4 }, '3M', 'ascending', ['2M', '3m', '3M', '5J']),
      intervalChallenge('int-init-2', 'ear-intervals-iniciante', 'iniciante', { note: 'A', octave: 3 }, '5J', 'ascending', ['3M', '4J', '5J', '8J']),
      intervalChallenge('int-init-3', 'ear-intervals-iniciante', 'iniciante', { note: 'E', octave: 3 }, '1J', 'ascending', ['1J', '2m', '2M', '4J']),
    ],
  },
  {
    id: 'ear-intervals-intermediario',
    moduleId: 'intervals',
    level: 'intermediario',
    title: 'Intervalos Descendentes, Trítono, Sextas e Sétimas',
    subtitle: 'Reconheça saltos descendentes e tensões características (2m, Trítono, 6m, 6M, 7m, 7M).',
    focusTags: ['Descendente', 'Trítono · Sextas · Sétimas'],
    challenges: [
      intervalChallenge('int-inter-1', 'ear-intervals-intermediario', 'intermediario', { note: 'G', octave: 4 }, '3m', 'descending', ['2M', '3m', '3M', '4J']),
      intervalChallenge('int-inter-2', 'ear-intervals-intermediario', 'intermediario', { note: 'C', octave: 4 }, 'TT', 'ascending', ['4J', 'TT', '5J', '6m']),
      intervalChallenge('int-inter-3', 'ear-intervals-intermediario', 'intermediario', { note: 'D', octave: 4 }, '6M', 'descending', ['6m', '6M', '7m', '7M']),
    ],
  },
  {
    id: 'ear-intervals-avancado',
    moduleId: 'intervals',
    level: 'avancado',
    title: 'Intervalos Simultâneos & Sétimas/Segundas Finas',
    subtitle: 'Notas tocadas simultaneamente (harmônicas) cobrindo todos os 13 intervalos da oitava.',
    focusTags: ['Simultâneo (Harmônico)', '2m · 6m · 7m · 7M · 8J'],
    challenges: [
      intervalChallenge('int-adv-1', 'ear-intervals-avancado', 'avancado', { note: 'A', octave: 3 }, '7m', 'harmonic', ['6M', '7m', '7M', '8J']),
      intervalChallenge('int-adv-2', 'ear-intervals-avancado', 'avancado', { note: 'E', octave: 3 }, '2m', 'harmonic', ['1J', '2m', '2M', 'TT']),
      intervalChallenge('int-adv-3', 'ear-intervals-avancado', 'avancado', { note: 'F', octave: 3 }, '7M', 'harmonic', ['6m', '6M', '7m', '7M']),
    ],
  },

  // =========================================================
  // MÓDULO 3 — RECONHECIMENTO DE ACORDES (CATÁLOGO OFICIAL DA GUITARRA)
  // =========================================================
  {
    id: 'ear-chords-iniciante',
    moduleId: 'chord_recognition',
    level: 'iniciante',
    title: 'Tríades, Power Chords & Suspensos na Guitarra',
    subtitle: 'Diferencie acordes Maiores, Menores, Diminutos, Aumentados, Sus2/Sus4 e Power Chords.',
    focusTags: ['Catálogo Oficial', 'Tríades · Sus · Dim · Aug'],
    challenges: [
      chordChallenge('chord-init-1', 'ear-chords-iniciante', 'iniciante', 'C', 'major', 'Fundamental', 'quality', [
        { id: 'major', label: 'Tríade Maior', sublabel: 'Fórmula R – 3 – 5 (alegre e estável)' },
        { id: 'minor', label: 'Tríade Menor', sublabel: 'Fórmula R – b3 – 5 (melancólica)' },
        { id: 'dim', label: 'Tríade Diminuta (dim)', sublabel: 'Fórmula R – b3 – b5 (tensa)' },
        { id: 'sus4', label: 'Suspenso (sus4)', sublabel: 'Fórmula R – 4 – 5 (sem terça)' },
      ]),
      chordChallenge('chord-init-2', 'ear-chords-iniciante', 'iniciante', 'A', 'sus2', 'Fundamental', 'quality', [
        { id: 'major', label: 'Tríade Maior', sublabel: 'R – 3 – 5' },
        { id: 'minor', label: 'Tríade Menor', sublabel: 'R – b3 – 5' },
        { id: 'sus2', label: 'Suspenso (sus2)', sublabel: 'R – 2 – 5 (aberto e flutuante)' },
        { id: 'power', label: 'Power Chord (5)', sublabel: 'R – 5 (neutro, sem 2ª nem 3ª)' },
      ]),
      chordChallenge('chord-init-3', 'ear-chords-iniciante', 'iniciante', 'E', 'aug', 'Fundamental', 'quality', [
        { id: 'major', label: 'Tríade Maior', sublabel: 'R – 3 – 5' },
        { id: 'dim', label: 'Diminuto (dim)', sublabel: 'R – b3 – b5' },
        { id: 'aug', label: 'Aumentado (aug / +)', sublabel: 'R – 3 – #5 (simétrico e expansivo)' },
        { id: 'sus4', label: 'Suspenso (sus4)', sublabel: 'R – 4 – 5' },
      ]),
    ],
  },
  {
    id: 'ear-chords-intermediario',
    moduleId: 'chord_recognition',
    level: 'intermediario',
    title: 'Tétrades & Inversões de Tríades no Braço',
    subtitle: 'Distinga Dominante (7), Maj7, m7, m7(b5) e reconheça 1ª e 2ª inversão pelo baixo.',
    focusTags: ['Tétrades', 'Inversões', 'Baixo Real'],
    challenges: [
      chordChallenge('chord-inter-1', 'ear-chords-intermediario', 'intermediario', 'G', '7', 'Fundamental', 'quality', [
        { id: '7', label: 'Dominante (7)', sublabel: 'R – 3 – 5 – b7 (trítono interno)' },
        { id: 'maj7', label: 'Maior com 7ª Maior (maj7)', sublabel: 'R – 3 – 5 – 7 (suave e luminoso)' },
        { id: 'm7', label: 'Menor com 7ª Menor (m7)', sublabel: 'R – b3 – 5 – b7 (soul/jazz)' },
        { id: 'm7b5', label: 'Meio-Diminuto (m7b5)', sublabel: 'R – b3 – b5 – b7' },
      ]),
      chordChallenge('chord-inter-2', 'ear-chords-intermediario', 'intermediario', 'C', 'major', '1ª Inversão', 'inversion', [
        { id: 'Fundamental', label: 'Posição Fundamental', sublabel: 'Tônica (R) no baixo' },
        { id: '1ª Inversão', label: '1ª Inversão (/3ª)', sublabel: 'Terça do acorde no baixo' },
        { id: '2ª Inversão', label: '2ª Inversão (/5ª)', sublabel: 'Quinta do acorde no baixo' },
      ]),
      chordChallenge('chord-inter-3', 'ear-chords-intermediario', 'intermediario', 'D', 'm7b5', 'Fundamental', 'quality', [
        { id: 'm7', label: 'Menor com 7ª (m7)', sublabel: 'R – b3 – 5 – b7' },
        { id: 'm7b5', label: 'Meio-Diminuto (m7b5)', sublabel: 'R – b3 – b5 – b7' },
        { id: 'dim7', label: 'Diminuto com 7ª (dim7)', sublabel: 'R – b3 – b5 – bb7' },
        { id: 'maj7', label: 'Maior com 7ª Maior (maj7)', sublabel: 'R – 3 – 5 – 7' },
      ]),
    ],
  },
  {
    id: 'ear-chords-avancado',
    moduleId: 'chord_recognition',
    level: 'avancado',
    title: 'Extensões, Alterados & Inversões Avançadas',
    subtitle: 'Reconheça add9, 9, 13, 7#9 e distinga fundamental × inversões em voicings agudos.',
    focusTags: ['Extensões 9/11/13', 'Alterados', 'Inversões'],
    challenges: [
      chordChallenge('chord-adv-1', 'ear-chords-avancado', 'avancado', 'C', 'add9', 'Fundamental', 'quality', [
        { id: 'add9', label: 'Tríade com 9ª adicionada (add9)', sublabel: 'R – 3 – 5 – 9 (sem 7ª)' },
        { id: '9', label: 'Dominante com 9ª (9)', sublabel: 'R – 3 – 5 – b7 – 9' },
        { id: 'maj9', label: 'Maior com 7ªM e 9ª (maj9)', sublabel: 'R – 3 – 5 – 7 – 9' },
        { id: '6/9', label: 'Sexta e Nona (6/9)', sublabel: 'R – 3 – 5 – 6 – 9' },
      ]),
      chordChallenge('chord-adv-2', 'ear-chords-avancado', 'avancado', 'E', '7#9', 'Fundamental', 'quality', [
        { id: '7', label: 'Dominante Simples (7)', sublabel: 'R – 3 – 5 – b7' },
        { id: '7b9', label: 'Dominante 7(b9)', sublabel: 'R – 3 – 5 – b7 – b9' },
        { id: '7#9', label: 'Acorde Hendrix 7(#9)', sublabel: 'R – 3 – 5 – b7 – #9' },
        { id: '13', label: 'Dominante com 13ª (13)', sublabel: 'R – 3 – 5 – b7 – 9 – 13' },
      ]),
      chordChallenge('chord-adv-3', 'ear-chords-avancado', 'avancado', 'G', 'major', '2ª Inversão', 'inversion', [
        { id: 'Fundamental', label: 'Posição Fundamental', sublabel: 'Baixo na Fundamental' },
        { id: '1ª Inversão', label: '1ª Inversão (/3ª)', sublabel: 'Baixo na Terça' },
        { id: '2ª Inversão', label: '2ª Inversão (/5ª)', sublabel: 'Baixo na Quinta' },
      ]),
    ],
  },

  // =========================================================
  // MÓDULO 4 — PROGRESSÕES HARMÔNICAS & CADÊNCIAS
  // =========================================================
  {
    id: 'ear-prog-iniciante',
    moduleId: 'progressions',
    level: 'iniciante',
    title: 'Progressões Maiores & Centro Tonal (I–IV–V)',
    subtitle: 'Reconheça I–IV–V, I–V–vi–IV e encontre o acorde de repouso (Tônica).',
    focusTags: ['I-IV-V', 'I-V-vi-IV', 'Centro Tonal'],
    challenges: [
      progressionChallenge(
        'prog-init-1',
        'ear-prog-iniciante',
        'iniciante',
        'C',
        'major',
        'progression',
        ['I', 'IV', 'V', 'I'],
        [
          { root: 'C', family: 'major', degree: 'I', fn: 'Tônica' },
          { root: 'F', family: 'major', degree: 'IV', fn: 'Subdominante' },
          { root: 'G', family: 'major', degree: 'V', fn: 'Dominante' },
          { root: 'C', family: 'major', degree: 'I', fn: 'Tônica' },
        ],
        'I-IV-V-I',
        [
          { id: 'I-IV-V-I', label: 'I – IV – V – I', sublabel: 'Progressão maior clássica de 3 acordes' },
          { id: 'I-V-vi-IV', label: 'I – V – vi – IV', sublabel: 'Progressão Pop com relativo menor' },
          { id: 'ii-V-I', label: 'ii – V – I', sublabel: 'Cadência preparatória de Jazz/MPB' },
          { id: 'i-iv-v-i', label: 'i – iv – v – i', sublabel: 'Progressão em modo menor' },
        ],
        'Os três acordes são maiores, culminando na dominante V resolvendo em I.'
      ),
      progressionChallenge(
        'prog-init-2',
        'ear-prog-iniciante',
        'iniciante',
        'G',
        'major',
        'progression',
        ['I', 'V', 'vi', 'IV'],
        [
          { root: 'G', family: 'major', degree: 'I', fn: 'Tônica' },
          { root: 'D', family: 'major', degree: 'V', fn: 'Dominante' },
          { root: 'E', family: 'minor', degree: 'vi', fn: 'Relativo Menor (Tônica)' },
          { root: 'C', family: 'major', degree: 'IV', fn: 'Subdominante' },
        ],
        'I-V-vi-IV',
        [
          { id: 'I-IV-V-I', label: 'I – IV – V – I', sublabel: 'Apenas acordes maiores' },
          { id: 'I-V-vi-IV', label: 'I – V – vi – IV', sublabel: 'Terceiro acorde menor (vi)' },
          { id: 'I-vi-IV-V', label: 'I – vi – IV – V', sublabel: 'Anos 50 (segundo acorde menor)' },
          { id: 'ii-V-I', label: 'ii – V – I', sublabel: 'Começa em acorde menor (ii)' },
        ],
        'O 3º acorde cai para o relativo menor (vi), criando a sonoridade característica do Pop/Rock.'
      ),
      progressionChallenge(
        'prog-init-3',
        'ear-prog-iniciante',
        'iniciante',
        'A',
        'major',
        'tonal_center',
        ['IV', 'V', 'I'],
        [
          { root: 'D', family: 'major', degree: 'IV', fn: 'Subdominante' },
          { root: 'E', family: 'major', degree: 'V', fn: 'Dominante' },
          { root: 'A', family: 'major', degree: 'I', fn: 'Tônica' },
        ],
        'A',
        [
          { id: 'C', label: 'Dó Maior (C)', sublabel: 'Tônica em C' },
          { id: 'G', label: 'Sol Maior (G)', sublabel: 'Tônica em G' },
          { id: 'A', label: 'Lá Maior (A)', sublabel: 'Tônica em A (repouso final)' },
          { id: 'D', label: 'Ré Maior (D)', sublabel: 'Tônica em D' },
        ],
        'A sequência parte do IV (D) e V (E) e repousa de forma conclusiva em Lá Maior (A).'
      ),
    ],
  },
  {
    id: 'ear-prog-intermediario',
    moduleId: 'progressions',
    level: 'intermediario',
    title: 'Cadência ii–V–I, Progressões Menores & Funções',
    subtitle: 'Identifique ii–V–I, progressões menores (i–VI–III–VII) e funções T/S/D.',
    focusTags: ['ii-V-I', 'Modo Menor', 'Funções Harmônicas'],
    challenges: [
      progressionChallenge(
        'prog-inter-1',
        'ear-prog-intermediario',
        'intermediario',
        'C',
        'major',
        'progression',
        ['ii', 'V', 'I'],
        [
          { root: 'D', family: 'm7', degree: 'ii7', fn: 'Subdominante' },
          { root: 'G', family: '7', degree: 'V7', fn: 'Dominante' },
          { root: 'C', family: 'maj7', degree: 'Imaj7', fn: 'Tônica' },
        ],
        'ii-V-I',
        [
          { id: 'I-IV-V', label: 'I – IV – V', sublabel: 'Começa maior (tônica) e termina tenso' },
          { id: 'ii-V-I', label: 'ii7 – V7 – Imaj7', sublabel: 'Subdominante menor → Dominante → Tônica' },
          { id: 'I-V-vi-IV', label: 'I – V – vi – IV', sublabel: 'Sequência de 4 acordes pop' },
          { id: 'i-iv-V', label: 'i – iv – V', sublabel: 'Resolve em tônica menor' },
        ],
        'O primeiro acorde já é menor com 7ª (ii7), preparando a dominante V7 que resolve em Imaj7.'
      ),
      progressionChallenge(
        'prog-inter-2',
        'ear-prog-intermediario',
        'intermediario',
        'A',
        'minor',
        'progression',
        ['i', 'VI', 'III', 'VII'],
        [
          { root: 'A', family: 'minor', degree: 'i', fn: 'Tônica Menor' },
          { root: 'F', family: 'major', degree: 'VI', fn: 'Subdominante' },
          { root: 'C', family: 'major', degree: 'III', fn: 'Mediante' },
          { root: 'G', family: 'major', degree: 'VII', fn: 'Subtônica' },
        ],
        'i-VI-III-VII',
        [
          { id: 'i-VI-III-VII', label: 'i – VI – III – VII', sublabel: 'Progressão menor épica (Andaluza/Pop)' },
          { id: 'I-IV-V-I', label: 'I – IV – V – I', sublabel: 'Progressão maior tradicional' },
          { id: 'i-iv-V-i', label: 'i – iv – V – i', sublabel: 'Menor harmônica com dominante V7' },
          { id: 'ii-V-I', label: 'ii – V – I', sublabel: 'Cadência jazz maior' },
        ],
        'Inicia em acorde menor (Am) seguido de três acordes maiores descendo/subindo diatonicamente (F – C – G).'
      ),
      progressionChallenge(
        'prog-inter-3',
        'ear-prog-intermediario',
        'intermediario',
        'E',
        'major',
        'function',
        ['I', 'ii', 'V7'],
        [
          { root: 'E', family: 'major', degree: 'I', fn: 'Tônica' },
          { root: 'F#', family: 'm7', degree: 'ii7', fn: 'Subdominante' },
          { root: 'B', family: '7', degree: 'V7', fn: 'Dominante' },
        ],
        'Dominante',
        [
          { id: 'Tonica', label: 'Tônica (I)', sublabel: 'Repouso e estabilidade total' },
          { id: 'Subdominante', label: 'Subdominante (IV / ii)', sublabel: 'Afastamento moderado sem trítono dominante' },
          { id: 'Dominante', label: 'Dominante (V7)', sublabel: 'Máxima tensão com trítono pedindo resolução na tônica' },
        ],
        'O acorde final B7 (V7) contém o trítono (D#–A) exigindo resolução imediata em E.'
      ),
    ],
  },
  {
    id: 'ear-prog-avancado',
    moduleId: 'progressions',
    level: 'avancado',
    title: 'Cadências (Autêntica, Plagal, Engano) & Tonalidade',
    subtitle: 'Diferencie cadência autêntica (V–I), plagal (IV–I), de engano (V–vi) e meia cadência.',
    focusTags: ['Cadências', 'Engano V–vi', 'Meia Cadência'],
    challenges: [
      progressionChallenge(
        'prog-adv-1',
        'ear-prog-avancado',
        'avancado',
        'C',
        'major',
        'cadence',
        ['I', 'IV', 'V7', 'vi'],
        [
          { root: 'C', family: 'major', degree: 'I', fn: 'Tônica' },
          { root: 'F', family: 'major', degree: 'IV', fn: 'Subdominante' },
          { root: 'G', family: '7', degree: 'V7', fn: 'Dominante' },
          { root: 'A', family: 'minor', degree: 'vi', fn: 'Resolução de Engano' },
        ],
        'engano',
        [
          { id: 'autentica', label: 'Cadência Autêntica (V7 → I)', sublabel: 'Resolve na Tônica Maior esperada' },
          { id: 'plagal', label: 'Cadência Plagal (IV → I)', sublabel: 'Movimento suave "Amém" sem V7' },
          { id: 'engano', label: 'Cadência de Engano (V7 → vi)', sublabel: 'Surpresa: dominante desvia para o relativo menor' },
          { id: 'meia', label: 'Meia Cadência (→ V)', sublabel: 'Termina suspensa sobre a Dominante' },
        ],
        'Em vez de resolver G7 em C, o acorde final desvia para o relativo menor Am (vi) — cadência de engano.'
      ),
      progressionChallenge(
        'prog-adv-2',
        'ear-prog-avancado',
        'avancado',
        'D',
        'major',
        'cadence',
        ['I', 'IV', 'I'],
        [
          { root: 'D', family: 'major', degree: 'I', fn: 'Tônica' },
          { root: 'G', family: 'major', degree: 'IV', fn: 'Subdominante' },
          { root: 'D', family: 'major', degree: 'I', fn: 'Tônica' },
        ],
        'plagal',
        [
          { id: 'autentica', label: 'Cadência Autêntica (V7 → I)', sublabel: 'Forte atração de sensível' },
          { id: 'plagal', label: 'Cadência Plagal (IV → I)', sublabel: 'Resolução subdominante suave' },
          { id: 'engano', label: 'Cadência de Engano (V → vi)', sublabel: 'Desvio para acorde menor' },
          { id: 'meia', label: 'Meia Cadência (→ V)', sublabel: 'Pausa tensa sem resolver' },
        ],
        'A cadência retorna ao I grau diretamente do IV grau (G → D), característica da cadência plagal.'
      ),
      progressionChallenge(
        'prog-adv-3',
        'ear-prog-avancado',
        'avancado',
        'E',
        'minor',
        'progression',
        ['i7', 'iv7', 'V7', 'i'],
        [
          { root: 'E', family: 'm7', degree: 'i7', fn: 'Tônica Menor' },
          { root: 'A', family: 'm7', degree: 'iv7', fn: 'Subdominante Menor' },
          { root: 'B', family: '7', degree: 'V7', fn: 'Dominante (Menor Harmônica)' },
          { root: 'E', family: 'minor', degree: 'i', fn: 'Tônica Menor' },
        ],
        'i7-iv7-V7-i',
        [
          { id: 'i7-iv7-V7-i', label: 'i7 – iv7 – V7 – i', sublabel: 'Menor com dominante maior V7 (sensível)' },
          { id: 'ii-V-I', label: 'ii7 – V7 – Imaj7', sublabel: 'Cadência em modo maior' },
          { id: 'i-VI-III-VII', label: 'i – VI – III – VII', sublabel: 'Menor natural sem V7' },
          { id: 'I-IV-V-I', label: 'I – IV – V – I', sublabel: 'Progressão maior simples' },
        ],
        'O acorde V7 maior (B7) dentro do contexto menor (Em – Am) cria forte tensão dramática de menor harmônica.'
      ),
    ],
  },

  // =========================================================
  // MÓDULO 5 — TRANSCRIÇÃO MUSICAL (MELODIAS, FRASES, SOLOS + MIC)
  // =========================================================
  {
    id: 'ear-trans-iniciante',
    moduleId: 'transcription',
    level: 'iniciante',
    title: 'Melodias Curtas & Células Diatônicas',
    subtitle: 'Transcreva sequências de 3 a 4 notas por graus conjuntos ou toque na guitarra.',
    focusTags: ['3–4 Notas', 'Escala Maior', 'Microfone ou Botões'],
    supportsMicComparison: true,
    challenges: [
      transcriptionChallenge(
        'trans-init-1',
        'ear-trans-iniciante',
        'iniciante',
        'Transcreva a célula melódica em Dó Maior',
        [
          { note: 'C', octave: 4 },
          { note: 'D', octave: 4 },
          { note: 'E', octave: 4 },
          { note: 'G', octave: 4 },
        ],
        'C Maior',
        [
          { id: 'd1', seq: ['C', 'E', 'F', 'G'], desc: 'Salto logo no início (3ªM)' },
          { id: 'd2', seq: ['C', 'D', 'F', 'A'], desc: 'Salto para 4ªJ e 6ªM' },
          { id: 'd3', seq: ['C', 'D', 'E', 'F'], desc: 'Escala contínua até a 4ªJ' },
        ],
        '3ª corda casa 5 (C4) → casa 7 (D4) → 2ª corda casa 5 (E4) → casa 8 (G4).'
      ),
      transcriptionChallenge(
        'trans-init-2',
        'ear-trans-iniciante',
        'iniciante',
        'Transcreva o motivo na Pentatônica Menor de Lá',
        [
          { note: 'A', octave: 3 },
          { note: 'C', octave: 4 },
          { note: 'D', octave: 4 },
          { note: 'E', octave: 4 },
        ],
        'Am Pentatônica',
        [
          { id: 'd1', seq: ['A', 'B', 'C', 'E'], desc: 'Passa pela 2ª maior (B)' },
          { id: 'd2', seq: ['A', 'C', 'E', 'G'], desc: 'Arpejo direto Am7' },
          { id: 'd3', seq: ['A', 'D', 'E', 'G'], desc: 'Pula a 3ª menor (C)' },
        ],
        'Desenho 1 de Am na casa 5: 4ª corda casa 7 (A3) → 3ª corda casas 5 (C4), 7 (D4) → 2ª corda casa 5 (E4).'
      ),
      transcriptionChallenge(
        'trans-init-3',
        'ear-trans-iniciante',
        'iniciante',
        'Transcreva a frase descendente em Sol Maior',
        [
          { note: 'B', octave: 3 },
          { note: 'A', octave: 3 },
          { note: 'G', octave: 3 },
          { note: 'D', octave: 4 },
        ],
        'G Maior',
        [
          { id: 'd1', seq: ['B', 'G', 'A', 'D'], desc: 'Invertida no meio' },
          { id: 'd2', seq: ['C', 'B', 'A', 'G'], desc: 'Descida contínua sem salto final' },
          { id: 'd3', seq: ['B', 'A', 'G', 'B'], desc: 'Termina na 3ªM (B)' },
        ],
        '2ª corda solta (B3) → 3ª corda casa 2 (A3) → 3ª corda solta (G3) → 2ª corda casa 3 (D4).'
      ),
    ],
  },
  {
    id: 'ear-trans-intermediario',
    moduleId: 'transcription',
    level: 'intermediario',
    title: 'Frases de Blues & Transcrição Progressiva',
    subtitle: 'Reconheça frases de 5 notas incluindo blue note e saltos expressivos.',
    focusTags: ['Frases Blues', 'Blue Note', 'Comparação Real'],
    supportsMicComparison: true,
    challenges: [
      transcriptionChallenge(
        'trans-inter-1',
        'ear-trans-intermediario',
        'intermediario',
        'Transcreva o lick Blues com Blue Note em Mi',
        [
          { note: 'E', octave: 3 },
          { note: 'G', octave: 3 },
          { note: 'A', octave: 3 },
          { note: 'Bb', octave: 3 },
          { note: 'A', octave: 3 },
        ],
        'Em Blues',
        [
          { id: 'd1', seq: ['E', 'G', 'A', 'B', 'A'], desc: 'Sem blue note (usa 5ªJ B)' },
          { id: 'd2', seq: ['E', 'F#', 'G', 'A', 'G'], desc: 'Escala menor natural' },
          { id: 'd3', seq: ['E', 'G', 'Bb', 'B', 'E'], desc: 'Salto para oitava aguda' },
        ],
        '4ª corda casa 2 (E3) → 3ª corda solta (G3) → casa 2 (A3) → casa 3 (Bb3) → casa 2 (A3).'
      ),
      transcriptionChallenge(
        'trans-inter-2',
        'ear-trans-intermediario',
        'intermediario',
        'Transcreva a frase melódica em Ré Dórico',
        [
          { note: 'D', octave: 4 },
          { note: 'F', octave: 4 },
          { note: 'A', octave: 4 },
          { note: 'B', octave: 4 },
          { note: 'A', octave: 4 },
        ],
        'D Dórico',
        [
          { id: 'd1', seq: ['D', 'F', 'A', 'Bb', 'A'], desc: 'Usa b6 (Bb) em vez de 6M (B)' },
          { id: 'd2', seq: ['D', 'F#', 'A', 'B', 'A'], desc: 'Usa terça maior (F#)' },
          { id: 'd3', seq: ['D', 'E', 'F', 'G', 'A'], desc: 'Escala linear sem arpejo' },
        ],
        '2ª corda casa 3 (D4) → 1ª corda casa 1 (F4) → casa 5 (A4) → casa 7 (B4) → casa 5 (A4).'
      ),
      transcriptionChallenge(
        'trans-inter-3',
        'ear-trans-intermediario',
        'intermediario',
        'Transcreva a resposta fraseada em Lá Menor',
        [
          { note: 'E', octave: 4 },
          { note: 'D', octave: 4 },
          { note: 'C', octave: 4 },
          { note: 'A', octave: 3 },
          { note: 'G', octave: 3 },
        ],
        'Am Pentatônica',
        [
          { id: 'd1', seq: ['E', 'C', 'D', 'A', 'G'], desc: 'Troca ordem C/D' },
          { id: 'd2', seq: ['E', 'D', 'B', 'A', 'G'], desc: 'Usa nota B em vez de C' },
          { id: 'd3', seq: ['G', 'E', 'D', 'C', 'A'], desc: 'Começa da 7ª menor (G)' },
        ],
        '2ª corda casa 5 (E4) → 3ª corda casa 7 (D4) → casa 5 (C4) → 4ª corda casa 7 (A3) → casa 5 (G3).'
      ),
    ],
  },
  {
    id: 'ear-trans-avancado',
    moduleId: 'transcription',
    level: 'avancado',
    title: 'Pequenos Solos & Frases Mixolídias / Cromáticas',
    subtitle: 'Transcreva frases de 6 notas com aproximação cromática e saltos de solo.',
    focusTags: ['Pequenos Solos', '6 Notas', 'Execução Comparada'],
    supportsMicComparison: true,
    challenges: [
      transcriptionChallenge(
        'trans-adv-1',
        'ear-trans-avancado',
        'avancado',
        'Transcreva o solo curto em Lá Mixolídio',
        [
          { note: 'A', octave: 3 },
          { note: 'C#', octave: 4 },
          { note: 'E', octave: 4 },
          { note: 'G', octave: 4 },
          { note: 'F#', octave: 4 },
          { note: 'E', octave: 4 },
        ],
        'A7 Mixolídio',
        [
          { id: 'd1', seq: ['A', 'C', 'E', 'G', 'F#', 'E'], desc: 'Usa 3ª menor (C) no arpejo' },
          { id: 'd2', seq: ['A', 'C#', 'E', 'G#', 'F#', 'E'], desc: 'Usa 7ª maior (G#)' },
          { id: 'd3', seq: ['A', 'C#', 'E', 'G', 'F', 'E'], desc: 'Usa b6 (F) no retorno' },
        ],
        'Arpejo A7: A3 → C#4 → E4 → G4 e bordadura na 6ª maior F#4 retornando a E4.'
      ),
      transcriptionChallenge(
        'trans-adv-2',
        'ear-trans-avancado',
        'avancado',
        'Transcreva o solo cromático de aproximação em Mi Menor',
        [
          { note: 'B', octave: 3 },
          { note: 'D', octave: 4 },
          { note: 'D#', octave: 4 },
          { note: 'E', octave: 4 },
          { note: 'G', octave: 4 },
          { note: 'E', octave: 4 },
        ],
        'Em Solo',
        [
          { id: 'd1', seq: ['B', 'C', 'D', 'E', 'G', 'E'], desc: 'Diatônico sem cromatismo D#' },
          { id: 'd2', seq: ['B', 'D', 'E', 'F#', 'G', 'E'], desc: 'Ascende até F#4' },
          { id: 'd3', seq: ['B', 'D', 'D#', 'E', 'F#', 'E'], desc: 'Fecha em F# sem terça menor G' },
        ],
        '3ª corda casa 4 (B3) → 2ª corda casa 3 (D4) → casa 4 (D#4) → casa 5 (E4) → casa 8 (G4) → casa 5 (E4).'
      ),
      transcriptionChallenge(
        'trans-adv-3',
        'ear-trans-avancado',
        'avancado',
        'Transcreva a frase pentatônica aguda em Dó Maior',
        [
          { note: 'G', octave: 4 },
          { note: 'A', octave: 4 },
          { note: 'C', octave: 5 },
          { note: 'D', octave: 5 },
          { note: 'E', octave: 5 },
          { note: 'C', octave: 5 },
        ],
        'C Pentatônica Maior',
        [
          { id: 'd1', seq: ['G', 'A', 'B', 'D', 'E', 'C'], desc: 'Passa pela 7M (B)' },
          { id: 'd2', seq: ['G', 'Bb', 'C', 'D', 'Eb', 'C'], desc: 'Modo menor Cm' },
          { id: 'd3', seq: ['G', 'A', 'C', 'E', 'D', 'C'], desc: 'Inverte D e E no topo' },
        ],
        '1ª corda casa 3 (G4) → casa 5 (A4) → casa 8 (C5) → casa 10 (D5) → casa 12 (E5) → casa 8 (C5).'
      ),
    ],
  },

  // =========================================================
  // MÓDULO 6 — PERCEPÇÃO RÍTMICA (PULSAÇÃO, SUBDIVISÕES, TERCINAS, SÍNCOPES)
  // =========================================================
  {
    id: 'ear-rhythm-iniciante',
    moduleId: 'rhythm',
    level: 'iniciante',
    title: 'Pulsação, Semínimas, Colcheias & Compassos',
    subtitle: 'Distinga semínimas, colcheias e identifique compassos 3/4 × 4/4 com Tap Rítmico.',
    focusTags: ['Pulsação', 'Semínimas', 'Colcheias', 'Compassos'],
    supportsTapTiming: true,
    challenges: [
      rhythmChallenge(
        'rhy-init-1',
        'ear-rhythm-iniciante',
        'iniciante',
        'Reconheça a subdivisão sobre o pulso de 84 BPM',
        {
          timeSignature: '4/4',
          bpm: 84,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Colcheias nos tempos 1 e 2 + Semínimas em 3 e 4',
          notationGrid: '1 &  2 &  3    4',
          beatOffsetsBeats: [0, 0.5, 1, 1.5, 2, 3],
          measureCount: 1,
        },
        'colcheias-1-2',
        [
          { id: 'seminimas', label: 'Apenas Semínimas (1 · 2 · 3 · 4)', sublabel: '1 ataque por tempo' },
          { id: 'colcheias-1-2', label: 'Colcheias em 1–2 + Semínimas em 3–4', sublabel: '1 & 2 & 3 4' },
          { id: 'colcheias-todas', label: 'Colcheias contínuas (1 & 2 & 3 & 4 &)', sublabel: '8 ataques iguais' },
          { id: 'contratempo', label: 'Contratempos puros (só nos "&")', sublabel: 'Ataques fora da cabeça do tempo' },
        ],
        'Os dois primeiros tempos são dobrados em colcheias (1 & 2 &) e os dois últimos ficam em semínimas (3, 4).'
      ),
      rhythmChallenge(
        'rhy-init-2',
        'ear-rhythm-iniciante',
        'iniciante',
        'Identifique a fórmula de compasso pelo acento forte',
        {
          timeSignature: '3/4',
          bpm: 96,
          beatsPerMeasure: 3,
          subdivisionLabel: 'Compasso Ternário (3/4)',
          notationGrid: '1(F) 2(f) 3(f) | 1(F) 2(f) 3(f)',
          beatOffsetsBeats: [0, 1, 2, 3, 4, 5],
          measureCount: 2,
        },
        '3/4',
        [
          { id: '2/4', label: 'Compasso 2/4 (Binário)', sublabel: 'Acento a cada 2 tempos' },
          { id: '3/4', label: 'Compasso 3/4 (Ternário)', sublabel: 'Acento a cada 3 tempos (valsa)' },
          { id: '4/4', label: 'Compasso 4/4 (Quaternário)', sublabel: 'Acento a cada 4 tempos' },
        ],
        'O tempo forte retorna a cada 3 pulsações (1-2-3, 1-2-3), caracterizando o compasso ternário 3/4.'
      ),
      rhythmChallenge(
        'rhy-init-3',
        'ear-rhythm-iniciante',
        'iniciante',
        'Identifique a pulsação constante em semínimas (4/4)',
        {
          timeSignature: '4/4',
          bpm: 80,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Semínimas estáveis (4/4)',
          notationGrid: '1    2    3    4',
          beatOffsetsBeats: [0, 1, 2, 3],
          measureCount: 1,
        },
        'seminimas-44',
        [
          { id: 'seminimas-44', label: 'Semínimas em 4/4 (1 · 2 · 3 · 4)', sublabel: '4 tempos regulares' },
          { id: 'colcheias-44', label: 'Colcheias contínuas em 4/4', sublabel: '8 notas por compasso' },
          { id: 'tercinas-44', label: 'Tercinas em 4/4', sublabel: '3 notas por tempo' },
        ],
        'São 4 ataques coincidentes com o pulso principal do compasso 4/4.'
      ),
    ],
  },
  {
    id: 'ear-rhythm-intermediario',
    moduleId: 'rhythm',
    level: 'intermediario',
    title: 'Semicolcheias & Tercinas',
    subtitle: 'Distinga subdivisão quádrupla (1 e & a) da subdivisão ternária (tercinas).',
    focusTags: ['Semicolcheias', 'Tercinas', 'Subdivisão'],
    supportsTapTiming: true,
    challenges: [
      rhythmChallenge(
        'rhy-inter-1',
        'ear-rhythm-intermediario',
        'intermediario',
        'Distinga Semicolcheias de Tercinas no tempo 2',
        {
          timeSignature: '4/4',
          bpm: 76,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Semicolcheias no tempo 2 (1 · 2 e & a · 3 · 4)',
          notationGrid: '1    2 e & a 3    4',
          beatOffsetsBeats: [0, 1, 1.25, 1.5, 1.75, 2, 3],
          measureCount: 1,
        },
        'semicolcheias-t2',
        [
          { id: 'tercina-t2', label: 'Tercina no tempo 2 (3 notas/pulso)', sublabel: '1 · 2-trip-let · 3 · 4' },
          { id: 'semicolcheias-t2', label: 'Semicolcheias no tempo 2 (4 notas/pulso)', sublabel: '1 · 2 e & a · 3 · 4' },
          { id: 'colcheias-t2', label: 'Colcheias no tempo 2 (2 notas/pulso)', sublabel: '1 · 2 & · 3 · 4' },
        ],
        'No tempo 2 cabem 4 notas exatamente espaçadas a cada 1/4 de tempo (semicolcheias).'
      ),
      rhythmChallenge(
        'rhy-inter-2',
        'ear-rhythm-intermediario',
        'intermediario',
        'Identifique a subdivisão em Tercinas',
        {
          timeSignature: '4/4',
          bpm: 78,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Tercinas nos tempos 1 e 3',
          notationGrid: '1-tr-pl 2    3-tr-pl 4',
          beatOffsetsBeats: [0, 0.333, 0.667, 1, 2, 2.333, 2.667, 3],
          measureCount: 1,
        },
        'tercinas-1-3',
        [
          { id: 'tercinas-1-3', label: 'Tercinas em 1 e 3 (3 notas por tempo)', sublabel: 'Balanço ternário dentro do 4/4' },
          { id: 'semicolcheias-1-3', label: 'Semicolcheias em 1 e 3 (4 notas por tempo)', sublabel: 'Subdivisão binária/quádrupla' },
          { id: 'colcheias-1-3', label: 'Colcheias em 1 e 3 (2 notas por tempo)', sublabel: 'Divisão simples em dois' },
        ],
        'Cada pulso 1 e 3 é dividido igualmente em 3 partes (tercinas de colcheia).'
      ),
      rhythmChallenge(
        'rhy-inter-3',
        'ear-rhythm-intermediario',
        'intermediario',
        'Reconheça a levada galopante (colcheia + 2 semicolcheias)',
        {
          timeSignature: '4/4',
          bpm: 82,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Galope (1 & a · 2 & a · 3 · 4)',
          notationGrid: '1  & a  2  & a  3    4',
          beatOffsetsBeats: [0, 0.5, 0.75, 1, 1.5, 1.75, 2, 3],
          measureCount: 1,
        },
        'galope',
        [
          { id: 'galope', label: 'Galope (1 · & a)', sublabel: 'Colcheia + duas semicolcheias' },
          { id: 'tercinas', label: 'Tercinas uniformes', sublabel: 'Três ataques iguais por tempo' },
          { id: 'seminimas', label: 'Semínimas diretas', sublabel: 'Um ataque por tempo' },
        ],
        'Padrão clássico de guitarra rítmica/metal: ataque na cabeça, pausa curta na 2ª semicolcheia e dois ataques rápidos no "& a".'
      ),
    ],
  },
  {
    id: 'ear-rhythm-avancado',
    moduleId: 'rhythm',
    level: 'avancado',
    title: 'Síncopes, Contratempos & Compasso Composto (6/8)',
    subtitle: 'Identifique deslocamentos sincopados e sinta o pulso composto 6/8.',
    focusTags: ['Síncopes', 'Contratempo', 'Compasso 6/8'],
    supportsTapTiming: true,
    challenges: [
      rhythmChallenge(
        'rhy-adv-1',
        'ear-rhythm-avancado',
        'avancado',
        'Reconheça a Síncope clássica de antecipação',
        {
          timeSignature: '4/4',
          bpm: 84,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Síncope no "&" do 2 (tempo 3 omitido)',
          notationGrid: '1    2  &    (&)  4',
          beatOffsetsBeats: [0, 1, 1.5, 2.5, 3],
          measureCount: 1,
        },
        'sincope-2e',
        [
          { id: 'sincope-2e', label: 'Síncope antecipando o tempo 3 (& do 2)', sublabel: 'Ataque no "&" do 2 sustenta sobre o 3' },
          { id: 'colcheias-retas', label: 'Colcheias diretas na cabeça', sublabel: 'Sem omissão do tempo 3' },
          { id: 'tercina-cheia', label: 'Tercinas contínuas', sublabel: 'Divisão regular em 3' },
        ],
        'O som antecipa o tempo 3 no "&" do 2 e também ataca no "&" do 3, gerando o balanço sincopado.'
      ),
      rhythmChallenge(
        'rhy-adv-2',
        'ear-rhythm-avancado',
        'avancado',
        'Reconheça o Compasso Composto 6/8',
        {
          timeSignature: '6/8',
          bpm: 72,
          beatsPerMeasure: 2,
          subdivisionLabel: '6/8 em 2 pulsos com 3 colcheias cada',
          notationGrid: '1 2 3  4 5 6',
          beatOffsetsBeats: [0, 0.333, 0.667, 1, 1.333, 1.667],
          measureCount: 1,
        },
        '6/8',
        [
          { id: '6/8', label: 'Compasso Composto 6/8 (2 × 3 colcheias)', sublabel: 'Acento principal no 1 e secundário no 4' },
          { id: '4/4-colcheia', label: 'Compasso 4/4 em colcheias', sublabel: '8 colcheias agrupadas de 2 em 2' },
          { id: '2/4-seminima', label: 'Compasso 2/4 simples', sublabel: '2 ataques diretos' },
        ],
        '6 colcheias organizadas em dois grandes pulsos ternários (1-2-3, 4-5-6).'
      ),
      rhythmChallenge(
        'rhy-adv-3',
        'ear-rhythm-avancado',
        'avancado',
        'Identifique a síncope de semicolcheia (16th-note syncopation)',
        {
          timeSignature: '4/4',
          bpm: 74,
          beatsPerMeasure: 4,
          subdivisionLabel: 'Síncope de semicolcheia (1 · 1a · 2& · 3 · 4)',
          notationGrid: '1   a  &  3    4',
          beatOffsetsBeats: [0, 0.75, 1.5, 2, 3],
          measureCount: 1,
        },
        'sincope-16',
        [
          { id: 'sincope-16', label: 'Síncope de semicolcheia (1 · a · & · 3 · 4)', sublabel: 'Acentua a 4ª semicolcheia e o "&" do 2' },
          { id: 'galope-reto', label: 'Galope reto em 1 e 2', sublabel: 'Ataque no tempo 2 presente' },
          { id: 'seminimas-simples', label: 'Semínimas diretas', sublabel: 'Todos os 4 tempos na cabeça' },
        ],
        'O tempo 2 é saltado por uma ligadura vinda da última semicolcheia do tempo 1 ("a"), típico do Funk e R&B na guitarra.'
      ),
    ],
  },
];

// =============================================================
// 4. CONTROLE DE NÍVEIS, REVISÃO ESPAÇADA E ADAPTAÇÃO PEDAGÓGICA
// =============================================================
const LEVEL_INDEX: Record<EarTrainingLevel, number> = {
  iniciante: 0,
  intermediario: 1,
  avancado: 2,
};

export function getEarModuleProgress(
  progress: UserProgress,
  moduleId: EarTrainingModuleId
): EarTrainingModuleProgress {
  const existing = progress.earTrainingProgress?.modules?.[moduleId];
  if (existing) return existing;
  return {
    moduleId,
    unlockedLevel: 'iniciante',
    completedLevels: [],
    attempts: 0,
    hits: 0,
    misses: 0,
  };
}

export function canAccessEarLevel(
  progress: UserProgress,
  moduleId: EarTrainingModuleId,
  level: EarTrainingLevel
): boolean {
  const mod = getEarModuleProgress(progress, moduleId);
  return LEVEL_INDEX[level] <= LEVEL_INDEX[mod.unlockedLevel];
}

export function getEarExercisesByModule(moduleId: EarTrainingModuleId): EarTrainingExercise[] {
  return EAR_TRAINING_EXERCISES.filter((e) => e.moduleId === moduleId);
}

export function getAllEarChallenges(): EarTrainingChallenge[] {
  return EAR_TRAINING_EXERCISES.flatMap((ex) => ex.challenges);
}

export function evaluateEarChallengeAnswer(
  challenge: EarTrainingChallenge,
  selectedOptionId: string
): {
  isCorrect: boolean;
  score: number;
  expectedLabel: string;
} {
  // Módulo 1: aceita equivalência enarmônica caso usuário selecione C# para Db
  if (challenge.moduleId === 'note_recognition') {
    const selectedClean = normalizeEarNoteName(selectedOptionId);
    const expectedClean = normalizeEarNoteName(challenge.correctOptionId);
    const hasOctave = /\d$/.test(challenge.correctOptionId);
    if (hasOctave) {
      const selOctMatch = selectedOptionId.match(/-?\d+$/);
      const expOctMatch = challenge.correctOptionId.match(/-?\d+$/);
      const sameNote = areEarNotesEnharmonic(selectedClean, expectedClean);
      const sameOct = selOctMatch?.[0] === expOctMatch?.[0];
      const ok = sameNote && sameOct;
      return { isCorrect: ok, score: ok ? 100 : 0, expectedLabel: challenge.correctDisplayLabel };
    }
    const ok = areEarNotesEnharmonic(selectedClean, expectedClean);
    return { isCorrect: ok, score: ok ? 100 : 0, expectedLabel: challenge.correctDisplayLabel };
  }

  const ok = selectedOptionId === challenge.correctOptionId;
  return {
    isCorrect: ok,
    score: ok ? 100 : 0,
    expectedLabel: challenge.correctDisplayLabel,
  };
}

export function evaluateEarExerciseMastery(stats?: EarTrainingExerciseStats): {
  mastered: boolean;
  statusLabel: string;
  progressPercent: number;
} {
  if (!stats || stats.attempts === 0) {
    return {
      mastered: false,
      statusLabel: 'Não praticado',
      progressPercent: 0,
    };
  }
  if (stats.mastered) {
    return {
      mastered: true,
      statusLabel: 'Dominado',
      progressPercent: 100,
    };
  }
  const hitPart = Math.min(1, stats.hits / 3);
  const accPart = Math.min(1, stats.accuracyPercent / 75);
  const pct = Math.min(92, Math.round((hitPart * 0.55 + accPart * 0.45) * 100));
  return {
    mastered: false,
    statusLabel: `Em evolução (${stats.accuracyPercent}% · ${stats.hits}/${stats.attempts})`,
    progressPercent: pct,
  };
}

export { computeNextSpacedItemState } from './earSpacedRepetition';

/**
 * Seleciona os itens prioritários de revisão espaçada vencidos ou errados recentemente.
 */
export function getDueEarReviewItems(
  progress: UserProgress,
  todayIso: string,
  moduleId?: EarTrainingModuleId
): EarTrainingSpacedItem[] {
  const queue = Object.values(progress.earTrainingProgress?.spacedQueue || {});
  return queue
    .filter((item) => (!moduleId || item.moduleId === moduleId) && (!item.lastWasCorrect || item.nextReviewDate <= todayIso))
    .sort((a, b) => {
      if (a.lastWasCorrect !== b.lastWasCorrect) return a.lastWasCorrect ? 1 : -1;
      return a.nextReviewDate.localeCompare(b.nextReviewDate);
    });
}
