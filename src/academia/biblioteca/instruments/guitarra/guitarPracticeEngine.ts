import {
  GuitarChordPositionStats,
  GuitarChordPracticeModeId,
  GuitarCompetencyId,
  GuitarCompetencyStats,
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
  noteNameToSemitone,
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

// =====================================================================
// V3.2 — 6 INDICADORES DE DOMÍNIO + 5 NÍVEIS PROGRESSIVOS
// =====================================================================
export const GUITAR_COMPETENCY_META: Array<{
  id: GuitarCompetencyId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'visual_recognition',
    label: 'Reconhecimento Visual',
    shortLabel: 'Visual',
    description: 'Identificar cifra, desenho e estrutura no diagrama sem apoio do nome.',
  },
  {
    id: 'harmonic_construction',
    label: 'Construção Harmônica',
    shortLabel: 'Construção',
    description: 'Montar notas reais, graus R/3/5/7/9 e inversões conscientes.',
  },
  {
    id: 'neck_location',
    label: 'Localização no Braço',
    shortLabel: 'Braço 0–17',
    description: 'Encontrar tônicas, notas-alvo e tríades nas casas 0–17.',
  },
  {
    id: 'practical_execution',
    label: 'Execução Prática & CAGED',
    shortLabel: 'Execução',
    description: 'Trocar shapes, conectar regiões do sistema CAGED e conduzir vozes.',
  },
  {
    id: 'ear_perception',
    label: 'Percepção Auditiva',
    shortLabel: 'Ouvido',
    description: 'Distinguir qualidades harmônicas e progressões reais pelo timbre da guitarra.',
  },
  {
    id: 'musical_application',
    label: 'Aplicação Musical',
    shortLabel: 'Aplicação',
    description: 'Tocar cadências no pulso do metrônomo e aplicar substituições harmônicas.',
  },
];

export interface GuitarCompetencyEvaluation extends GuitarCompetencyStats {
  label: string;
  shortLabel: string;
}

export function evaluateGuitarCompetencies(progress: UserProgress): {
  pillars: GuitarCompetencyEvaluation[];
  masteredCount: number;
  overallAccuracy: number;
} {
  const globalComps = progress.guitarChordPractice?.globalCompetencies || {};
  const pillars: GuitarCompetencyEvaluation[] = GUITAR_COMPETENCY_META.map((meta) => {
    const raw = globalComps[meta.id];
    const attempts = raw?.attempts || 0;
    const correct = raw?.correct || 0;
    const accuracyPercent = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
    const mastered = Boolean(raw?.mastered || (attempts >= 3 && accuracyPercent >= 80));
    return {
      competencyId: meta.id,
      label: meta.label,
      shortLabel: meta.shortLabel,
      attempts,
      correct,
      accuracyPercent,
      mastered,
      masteredDate: raw?.masteredDate,
      lastPracticedDate: raw?.lastPracticedDate,
    };
  });

  const totalAtt = pillars.reduce((sum, p) => sum + p.attempts, 0);
  const totalCor = pillars.reduce((sum, p) => sum + p.correct, 0);
  return {
    pillars,
    masteredCount: pillars.filter((p) => p.mastered).length,
    overallAccuracy: totalAtt > 0 ? Math.round((totalCor / totalAtt) * 100) : 0,
  };
}

export interface GuitarCurriculumLevelDef {
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  targetMode: GuitarChordPracticeModeId;
  primaryCompetencies: GuitarCompetencyId[];
  focusSummary: string;
}

