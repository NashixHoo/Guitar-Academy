import {
  GuitarChordPositionStats,
  GuitarChordPracticeModeId,
  UserProgress,
} from '../../../../types';
import {
  GuitarCagedForm,
  GuitarChordFamilyId,
  GuitarChordPosition,
  GuitarStringGroup,
  GuitarTuningId,
} from './guitarTypes';
import {
  GUITAR_CHORD_FORMULAS,
  GUITAR_TUNINGS,
  TWELVE_GUITAR_ROOTS,
  resolveGuitarNoteAtFret,
  spellChordNotes,
} from './guitarChordEngine';
import {
  getGuitarCatalog,
  getPositionsForGuitarChord,
  searchGuitarChords,
} from './guitarLibrary';

export interface GuitarPracticeOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface GuitarChordFormationDrill {
  kind: 'notes_selection' | 'interval_on_string' | 'quality_comparison';
  position: GuitarChordPosition;
  prompt: string;
  helperText: string;
  // Para notes_selection
  notePool?: string[];
  expectedNotes?: string[];
  // Para interval_on_string & quality_comparison
  options?: GuitarPracticeOption[];
  correctOptionId?: string;
  highlightedStringNumber?: number;
  explanation: string;
}

export interface GuitarTransitionSequence {
  id: string;
  title: string;
  subtitle: string;
  transitionType: 'two_chords' | 'progression' | 'same_chord_positions' | 'caged_sequence';
  positions: GuitarChordPosition[];
  recommendedBpm: number;
  beatsPerChord: number;
  tip: string;
}

export interface GuitarNeckMasteryDrill {
  kind: 'locate_root_frets' | 'identify_inversion' | 'triad_string_group' | 'region_recognition';
  position: GuitarChordPosition;
  prompt: string;
  helperText: string;
  targetStringNumber?: number;
  expectedFrets?: number[];
  options?: GuitarPracticeOption[];
  correctOptionId?: string;
  explanation: string;
}

export interface GuitarMemorizationDrill {
  kind: 'visual_quiz' | 'ear_quiz' | 'spaced_review';
  position: GuitarChordPosition;
  prompt: string;
  helperText: string;
  hideSymbolInDiagram: boolean;
  options: GuitarPracticeOption[];
  correctOptionId: string;
  candidatePositions: GuitarChordPosition[];
  explanation: string;
}

export interface GuitarRhythmProgram {
  id: string;
  title: string;
  positions: GuitarChordPosition[];
  initialBpm: number;
  targetBpm: number;
  bpmStep: number;
  beatsPerChord: number;
  autoAdvanceBars: number;
  feel: '4/4 Direto' | '2 Tempos por Acorde' | 'Condução Pop/Rock';
}

export interface GuitarMasteryEvaluation {
  mastered: boolean;
  statusLabel: 'Não iniciado' | 'Em treino' | 'Consolidando' | 'Dominado';
  accuracyPercent: number;
  attempts: number;
  remainingAttemptsToMaster: number;
}

const CAGED_ORDER: GuitarCagedForm[] = ['C', 'A', 'G', 'E', 'D'];
const TRIAD_GROUPS: GuitarStringGroup[] = ['1-2-3', '2-3-4', '3-4-5', '4-5-6'];

export function getCanonicalPositionById(
  positionId: string,
  tuningId: GuitarTuningId = 'standard'
): GuitarChordPosition | undefined {
  return getGuitarCatalog(tuningId).find((p) => p.id === positionId);
}

export function getDefaultPracticePosition(
  tuningId: GuitarTuningId = 'standard'
): GuitarChordPosition {
  const catalog = getGuitarCatalog(tuningId);
  return (
    catalog.find((p) => p.root === 'C' && p.familyId === 'major' && p.voicingType === 'open') ||
    catalog.find((p) => p.root === 'G' && p.familyId === 'major') ||
    catalog[0]
  );
}

/**
 * Avalia criteriosamente se o aluno atingiu domínio real da posição.
 * Nunca concede domínio com apenas 1 abertura ou sem precisão comprovada (>= 80% e >= 3 tentativas).
 */