export const PRACTICE_CURRICULUM_LEVELS: GuitarCurriculumLevelDef[] = [
  {
    level: 1,
    title: 'Nível 1 — Reconhecimento',
    subtitle: 'Visual, Intervalos & Tônica no Braço',
    targetMode: 'memorization',
    primaryCompetencies: ['visual_recognition', 'neck_location'],
    focusSummary: 'Reconhecer cifras no diagrama, ler graus intervalares e localizar notas 0–17.',
  },
  {
    level: 2,
    title: 'Nível 2 — Construção',
    subtitle: 'Montagem, Inversões & Tríades',
    targetMode: 'chord_formation',
    primaryCompetencies: ['harmonic_construction'],
    focusSummary: 'Selecionar notas reais do acorde, identificar inversões e grupos de cordas.',
  },
  {
    level: 3,
    title: 'Nível 3 — Mobilidade',
    subtitle: 'Regiões & CAGED Avançado (5 Formas)',
    targetMode: 'chord_transitions',
    primaryCompetencies: ['practical_execution', 'neck_location'],
    focusSummary: 'Conectar as 5 formas CAGED (C-A-G-E-D) e alternar regiões sem perder a condução.',
  },
  {
    level: 4,
    title: 'Nível 4 — Percepção',
    subtitle: 'Ouvido: Acordes & Progressões Reais',
    targetMode: 'memorization',
    primaryCompetencies: ['ear_perception'],
    focusSummary: 'Diferenciar qualidades harmônicas e reconhecer progressões reais executadas no áudio.',
  },
  {
    level: 5,
    title: 'Nível 5 — Aplicação',
    subtitle: 'Ritmo, BPM Progressivo & Substituições',
    targetMode: 'rhythm_practice',
    primaryCompetencies: ['musical_application'],
    focusSummary: 'Aplicar cadências no metrônomo com avanço de BPM e substituições harmônicas.',
  },
];

// =====================================================================
// V3.2 — EXPLORADOR HARMÔNICO DE NOTA NO BRAÇO (CASAS 0–17)
// =====================================================================
export interface FretboardNoteOccurrence {
  stringIndex: number; // 0 (6ª) .. 5 (1ª)
  stringNumber: number; // 6 .. 1
  stringLabel: string;
  fret: number; // 0..17
  note: string;
  notePt: string;
  octave: number;
  midi: number;
  frequencyHz: number;
}

export interface NoteHarmonicApplication {
  roleLabel: string;
  roleCategory: 'Fundamental' | 'Terça' | 'Quinta' | 'Sétima' | 'Extensão';
  chordSymbol: string;
  chordRoot: string;
  familyId: GuitarChordFamilyId;
  explanation: string;
  samplePosition?: GuitarChordPosition;
}

export interface NoteFretboardAnalysis {
  note: string;
  notePt: string;
  semitone: number;
  occurrences: FretboardNoteOccurrence[];
  applications: NoteHarmonicApplication[];
}

export function analyzeNoteHarmonicApplications(
  noteInput: string,
  tuningId: GuitarTuningId = 'standard'
): NoteFretboardAnalysis {
  const semitone = noteNameToSemitone(noteInput);
  const rootMatch =
    TWELVE_GUITAR_ROOTS.find((r) => r.semitone === semitone) || TWELVE_GUITAR_ROOTS[0];
  const displayNote =
    rootMatch.preferFlat && rootMatch.enharmonic ? rootMatch.enharmonic : rootMatch.cipher;
  const tuning = GUITAR_TUNINGS[tuningId];
  const catalog = getGuitarCatalog(tuningId);

  const occurrences: FretboardNoteOccurrence[] = [];
  for (let s = 0; s < 6; s++) {
    for (let f = 0; f <= 17; f++) {
      const resolved = resolveGuitarNoteAtFret(s, f, tuningId, rootMatch.preferFlat);
      if (resolved.semitone === semitone) {
        occurrences.push({
          stringIndex: s,
          stringNumber: 6 - s,
          stringLabel: tuning.labels[s],
          fret: f,
          note: resolved.note,
          notePt: resolved.notePt,
          octave: resolved.octave,
          midi: resolved.midi,
          frequencyHz: resolved.frequencyHz,
        });
      }
    }
  }

  // Descobre papéis harmônicos reais que essa nota assume em acordes diferentes
  const roleTemplates: Array<{
    offsetFromChordRoot: number;
    familyId: GuitarChordFamilyId;
    roleLabel: string;
    roleCategory: NoteHarmonicApplication['roleCategory'];
    explainFn: (note: string, chordSym: string) => string;
  }> = [
    {
      offsetFromChordRoot: 0,
      familyId: 'major',
      roleLabel: 'Fundamental (R)',
      roleCategory: 'Fundamental',
      explainFn: (n, c) => `${n} dá o nome e o centro gravitacional do acorde ${c}.`,
    },
    {
      offsetFromChordRoot: 4,
      familyId: 'maj7',
      roleLabel: 'Terça Maior (3)',
      roleCategory: 'Terça',
      explainFn: (n, c) => `${n} define o caráter maior luminoso dentro de ${c}.`,
    },
    {
      offsetFromChordRoot: 3,
      familyId: 'm7',
      roleLabel: 'Terça Menor (b3)',
      roleCategory: 'Terça',
      explainFn: (n, c) => `${n} confere a sonoridade menor característica de ${c}.`,
    },
    {
      offsetFromChordRoot: 7,
      familyId: 'major',
      roleLabel: 'Quinta Justa (5)',
      roleCategory: 'Quinta',
      explainFn: (n, c) => `${n} reforça a estabilidade harmônica como 5ª justa de ${c}.`,
    },
    {
      offsetFromChordRoot: 10,
      familyId: '7',
      roleLabel: 'Sétima Menor (b7)',
      roleCategory: 'Sétima',
      explainFn: (n, c) => `${n} cria o trítono dominante junto à terça de ${c}.`,
    },
    {
      offsetFromChordRoot: 11,
      familyId: 'maj7',
      roleLabel: 'Sétima Maior (7M)',
      roleCategory: 'Sétima',
      explainFn: (n, c) => `${n} adiciona sofisticação e suavidade em ${c}.`,
    },
    {
      offsetFromChordRoot: 2,
      familyId: 'add9',
      roleLabel: 'Nona Maior (9)',
      roleCategory: 'Extensão',
      explainFn: (n, c) => `${n} atua como cor/extensão melódica de 9ª em ${c}.`,
    },
    {
      offsetFromChordRoot: 9,
      familyId: '6/9',
      roleLabel: 'Sexta / 13ª (6)',
      roleCategory: 'Extensão',
      explainFn: (n, c) => `${n} entrega brilho típico de Jazz e Bossa Nova como 6ª de ${c}.`,
    },
  ];

  const applications: NoteHarmonicApplication[] = roleTemplates.map((rt) => {
    const chordRootSemi = (semitone - rt.offsetFromChordRoot + 12) % 12;
    const chordRootDef = TWELVE_GUITAR_ROOTS[chordRootSemi];
    const chordDisplayRoot =
      chordRootDef.preferFlat && chordRootDef.enharmonic
        ? chordRootDef.enharmonic
        : chordRootDef.cipher;
    const formula = GUITAR_CHORD_FORMULAS[rt.familyId];
    const chordSymbol = `${chordDisplayRoot}${formula.symbolSuffix}`;
    const samplePosition = catalog.find(
      (p) =>
        (p.root === chordRootDef.cipher || p.root === chordRootDef.enharmonic) &&
        p.familyId === rt.familyId &&
        p.voicingType !== 'triad'
    );

    return {
      roleLabel: rt.roleLabel,
      roleCategory: rt.roleCategory,
      chordSymbol,
      chordRoot: chordRootDef.cipher,
      familyId: rt.familyId,
      explanation: rt.explainFn(displayNote, chordSymbol),
      samplePosition,
    };
  });

  return {
    note: displayNote,
    notePt: rootMatch.pt,
    semitone,
    occurrences,
    applications,
  };
}

// =====================================================================
// V3.2 — CAGED AVANÇADO (MAPA INTERLIGADO DAS 5 FORMAS C-A-G-E-D)
// =====================================================================
export interface CagedFormCardData {
  form: GuitarCagedForm;
  position: GuitarChordPosition;
  isNativeFamily: boolean;
  fretSpanLabel: string;
  regionLabel: string;
  rootStrings: number[]; // ex: [6, 1] ou [5]
  prevForm: GuitarCagedForm;
  nextForm: GuitarCagedForm;
  connectionExplanation: string;
  progressionChords: GuitarChordPosition[];
}

const CAGED_CONNECTIONS: Record<GuitarCagedForm, string> = {
  C: 'A tônica no dedo 4 (5ª corda) da Forma C torna-se exatamente a âncora da pestana da Forma A logo acima.',
  A: 'As notas agudas das cordas 2–4 da pestana na Forma A conectam-se diretamente às cordas soltas/pestana da Forma G.',
  G: 'A tônica na 6ª e 1ª cordas (dedos 3 e 4) da Forma G marca o ponto exato onde inicia a pestana da Forma E.',
  E: 'A tônica na 4ª corda (oitava central da Forma E) serve de ponto de partida para montar a Forma D logo à frente.',
  D: 'As notas agudas da Forma D (cordas 1–3) coincidem com o bloco agudo da Forma C uma oitava acima.',
};