export function evaluateGuitarChordMastery(
  stats?: GuitarChordPositionStats | null
): GuitarMasteryEvaluation {
  if (!stats || stats.attempts === 0) {
    return {
      mastered: false,
      statusLabel: 'Não iniciado',
      accuracyPercent: 0,
      attempts: 0,
      remainingAttemptsToMaster: 3,
    };
  }

  const remaining = Math.max(0, 3 - stats.attempts);
  if (stats.mastered || (stats.attempts >= 3 && stats.accuracyPercent >= 80)) {
    return {
      mastered: true,
      statusLabel: 'Dominado',
      accuracyPercent: stats.accuracyPercent,
      attempts: stats.attempts,
      remainingAttemptsToMaster: 0,
    };
  }

  if (stats.accuracyPercent >= 65 && stats.attempts >= 2) {
    return {
      mastered: false,
      statusLabel: 'Consolidando',
      accuracyPercent: stats.accuracyPercent,
      attempts: stats.attempts,
      remainingAttemptsToMaster: remaining,
    };
  }

  return {
    mastered: false,
    statusLabel: 'Em treino',
    accuracyPercent: stats.accuracyPercent,
    attempts: stats.attempts,
    remainingAttemptsToMaster: remaining,
  };
}

/**
 * Resolve uma nota transposta em semitons usando o catálogo oficial das 12 tônicas.
 */
function transposeRootCipher(rootCipher: string, semitones: number): string {
  const idx = TWELVE_GUITAR_ROOTS.findIndex(
    (r) => r.cipher === rootCipher || r.enharmonic === rootCipher
  );
  const baseIdx = idx >= 0 ? idx : 0;
  const target = TWELVE_GUITAR_ROOTS[(baseIdx + semitones + 12) % 12];
  return target.preferFlat && target.enharmonic ? target.enharmonic : target.cipher;
}

/**
 * Seleciona a melhor posição de catálogo próxima à região de referência (para condução suave de vozes).
 */
function pickClosestPosition(
  root: string,
  familyId: GuitarChordFamilyId,
  referenceBaseFret: number,
  tuningId: GuitarTuningId = 'standard'
): GuitarChordPosition | undefined {
  const candidates = getPositionsForGuitarChord(root, familyId, tuningId);
  if (candidates.length === 0) return undefined;

  return [...candidates].sort((a, b) => {
    const distA = Math.abs(a.baseFret - referenceBaseFret);
    const distB = Math.abs(b.baseFret - referenceBaseFret);
    if (distA !== distB) return distA - distB;
    const scoreA = a.voicingType === 'open' || a.voicingType === 'barre' || a.voicingType === 'caged' ? 0 : 1;
    const scoreB = b.voicingType === 'open' || b.voicingType === 'barre' || b.voicingType === 'caged' ? 0 : 1;
    return scoreA - scoreB;
  })[0];
}

// =====================================================================
// A. FORMAÇÃO DE ACORDES (NOTAS, INTERVALOS R/3/5/7 E QUALIDADES)
// =====================================================================
export function generateChordFormationDrills(
  position: GuitarChordPosition
): GuitarChordFormationDrill[] {
  const rootDef =
    TWELVE_GUITAR_ROOTS.find(
      (r) => r.cipher === position.root || r.enharmonic === position.root
    ) || TWELVE_GUITAR_ROOTS[0];
  const formula = GUITAR_CHORD_FORMULAS[position.familyId];
  const spelled = spellChordNotes(rootDef, formula);

  const drills: GuitarChordFormationDrill[] = [];

  // 1. Montar / selecionar as notas componentes corretas do acorde
  const distractors: string[] = [];
  for (const r of TWELVE_GUITAR_ROOTS) {
    const candidate = r.preferFlat && r.enharmonic ? r.enharmonic : r.cipher;
    if (!spelled.notes.includes(candidate) && !spelled.notes.includes(r.cipher)) {
      distractors.push(candidate);
    }
    if (distractors.length >= Math.max(4, 8 - spelled.notes.length)) break;
  }

  const notePool = [...spelled.notes, ...distractors].slice(0, 8).sort();

  drills.push({
    kind: 'notes_selection',
    position,
    prompt: `Selecione todas as notas que formam o acorde ${position.symbol} (${position.namePt})`,
    helperText: `Fórmula intervalar: ${position.formulaLabels.join(' - ')}`,
    notePool,
    expectedNotes: spelled.notes,
    explanation: `${position.symbol} é construído com a fórmula ${position.formulaLabels.join(' - ')}, resultando nas notas ${spelled.notes.join(' · ')}.`,
  });

  // 2. Reconhecimento de grau/intervalo em uma corda real da digitação
  const targetNote =
    position.stringNotes.find((sn) => !sn.isRoot) || position.stringNotes[0];
  if (targetNote) {
    const intervalCandidates = ['R', 'b3', '3', '4', 'b5', '5', '#5', '6', 'b7', '7', '9'];
    const distractorIntervals = intervalCandidates
      .filter((iv) => iv !== targetNote.interval)
      .slice(0, 3);
    const optionValues = [targetNote.interval, ...distractorIntervals].sort();

    drills.push({
      kind: 'interval_on_string',
      position,
      highlightedStringNumber: targetNote.stringNumber,
      prompt: `Na digitação de ${position.symbol}, qual função intervalar cumpre a nota ${targetNote.note} (${targetNote.stringNumber}ª corda, ${targetNote.fret === 0 ? 'solta' : `casa ${targetNote.fret}`})?`,
      helperText: `Observe o diagrama destacado com a tônica em ${position.root}.`,
      options: optionValues.map((iv) => ({
        id: iv,
        label: iv === 'R' ? 'R (Fundamental)' : `Grau ${iv}`,
      })),
      correctOptionId: targetNote.interval,
      explanation: `Na ${targetNote.stringNumber}ª corda (${targetNote.fret === 0 ? 'solta' : `casa ${targetNote.fret}`}), você está tocando a nota ${targetNote.note}, que exerce o papel de ${targetNote.interval} dentro de ${position.symbol}.`,
    });
  }

  // 3. Diferenciação entre qualidades harmônicas da mesma tônica
  const comparisonFamilies: GuitarChordFamilyId[] = ['major', 'minor', '7', 'maj7', 'm7', 'dim'];
  const familyOptions = comparisonFamilies
    .filter((fid, idx) => fid === position.familyId || idx < 4)
    .slice(0, 4);
  if (!familyOptions.includes(position.familyId)) {
    familyOptions[3] = position.familyId;
  }

  const displayRoot =
    rootDef.preferFlat && rootDef.enharmonic ? rootDef.enharmonic : rootDef.cipher;

  drills.push({
    kind: 'quality_comparison',
    position,
    prompt: `Um acorde com fundamental ${displayRoot} e notas (${position.notes.join(' · ')}) corresponde a qual qualidade harmônica?`,
    helperText: `Compare as fórmulas de tríades e tétrades partindo de ${displayRoot}.`,
    options: familyOptions.map((fid) => {
      const f = GUITAR_CHORD_FORMULAS[fid];
      return {
        id: fid,
        label: `${displayRoot}${f.symbolSuffix}`,
        sublabel: `${f.namePt} (${f.intervalLabels.join('-')})`,
      };
    }),
    correctOptionId: position.familyId,
    explanation: `As notas ${position.notes.join(' · ')} obedecem à fórmula ${formula.intervalLabels.join(' - ')}, definindo ${displayRoot}${formula.symbolSuffix} (${formula.namePt}).`,
  });

  return drills;
}