export function buildAdvancedCagedMap(
  rootInput: string,
  familyId: GuitarChordFamilyId = 'major',
  tuningId: GuitarTuningId = 'standard'
): CagedFormCardData[] {
  const nativePositions = getPositionsForGuitarChord(rootInput, familyId, tuningId);
  const isMinorTarget =
    familyId === 'minor' ||
    familyId === 'm7' ||
    familyId === 'm9' ||
    familyId === 'm6' ||
    familyId === 'm11' ||
    familyId === 'm13' ||
    familyId === 'mMaj7' ||
    familyId === 'm7b5';
  const fallbackFamily: GuitarChordFamilyId = isMinorTarget ? 'minor' : 'major';
  const fallbackPositions = getPositionsForGuitarChord(rootInput, fallbackFamily, tuningId);

  const cards: CagedFormCardData[] = [];
  for (let i = 0; i < CAGED_ORDER.length; i++) {
    const form = CAGED_ORDER[i];
    const nativeMatch = nativePositions.find((p) => p.cagedForm === form);
    const chosen = nativeMatch || fallbackPositions.find((p) => p.cagedForm === form);
    if (!chosen) continue;

    const positive = chosen.frets.filter((f) => f > 0);
    const minF = positive.length > 0 ? Math.min(...positive) : 0;
    const maxF = positive.length > 0 ? Math.max(...positive) : 0;
    const rootStrings = chosen.stringNotes.filter((sn) => sn.isRoot).map((sn) => sn.stringNumber);

    // Monta progressão I-IV-V (ou i-iv-V7) dentro da mesma região do braço para aplicação prática
    const fourthRoot = transposeRootCipher(chosen.root, 5);
    const fifthRoot = transposeRootCipher(chosen.root, 7);
    const ivFam: GuitarChordFamilyId = isMinorTarget ? 'minor' : 'major';
    const vFam: GuitarChordFamilyId = '7';
    const ivPos = pickClosestPosition(fourthRoot, ivFam, chosen.baseFret, tuningId);
    const vPos = pickClosestPosition(fifthRoot, vFam, chosen.baseFret, tuningId);
    const progressionChords = [chosen, ivPos, vPos].filter((p): p is GuitarChordPosition =>
      Boolean(p)
    );

    cards.push({
      form,
      position: chosen,
      isNativeFamily: Boolean(nativeMatch),
      fretSpanLabel: chosen.frets.includes(0) ? `Casas 0–${Math.max(3, maxF)}` : `Casas ${minF}–${maxF}`,
      regionLabel:
        chosen.region === 'aberta'
          ? 'Região Aberta'
          : chosen.region === 'media'
            ? 'Região Média'
            : 'Região Aguda',
      rootStrings,
      prevForm: CAGED_ORDER[(i + CAGED_ORDER.length - 1) % CAGED_ORDER.length],
      nextForm: CAGED_ORDER[(i + 1) % CAGED_ORDER.length],
      connectionExplanation: CAGED_CONNECTIONS[form],
      progressionChords,
    });
  }

  return cards.sort((a, b) => a.position.baseFret - b.position.baseFret);
}

// =====================================================================
// V3.2 — NÍVEL 4: RECONHECIMENTO AUDITIVO DE PROGRESSÕES REAIS
// =====================================================================
export interface EarProgressionOption {
  id: string;
  label: string;
  romanFormula: string;
  chordsLabel: string;
  positions: GuitarChordPosition[];
}

export interface EarProgressionDrill {
  id: string;
  root: string;
  prompt: string;
  helperText: string;
  targetPositions: GuitarChordPosition[];
  correctOptionId: string;
  options: EarProgressionOption[];
  explanation: string;
}

export function generateEarProgressionDrills(
  position: GuitarChordPosition
): EarProgressionDrill[] {
  const tuningId = position.tuningId;
  const r1 = position.root;
  const r2 = transposeRootCipher(r1, 2);
  const r4 = transposeRootCipher(r1, 5);
  const r5 = transposeRootCipher(r1, 7);
  const r6 = transposeRootCipher(r1, 9);

  const buildChain = (targets: Array<{ r: string; f: GuitarChordFamilyId }>): GuitarChordPosition[] =>
    targets
      .map((t, idx) =>
        idx === 0 && t.r === position.root && t.f === position.familyId
          ? position
          : pickClosestPosition(t.r, t.f, position.baseFret, tuningId)
      )
      .filter((p): p is GuitarChordPosition => Boolean(p));

  const templates: Array<{
    id: string;
    label: string;
    romanFormula: string;
    targets: Array<{ r: string; f: GuitarChordFamilyId }>;
  }> = [
    {
      id: 'prog_1_4_5',
      label: 'I → IV → V (Clássico Maior)',
      romanFormula: 'I - IV - V',
      targets: [
        { r: r1, f: 'major' },
        { r: r4, f: 'major' },
        { r: r5, f: '7' },
      ],
    },
    {
      id: 'prog_2_5_1',
      label: 'ii → V7 → Imaj7 (Cadência Jazz/MPB)',
      romanFormula: 'ii - V7 - Imaj7',
      targets: [
        { r: r2, f: 'm7' },
        { r: r5, f: '7' },
        { r: r1, f: 'maj7' },
      ],
    },
    {
      id: 'prog_1_5_6_4',
      label: 'I → V → vi → IV (Pop / Rock)',
      romanFormula: 'I - V - vi - IV',
      targets: [
        { r: r1, f: 'major' },
        { r: r5, f: 'major' },
        { r: r6, f: 'minor' },
        { r: r4, f: 'major' },
      ],
    },
    {
      id: 'prog_minor_1_4_5',
      label: 'i → iv → V7 (Cadência Menor)',
      romanFormula: 'i - iv - V7',
      targets: [
        { r: r1, f: 'minor' },
        { r: r4, f: 'minor' },
        { r: r5, f: '7' },
      ],
    },
  ];

  const options: EarProgressionOption[] = templates
    .map((tpl) => {
      const positions = buildChain(tpl.targets);
      return {
        id: tpl.id,
        label: tpl.label,
        romanFormula: tpl.romanFormula,
        chordsLabel: positions.map((p) => p.symbol).join(' → '),
        positions,
      };
    })
    .filter((o) => o.positions.length >= 3);

  const isMinorContext =
    position.familyId === 'minor' ||
    position.familyId === 'm7' ||
    position.familyId === 'm9';
  const primaryCorrectId = isMinorContext
    ? 'prog_minor_1_4_5'
    : position.familyId === 'maj7' || position.familyId === '7' || position.familyId === '9'
      ? 'prog_2_5_1'
      : 'prog_1_4_5';

  const primaryOpt = options.find((o) => o.id === primaryCorrectId) || options[0];
  const secondaryOpt = options.find((o) => o.id === 'prog_1_5_6_4') || options[1] || options[0];

  const drills: EarProgressionDrill[] = [];
  if (primaryOpt) {
    drills.push({
      id: `ear-prog-1-${position.id}`,
      root: r1,
      prompt: 'Ouça a sequência harmônica executada na guitarra e identifique a progressão real.',
      helperText: `Centro tonal de referência: ${r1}. Repare no movimento de tensão dominante (V7) e resolução.`,
      targetPositions: primaryOpt.positions,
      correctOptionId: primaryOpt.id,
      options,
      explanation: `Você ouviu ${primaryOpt.label}: ${primaryOpt.chordsLabel}.`,
    });
  }
  if (secondaryOpt && secondaryOpt.id !== primaryOpt?.id) {
    drills.push({
      id: `ear-prog-2-${position.id}`,
      root: r1,
      prompt: 'Segundo desafio auditivo: reconheça esta cadência completa de 4 acordes.',
      helperText: `Observe a passagem pelo acorde relativo menor (${r6}m).`,
      targetPositions: secondaryOpt.positions,
      correctOptionId: secondaryOpt.id,
      options,
      explanation: `A cadência executada foi ${secondaryOpt.label}: ${secondaryOpt.chordsLabel}.`,
    });
  }

  return drills;
}

// =====================================================================
// V3.2 — NÍVEL 5: SUBSTITUIÇÕES HARMÔNICAS COMPATÍVEIS
// =====================================================================
export interface HarmonicSubstitutionOption {
  id: string;
  categoryLabel: 'Relativa Direta' | 'Extensão / Cor' | 'SubV7 (Trítono)' | 'Passagem Diminuta';
  targetPosition: GuitarChordPosition;
  sharedNotes: string[];
  theoryRationale: string;
}