// =====================================================================
// B. TROCA DE ACORDES, PROGRESSÕES E SISTEMA CAGED
// =====================================================================
export function generateChordTransitionSequences(
  position: GuitarChordPosition
): GuitarTransitionSequence[] {
  const tuningId = position.tuningId;
  const sequences: GuitarTransitionSequence[] = [];

  // 1. Troca entre 2 acordes (Tônica <-> Dominante ou Subdominante próximo)
  const fifthRoot = transposeRootCipher(position.root, 7);
  const partnerFamily: GuitarChordFamilyId =
    position.familyId === 'power'
      ? 'power'
      : position.familyId === 'm7' || position.familyId === 'minor'
        ? '7'
        : position.familyId === 'maj7'
          ? '7'
          : position.familyId === 'major'
            ? 'minor'
            : '7';
  const partnerRoot =
    position.familyId === 'major' ? transposeRootCipher(position.root, 9) : fifthRoot;

  const partnerPos = pickClosestPosition(
    partnerRoot,
    partnerFamily,
    position.baseFret,
    tuningId
  );

  if (partnerPos) {
    sequences.push({
      id: `two-${position.id}-${partnerPos.id}`,
      title: `Troca Direta: ${position.symbol} ↔ ${partnerPos.symbol}`,
      subtitle: 'Alternância limpa de dois acordes mantendo dedo pivô ou mínima movimentação no braço.',
      transitionType: 'two_chords',
      positions: [position, partnerPos],
      recommendedBpm: 72,
      beatsPerChord: 4,
      tip: `Antecipe mentalmente o formato de ${partnerPos.symbol} no tempo 4 antes da mudança.`,
    });
  }

  // 2. Progressão de 3 ou 4 acordes centrada no acorde selecionado
  const fourthRoot = transposeRootCipher(position.root, 5);
  const sixthRoot = transposeRootCipher(position.root, 9);
  const secondRoot = transposeRootCipher(position.root, 2);

  const isMinorFocus =
    position.familyId === 'minor' ||
    position.familyId === 'm7' ||
    position.familyId === 'm9';

  const progTargets: Array<{ r: string; f: GuitarChordFamilyId }> = isMinorFocus
    ? [
        { r: position.root, f: position.familyId },
        { r: transposeRootCipher(position.root, 5), f: position.familyId === 'm7' ? 'm7' : 'minor' },
        { r: transposeRootCipher(position.root, 7), f: '7' },
        { r: position.root, f: position.familyId },
      ]
    : position.familyId === 'maj7' || position.familyId === '7' || position.familyId === '9'
      ? [
          { r: secondRoot, f: 'm7' },
          { r: fifthRoot, f: '7' },
          { r: position.root, f: 'maj7' },
        ]
      : [
          { r: position.root, f: position.familyId },
          { r: fifthRoot, f: position.familyId === 'power' ? 'power' : 'major' },
          { r: sixthRoot, f: position.familyId === 'power' ? 'power' : 'minor' },
          { r: fourthRoot, f: position.familyId === 'power' ? 'power' : 'major' },
        ];

  const progPositions = progTargets
    .map((t, i) =>
      i === 0 && t.r === position.root && t.f === position.familyId
        ? position
        : pickClosestPosition(t.r, t.f, position.baseFret, tuningId)
    )
    .filter((p): p is GuitarChordPosition => Boolean(p));

  if (progPositions.length >= 3) {
    sequences.push({
      id: `prog-${position.id}`,
      title: `Progressão Harmônica: ${progPositions.map((p) => p.symbol).join(' → ')}`,
      subtitle: 'Encadeamento real por proximidade de casas com condução melódica.',
      transitionType: 'progression',
      positions: progPositions,
      recommendedBpm: 76,
      beatsPerChord: 4,
      tip: 'Busque aproveitar notas comuns e deslocar apenas os dedos necessários entre cada acorde.',
    });
  }

  // 3. Troca entre diferentes posições do MESMO acorde (regiões aberta -> média -> aguda)
  const sameChordAll = getPositionsForGuitarChord(position.root, position.familyId, tuningId);
  const byRegion: GuitarChordPosition[] = [position];
  (['aberta', 'media', 'aguda'] as const).forEach((reg) => {
    if (reg !== position.region) {
      const match = sameChordAll.find((p) => p.region === reg);
      if (match) byRegion.push(match);
    }
  });
  const sortedByFret = [...byRegion].sort((a, b) => a.baseFret - b.baseFret);

  if (sortedByFret.length >= 2) {
    sequences.push({
      id: `same-${position.root}-${position.familyId}`,
      title: `Mapeamento Horizontal: ${position.symbol} em ${sortedByFret.length} Regiões`,
      subtitle: 'Execute o mesmo acorde alternando voicings da região grave até a região aguda.',
      transitionType: 'same_chord_positions',
      positions: sortedByFret,
      recommendedBpm: 68,
      beatsPerChord: 4,
      tip: 'Compare como o timbre fica mais brilhante conforme você sobe para as casas médias e agudas.',
    });
  }

  // 4. Transição dentro do Sistema CAGED
  const cagedFamily: GuitarChordFamilyId = sameChordAll.some((p) => p.cagedForm !== null)
    ? position.familyId
    : 'major';
  const cagedPool = searchGuitarChords({
    root: position.root,
    familyId: cagedFamily,
    tuningId,
  });

  const cagedSequence: GuitarChordPosition[] = [];
  for (const form of CAGED_ORDER) {
    const match = cagedPool.find((p) => p.cagedForm === form);
    if (match) cagedSequence.push(match);
  }
  cagedSequence.sort((a, b) => a.baseFret - b.baseFret);

  if (cagedSequence.length >= 3) {
    sequences.push({
      id: `caged-${position.root}-${cagedFamily}`,
      title: `Ciclo CAGED de ${cagedSequence[0].symbol}: Formas ${cagedSequence.map((p) => p.cagedForm).join(' → ')}`,
      subtitle: 'Conecte os 5 desenhos interligados do sistema CAGED ao longo do braço.',
      transitionType: 'caged_sequence',
      positions: cagedSequence,
      recommendedBpm: 66,
      beatsPerChord: 4,
      tip: 'Observe onde a tônica da forma anterior se encaixa no início da forma seguinte do ciclo CAGED.',
    });
  }

  return sequences;
}

// =====================================================================
// C. DOMÍNIO DO BRAÇO (TÔNICAS, TRÍADES POR CORDAS, INVERSÕES, REGIÕES)
// =====================================================================
export function generateNeckMasteryDrills(
  position: GuitarChordPosition
): GuitarNeckMasteryDrill[] {
  const tuningId = position.tuningId;
  const tuningDef = GUITAR_TUNINGS[tuningId];
  const drills: GuitarNeckMasteryDrill[] = [];

  // 1. Localizar a fundamental ao longo do braço (casas 0 a 17) na 6ª ou 5ª corda
  const targetStringIdx = position.stringNotes[0]?.stringIndex === 1 ? 1 : 0; // 0 = 6ª, 1 = 5ª
  const targetStringNum = 6 - targetStringIdx;
  const expectedFrets: number[] = [];
  for (let fret = 0; fret <= 17; fret++) {
    const resolved = resolveGuitarNoteAtFret(targetStringIdx, fret, tuningId);
    if (
      resolved.note === position.root ||
      resolved.note === position.rootEnharmonic
    ) {
      expectedFrets.push(fret);
    }
  }

  drills.push({
    kind: 'locate_root_frets',
    position,
    targetStringNumber: targetStringNum,
    expectedFrets,
    prompt: `Localize todas as ocorrências da nota fundamental ${position.root} na ${targetStringNum}ª corda (casas 0 a 17)`,
    helperText: 'Toque nos pontos do braço correspondentes à oitava grave e à oitava acima da casa 12.',
    explanation: `Na ${targetStringNum}ª corda (${tuningDef.labels[targetStringIdx]}), a nota ${position.root} aparece nas casas ${expectedFrets.join(' e ')}.`,
  });

  // 2. Identificação de Inversão a partir do baixo real do diagrama
  const inversionCandidates = ['Fundamental', '1ª Inversão', '2ª Inversão', '3ª Inversão'];
  const invPosition =
    searchGuitarChords({
      root: position.root,
      familyId: position.familyId,
      tuningId,
    }).find((p) => p.inversion.includes('Inversão')) || position;

  drills.push({
    kind: 'identify_inversion',
    position: invPosition,
    prompt: `Analisando a nota mais grave tocada (${invPosition.bassNote}) no diagrama de ${invPosition.symbol}, qual é o estado de inversão deste voicing?`,
    helperText: `Notas produzidas (grave → agudo): ${invPosition.notesPlayed.join(' · ')}`,
    options: inversionCandidates.map((inv) => ({
      id: inv,
      label: inv,
    })),
    correctOptionId: inversionCandidates.includes(invPosition.inversion)
      ? invPosition.inversion
      : 'Fundamental',
    explanation: `A nota mais grave é ${invPosition.bassNote} (${invPosition.stringNotes[0]?.interval || 'R'}), caracterizando ${invPosition.inversion} de ${invPosition.symbol}.`,
  });

  // 3. Tríades nos grupos de cordas (1-2-3, 2-3-4, 3-4-5, 4-5-6)
  const triadPos =
    searchGuitarChords({
      root: position.root,
      voicingType: 'triad',
      tuningId,
    })[0] || position;

  const isTriadGroup = TRIAD_GROUPS.includes(triadPos.stringGroup);
  const groupLabels: Record<GuitarStringGroup, string> = {
    '1-2-3': 'Cordas 1-2-3 (Agudas)',
    '2-3-4': 'Cordas 2-3-4 (Centrais)',
    '3-4-5': 'Cordas 3-4-5 (Médias)',
    '4-5-6': 'Cordas 4-5-6 (Graves)',
    full: 'Acorde Completo (5–6 cordas)',
    mixed: 'Grupo Misto',
  };

  if (isTriadGroup) {
    drills.push({
      kind: 'triad_string_group',
      position: triadPos,
      prompt: `Em qual grupo de cordas está montada esta tríade de ${triadPos.symbol} (região ${triadPos.region})?`,
      helperText: 'Observe quais cordas possuem pontos ativos e quais estão abafadas (✕).',
      options: TRIAD_GROUPS.map((g) => ({
        id: g,
        label: groupLabels[g],
      })),
      correctOptionId: triadPos.stringGroup,
      explanation: `Esta digitação concentra a tríade exclusivamente nas cordas ${triadPos.stringGroup}, ideal para arranjos em banda sem embolar os graves.`,
    });
  } else {
    drills.push({
      kind: 'region_recognition',
      position,
      prompt: `Em qual região do braço da guitarra se encontra esta posição de ${position.symbol} (casa inicial ${position.baseFret}ª)?`,
      helperText: 'Região Aberta: 0–4 | Região Média: 5–9 | Região Aguda: 10–17.',
      options: [
        { id: 'aberta', label: 'Região Aberta (casas 0–4)' },
        { id: 'media', label: 'Região Média (casas 5–9)' },
        { id: 'aguda', label: 'Região Aguda (casas 10–17)' },
      ],
      correctOptionId: position.region,
      explanation: `Partindo da casa ${position.baseFret}, esta digitação ocupa a região ${position.region} do braço.`,
    });
  }

  return drills;
}