export function generateHarmonicSubstitutions(
  position: GuitarChordPosition
): HarmonicSubstitutionOption[] {
  const tuningId = position.tuningId;
  const subs: HarmonicSubstitutionOption[] = [];

  const addCandidate = (
    categoryLabel: HarmonicSubstitutionOption['categoryLabel'],
    targetRoot: string,
    targetFamily: GuitarChordFamilyId,
    rationale: string
  ) => {
    const candidate = pickClosestPosition(targetRoot, targetFamily, position.baseFret, tuningId);
    if (!candidate || candidate.id === position.id) return;
    if (subs.some((s) => s.targetPosition.id === candidate.id)) return;
    const sharedNotes = position.notes.filter((n) => candidate.notes.includes(n));
    subs.push({
      id: `sub-${candidate.id}`,
      categoryLabel,
      targetPosition: candidate,
      sharedNotes,
      theoryRationale: rationale,
    });
  };

  const isMinor =
    position.familyId === 'minor' ||
    position.familyId === 'm7' ||
    position.familyId === 'm9' ||
    position.familyId === 'm6' ||
    position.familyId === 'm11' ||
    position.familyId === 'm13';

  const isDominant =
    position.familyId === '7' ||
    position.familyId === '9' ||
    position.familyId === '13' ||
    position.familyId === '7sus4' ||
    position.familyId === '7b9' ||
    position.familyId === '7#9' ||
    position.familyId === '7b13' ||
    position.familyId === '7alt';

  if (isDominant) {
    // SubV7 (Trítono: +6 semitons) — compartilha exatamente o trítono 3ª <-> b7!
    const tritoneRoot = transposeRootCipher(position.root, 6);
    addCandidate(
      'SubV7 (Trítono)',
      tritoneRoot,
      '7b5',
      `Substituição pelo SubV7 (${tritoneRoot}7b5): mantém o mesmo trítono entre 3ª e b7 para resolver por semitom na tônica.`
    );
    addCandidate(
      'SubV7 (Trítono)',
      tritoneRoot,
      '7',
      `Substituição pelo dominante substituto ${tritoneRoot}7 criando linha cromática descendente no baixo.`
    );
    addCandidate(
      'Extensão / Cor',
      position.root,
      position.familyId === '13' ? '7sus4' : '13',
      `Enriquecimento tímbrico sobre o mesmo centro dominante de ${position.root}, preservando função de tensão.`
    );
    const dimAbove = transposeRootCipher(position.root, 4);
    addCandidate(
      'Passagem Diminuta',
      dimAbove,
      'dim7',
      `O acorde diminuto sobre a terça (${dimAbove}dim7) reproduz ${position.root}7(b9) sem fundamental.`
    );
  } else if (isMinor) {
    // Relativa Maior (+3 semitons)
    const relMajorRoot = transposeRootCipher(position.root, 3);
    addCandidate(
      'Relativa Direta',
      relMajorRoot,
      'maj7',
      `${relMajorRoot}maj7 é o acorde relativo maior de ${position.symbol}, compartilhando a tríade estrutural.`
    );
    addCandidate(
      'Extensão / Cor',
      position.root,
      position.familyId === 'm9' ? 'm11' : 'm9',
      `Adiciona a 9ª/11ª para ampliar a cor modal sem alterar a função menor de ${position.symbol}.`
    );
    addCandidate(
      'Extensão / Cor',
      position.root,
      'm6',
      `Substituição Dórica (${position.root}m6), muito usada como acorde de repouso no Jazz menor e MPB.`
    );
  } else {
    // Relativa Menor (+9 semitons / 6º grau) & III grau menor (+4 semitons)
    const relMinorRoot = transposeRootCipher(position.root, 9);
    const mediantRoot = transposeRootCipher(position.root, 4);
    addCandidate(
      'Relativa Direta',
      relMinorRoot,
      'm7',
      `${relMinorRoot}m7 é a relativa menor de ${position.symbol} (vi grau), compartilhando 3 notas estruturais.`
    );
    addCandidate(
      'Relativa Direta',
      mediantRoot,
      'm7',
      `${mediantRoot}m7 (iii grau) compartilha 3ª, 5ª e 7M de ${position.root}maj7, atuando como tônica sem o baixo fundamental.`
    );
    addCandidate(
      'Extensão / Cor',
      position.root,
      position.familyId === '6/9' ? 'maj9' : '6/9',
      `Troca a sonoridade base de ${position.symbol} pela abertura cristalina de ${position.root}6/9 / maj9.`
    );
  }

  return subs;
}