// =====================================================================
// D. MEMORIZAÇÃO & TREINAMENTO AUDITIVO + REVISÃO ESPAÇADA
// =====================================================================
export function generateMemorizationDrills(
  position: GuitarChordPosition
): GuitarMemorizationDrill[] {
  const tuningId = position.tuningId;
  const catalog = getGuitarCatalog(tuningId);

  // Seleciona 3 acordes contrastantes da mesma tônica (ou vizinhos) presentes no catálogo real
  const sameRootDifferentFamily: GuitarChordPosition[] = [];
  const seenFamily = new Set<string>([position.familyId]);

  for (const p of catalog) {
    if (
      p.root === position.root &&
      !seenFamily.has(p.familyId) &&
      (p.voicingType === 'open' || p.voicingType === 'barre' || p.voicingType === 'caged' || p.voicingType === 'drop2')
    ) {
      seenFamily.add(p.familyId);
      sameRootDifferentFamily.push(p);
      if (sameRootDifferentFamily.length >= 3) break;
    }
  }

  const candidatePositions = [position, ...sameRootDifferentFamily];
  const quizOptions: GuitarPracticeOption[] = candidatePositions
    .map((p) => ({
      id: p.id,
      label: p.symbol,
      sublabel: p.namePt,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return [
    {
      kind: 'visual_quiz',
      position,
      hideSymbolInDiagram: true,
      prompt: 'Reconhecimento Visual: qual cifra corresponde exatamente ao diagrama exibido?',
      helperText: `Analise as notas marcadas no diagrama (${position.notesPlayed.join(' · ')}) e a localização da tônica em vermelho.`,
      options: quizOptions,
      correctOptionId: position.id,
      candidatePositions,
      explanation: `O desenho formado pelas notas ${position.notesPlayed.join(' · ')} na ${position.baseFret}ª casa corresponde a ${position.symbol} (${position.namePt}).`,
    },
    {
      kind: 'ear_quiz',
      position,
      hideSymbolInDiagram: true,
      prompt: 'Reconhecimento Auditivo: ouça o timbre real das cordas e identifique qual acorde foi tocado.',
      helperText: 'Use os botões de Batida ou Arpejo para comparar a sonoridade maior, menor, dominante ou suspensa.',
      options: quizOptions,
      correctOptionId: position.id,
      candidatePositions,
      explanation: `O áudio executado reproduziu as frequências reais de ${position.symbol} (${position.formulaLabels.join(' - ')}).`,
    },
  ];
}

export interface SpacedReviewItem {
  position: GuitarChordPosition;
  stats: GuitarChordPositionStats;
  priorityReason: string;
}

export function buildSpacedReviewQueue(
  progress: UserProgress,
  tuningId: GuitarTuningId = 'standard'
): SpacedReviewItem[] {
  const gp = progress.guitarChordPractice;
  if (!gp || !gp.positions) return [];

  const today = new Date().toISOString().slice(0, 10);
  const items: SpacedReviewItem[] = [];

  for (const stats of Object.values(gp.positions)) {
    const pos = getCanonicalPositionById(stats.positionId, tuningId);
    if (!pos) continue;

    const isLowAccuracy = stats.accuracyPercent < 80;
    const isDue = stats.nextReviewDate <= today;
    if (isLowAccuracy || isDue || !stats.mastered) {
      items.push({
        position: pos,
        stats,
        priorityReason: isLowAccuracy
          ? `Taxa de acerto ${stats.accuracyPercent}% (reforçar)`
          : isDue
            ? 'Revisão espaçada agendada para hoje'
            : 'Em consolidação para domínio',
      });
    }
  }

  return items.sort((a, b) => a.stats.accuracyPercent - b.stats.accuracyPercent);
}

// =====================================================================
// E. PRÁTICA RÍTMICA COM METRÔNOMO & PROGRESSÃO DE BPM
// =====================================================================
export function generateRhythmPrograms(
  position: GuitarChordPosition
): GuitarRhythmProgram[] {
  const transitions = generateChordTransitionSequences(position);
  const twoChord = transitions.find((t) => t.transitionType === 'two_chords');
  const prog = transitions.find((t) => t.transitionType === 'progression');

  const programs: GuitarRhythmProgram[] = [
    {
      id: `rhythm-focus-${position.id}`,
      title: `Pulso & Ataque Limpo em ${position.symbol}`,
      positions: [position],
      initialBpm: 65,
      targetBpm: 105,
      bpmStep: 5,
      beatsPerChord: 4,
      autoAdvanceBars: 4,
      feel: '4/4 Direto',
    },
  ];

  if (twoChord) {
    programs.push({
      id: `rhythm-two-${position.id}`,
      title: twoChord.title,
      positions: twoChord.positions,
      initialBpm: 70,
      targetBpm: 115,
      bpmStep: 5,
      beatsPerChord: 4,
      autoAdvanceBars: 4,
      feel: 'Condução Pop/Rock',
    });
  }

  if (prog) {
    programs.push({
      id: `rhythm-prog-${position.id}`,
      title: prog.title,
      positions: prog.positions,
      initialBpm: 72,
      targetBpm: 120,
      bpmStep: 5,
      beatsPerChord: 4,
      autoAdvanceBars: 2,
      feel: '2 Tempos por Acorde',
    });
  }

  return programs;
}

export const GUITAR_PRACTICE_MODE_META: Array<{
  id: GuitarChordPracticeModeId;
  title: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'chord_formation',
    title: 'Formação de Acordes',
    shortLabel: 'Formação',
    description: 'Monte notas, identifique graus R/3/5/7 e compare qualidades harmônicas.',
  },
  {
    id: 'chord_transitions',
    title: 'Troca de Acordes & CAGED',
    shortLabel: 'Trocas & CAGED',
    description: 'Alterne pares, progressões reais, regiões do mesmo acorde e ciclo CAGED.',
  },
  {
    id: 'neck_mastery',
    title: 'Domínio do Braço',
    shortLabel: 'Braço (0–17)',
    description: 'Localize tônicas, inversões pelo baixo e tríades nos 4 grupos de cordas.',
  },
  {
    id: 'memorization',
    title: 'Memorização & Ouvido',
    shortLabel: 'Memorização',
    description: 'Reconhecimento visual sem cifra, treino auditivo e revisão espaçada.',
  },
  {
    id: 'rhythm_practice',
    title: 'Prática Rítmica & Metrônomo',
    shortLabel: 'Prática Rítmica',
    description: 'Toque no pulso do metrônomo com troca sincronizada e avanço gradual de BPM.',
  },
];
