// =============================================================
// GUITAR ACADEMY — PATCH V3.3: MOTOR DE TÉCNICA & PERFORMANCE
// src/academia/tecnica/guitarTechniqueEngine.ts
//
// 6 Módulos Progressivos × 3 Níveis (iniciante / intermediario / avancado):
// 1. Palhetada (Alternate, Downpicking, Economy, Sincronia, Ruído)
// 2. Legato (Hammer-on, Pull-off, Combinações, Fluidez)
// 3. Bends e Vibrato (1/2 tom, 1 tom, Afinação, Vibrato, Sustentação)
// 4. Slides e Articulação (Ascendente, Descendente, Transições, Combinada)
// 5. Velocidade e Resistência (Escalas, Sequências, Metrônomo Adaptativo)
// 6. Expressividade (Dinâmica, Fraseado, Acentuação, Aplicação Musical)
// =============================================================

import {
  GuitarTechniqueExerciseStats,
  GuitarTechniqueLevel,
  GuitarTechniqueModuleId,
  GuitarTechniqueModuleProgress,
  UserProgress,
} from '../../types';
import {
  TechniqueAudioTargetSpec,
} from './guitarTechniqueAudioAnalyzer';
import { resolveGuitarNoteAtFret } from '../biblioteca/instruments/guitarra/guitarChordEngine';

export interface TechniqueNoteStep {
  stringNumber: number; // 6 (E2) .. 1 (E4)
  fret: number;
  noteCipher: string;
  octave: number;
  frequencyHz: number;
  articulation?: 'down' | 'up' | 'hammer' | 'pull' | 'bend_half' | 'bend_full' | 'vibrato' | 'slide_up' | 'slide_down' | 'accent';
  label?: string;
}

export interface TechniqueGuidedQuestion {
  id: string;
  prompt: string;
  metricTarget: 'synchronization' | 'fluidity' | 'endurance' | 'rhythm' | 'intonation';
}

export interface GuitarTechniqueExercise {
  id: string;
  moduleId: GuitarTechniqueModuleId;
  level: GuitarTechniqueLevel;
  title: string;
  subFocus: string;
  skillId: string;
  startBpm: number;
  targetBpm: number;
  bpmStep: number;
  subdivision: 'quarter' | 'eighth' | 'triplet' | 'sixteenth';
  beatsPerMeasure: number;
  tablature: string;
  notesSequence: TechniqueNoteStep[];
  audioSpec: TechniqueAudioTargetSpec;
  biomechanicalFocus: string[];
  commonMistakes: string[];
  guidedQuestions: TechniqueGuidedQuestion[];
  passScoreThreshold: number;
}

export interface GuitarTechniqueModuleMeta {
  id: GuitarTechniqueModuleId;
  title: string;
  shortTitle: string;
  subtitle: string;
  highlights: string[];
}

export const GUITAR_TECHNIQUE_MODULES: GuitarTechniqueModuleMeta[] = [
  {
    id: 'picking',
    title: '1. Palhetada & Sincronia',
    shortTitle: 'Palhetada',
    subtitle: 'Alternate, Downpicking, Economy, Sincronia e Controle de Ruído',
    highlights: [
      'Alternate picking estrito (↓ ↑)',
      'Downpicking articulado e palm mute',
      'Economy picking entre cordas',
      'Abafamento limpo de cordas vizinhas',
    ],
  },
  {
    id: 'legato',
    title: '2. Legato & Fluidez',
    shortTitle: 'Legato',
    subtitle: 'Hammer-on, Pull-off, Combinações e Uniformidade Dinâmica',
    highlights: [
      'Hammer-on preciso junto ao traste',
      'Pull-off com beliscão controlado',
      'Trilos e padrões 3 notas por corda',
      'Equilíbrio de volume sem palheta',
    ],
  },
  {
    id: 'bends_vibrato',
    title: '3. Bends & Vibrato',
    shortTitle: 'Bends & Vibrato',
    subtitle: 'Bends de 1/2 Tom e 1 Tom, Controle de Afinação e Vibrato Expressivo',
    highlights: [
      'Bend ½ tom (+100 cents) medido por DSP',
      'Bend 1 tom (+200 cents) com apoio de 3 dedos',
      'Vibrato cíclico estável sem desafinar',
      'Sustentação limpa e retorno controlado',
    ],
  },
  {
    id: 'slides_articulation',
    title: '4. Slides & Articulação',
    shortTitle: 'Slides',
    subtitle: 'Slides Ascendentes/Descendentes, Saltos de Região e Articulação Combinada',
    highlights: [
      'Slide ascendente (/) sem perder pressão',
      'Slide descendente (\) com freio preciso',
      'Transições horizontais entre posições',
      'Combinação slide + ligado + vibrato',
    ],
  },
  {
    id: 'speed_endurance',
    title: '5. Velocidade & Resistência',
    shortTitle: 'Velocidade',
    subtitle: 'Escalas, Sequências, Metrônomo Adaptativo e Controle de Precisão',
    highlights: [
      'Padrões escalares em semicolcheias',
      'Sequências em grupos de 3 e 4 notas',
      'Speed Trainer progressivo por compassos',
      'Resistência sem tensão no punho',
    ],
  },
  {
    id: 'expressiveness',
    title: '6. Expressividade & Fraseado',
    shortTitle: 'Expressividade',
    subtitle: 'Dinâmica, Fraseado, Acentuação, Controle de Ruído e Aplicação Musical',
    highlights: [
      'Dinâmica piano ↔ forte controlada',
      'Acentuação rítmica e ghost notes',
      'Motivos melódicos com respiração',
      'Aplicação musical com limpeza absoluta',
    ],
  },
];

export const TECHNIQUE_LEVEL_META: Record<
  GuitarTechniqueLevel,
  { label: string; order: number; requirementHint: string }
> = {
  iniciante: {
    label: 'Iniciante',
    order: 1,
    requirementHint: 'Acesso imediato para construir base motora limpa.',
  },
  intermediario: {
    label: 'Intermediário',
    order: 2,
    requirementHint: 'Desbloqueia após comprovar ≥ 2 aprovações e ≥ 75% de precisão no nível Iniciante deste módulo.',
  },
  avancado: {
    label: 'Avançado',
    order: 3,
    requirementHint: 'Desbloqueia após comprovar ≥ 2 aprovações e ≥ 75% de precisão no nível Intermediário deste módulo.',
  },
};

function makeNote(
  stringNumber: number,
  fret: number,
  articulation?: TechniqueNoteStep['articulation'],
  label?: string
): TechniqueNoteStep {
  const stringIndex = 6 - stringNumber; // 6ª corda = idx 0, 1ª corda = idx 5
  const resolved = resolveGuitarNoteAtFret(stringIndex, fret, 'standard');
  return {
    stringNumber,
    fret,
    noteCipher: resolved.note,
    octave: resolved.octave,
    frequencyHz: resolved.frequencyHz,
    articulation,
    label,
  };
}

export const GUITAR_TECHNIQUE_EXERCISES: GuitarTechniqueExercise[] = [
  // ======================== 1. PALHETADA ========================
  {
    id: 'tech-picking-init',
    moduleId: 'picking',
    level: 'iniciante',
    title: 'Alternate Picking 1-2-3-4 & Sincronia',
    subFocus: 'Alternate Picking (↓ ↑)',
    skillId: 'skill-alternate-picking',
    startBpm: 60,
    targetBpm: 110,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '    ↓ ↑ ↓ ↑   ↓ ↑ ↓ ↑   ↓ ↑ ↓ ↑',
      'e|----------------------------------|',
      'B|----------------------------------|',
      'G|---------------------5-6-7-8------|',
      'D|-----------5-6-7-8----------------|',
      'A|-5-6-7-8--------------------------|',
      'E|----------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(5, 5, 'down'),
      makeNote(5, 6, 'up'),
      makeNote(5, 7, 'down'),
      makeNote(5, 8, 'up'),
      makeNote(4, 5, 'down'),
      makeNote(4, 6, 'up'),
      makeNote(4, 7, 'down'),
      makeNote(4, 8, 'up'),
      makeNote(3, 5, 'down'),
      makeNote(3, 6, 'up'),
      makeNote(3, 7, 'down'),
      makeNote(3, 8, 'up'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['D', 'D#', 'E', 'F', 'G', 'G#', 'A', 'A#', 'C', 'C#'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Alterne rigorosamente ↓ ↑ mesmo na troca entre a 5ª, 4ª e 3ª cordas.',
      'Mantenha a ponta da palheta inclinando cerca de 30°–45° para deslizar sem prender.',
      'Apoie levemente a lateral da palma sobre as cordas graves não tocadas para eliminar ruído.',
    ],
    commonMistakes: [
      'Repetir duas palhetadas para baixo ao subir de corda.',
      'Movimentar o braço inteiro pelo cotovelo em vez de girar o punho com amplitude mínima.',
    ],
    guidedQuestions: [
      { id: 'sync-pick', prompt: 'Conseguiu manter ↓ ↑ estrito sem perder o sincronismo na troca de corda?', metricTarget: 'synchronization' },
      { id: 'noise-pick', prompt: 'As cordas graves ficaram silenciosas (abafadas) enquanto subia para a 3ª corda?', metricTarget: 'fluidity' },
    ],
    passScoreThreshold: 72,
  },
  {
    id: 'tech-picking-inter',
    moduleId: 'picking',
    level: 'intermediario',
    title: 'Downpicking & Palm Mute Rock/Metal',
    subFocus: 'Downpicking & Controle de Ruído',
    skillId: 'skill-alternate-picking',
    startBpm: 90,
    targetBpm: 155,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '    ↓ ↓ ↓ ↓   ↓ ↓ ↓ ↓   ↓ ↓ ↓ ↓',
      'e|----------------------------------|',
      'B|----------------------------------|',
      'G|----------------------------------|',
      'D|----------------------------------|',
      'A|-----------7-------5--------------|',
      'E|-0-0-0-0-----0-0-----0-0-3-0-2-0--|',
    ].join('\n'),
    notesSequence: [
      makeNote(6, 0, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(5, 7, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(5, 5, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(6, 0, 'down'),
      makeNote(6, 3, 'down'),
      makeNote(6, 0, 'down'),
    ],
    audioSpec: {
      mode: 'rhythm_onset',
      expectedNotes: ['E', 'D', 'G'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Mantenha o palm mute logo à frente dos carrinhos da ponte para definição percussiva sem matar a nota.',
      'Use retorno leve e elástico do punho para sustentar todas as notas apenas para baixo (↓).',
    ],
    commonMistakes: [
      'Pressionar a mão direita longe demais da ponte, deixando o som completamente abafado e sem pitch.',
      'Tencionar o antebraço ao passar de 120 BPM.',
    ],
    guidedQuestions: [
      { id: 'down-even', prompt: 'Manteve o ataque exclusivamente para baixo (↓) com volume uniforme?', metricTarget: 'synchronization' },
      { id: 'wrist-relax', prompt: 'Completou o ciclo sem rigidez muscular no antebraço?', metricTarget: 'endurance' },
    ],
    passScoreThreshold: 74,
  },
  {
    id: 'tech-picking-adv',
    moduleId: 'picking',
    level: 'avancado',
    title: 'Economy Picking em 3 Notas por Corda',
    subFocus: 'Economy Picking',
    skillId: 'skill-alternate-picking',
    startBpm: 75,
    targetBpm: 140,
    bpmStep: 5,
    subdivision: 'triplet',
    beatsPerMeasure: 4,
    tablature: [
      '    ↓ ↑ ↓   ↓ ↑ ↓   ↓ ↑ ↓   ↑ ↓ ↑',
      'e|-------------------------5-7-8----|',
      'B|-----------------5-6-8------------|',
      'G|---------4-5-7--------------------|',
      'D|-5-7-9----------------------------|',
      'A|----------------------------------|',
      'E|----------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(4, 5, 'down'),
      makeNote(4, 7, 'up'),
      makeNote(4, 9, 'down'),
      makeNote(3, 4, 'down'),
      makeNote(3, 5, 'up'),
      makeNote(3, 7, 'down'),
      makeNote(2, 5, 'down'),
      makeNote(2, 6, 'up'),
      makeNote(2, 8, 'down'),
      makeNote(1, 5, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 8, 'down'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['G', 'A', 'B', 'C', 'D', 'E', 'F'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Na transição da última nota de uma corda (↓) para a primeira da próxima (↓), faça um micro-varrido contínuo (rest stroke).',
      'Evite acelerar a transição entre cordas — respeite rigorosamente o terceto (3 notas por tempo).',
    ],
    commonMistakes: [
      'Transformar o economy picking em sweep apressado fora do tempo do terceto.',
      'Deixar notas da corda anterior soando juntas.',
    ],
    guidedQuestions: [
      { id: 'econ-rest', prompt: 'Realizou a passagem ↓→↓ entre cordas em movimento único sem travar na corda?', metricTarget: 'fluidity' },
      { id: 'econ-sync', prompt: 'As tercinas permaneceram regulares na passagem de corda?', metricTarget: 'rhythm' },
    ],
    passScoreThreshold: 76,
  },

  // ======================== 2. LEGATO ========================
  {
    id: 'tech-legato-init',
    moduleId: 'legato',
    level: 'iniciante',
    title: 'Hammer-on & Pull-off Fundamentais',
    subFocus: 'Hammer-on & Pull-off',
    skillId: 'skill-expressive-solo',
    startBpm: 60,
    targetBpm: 105,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '    h  p   h  p     h  p   h  p',
      'e|----------------------------------|',
      'B|-5h7p5--5h8p5---------------------|',
      'G|-----------------5h7p5--5h7p5-----|',
      'D|----------------------------------|',
      'A|----------------------------------|',
      'E|----------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 5, 'down'),
      makeNote(2, 7, 'hammer'),
      makeNote(2, 5, 'pull'),
      makeNote(2, 5, 'down'),
      makeNote(2, 8, 'hammer'),
      makeNote(2, 5, 'pull'),
      makeNote(3, 5, 'down'),
      makeNote(3, 7, 'hammer'),
      makeNote(3, 5, 'pull'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['E', 'F#', 'G', 'C', 'D'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Aproxime o dedo martelado bem próximo ao traste metálico para obter clareza máxima.',
      'No pull-off, faça uma leve puxada para baixo com a polpa do dedo — nunca levante o dedo reto para cima.',
    ],
    commonMistakes: [
      'Pull-off fraco onde a segunda nota quase desaparece.',
      'Esbarrar na 1ª corda solta ao puxar a 2ª corda no pull-off.',
    ],
    guidedQuestions: [
      { id: 'leg-vol', prompt: 'O volume das notas ligadas (h/p) ficou próximo ao da nota palhetada?', metricTarget: 'fluidity' },
      { id: 'leg-mut', prompt: 'A ponta do dedo 1 encostou levemente na corda de baixo para evitar ruídos?', metricTarget: 'synchronization' },
    ],
    passScoreThreshold: 72,
  },
  {
    id: 'tech-legato-inter',
    moduleId: 'legato',
    level: 'intermediario',
    title: 'Combinações 3 Notas por Corda (1-2-4 / 1-3-4)',
    subFocus: 'Combinações de Ligados',
    skillId: 'skill-expressive-solo',
    startBpm: 72,
    targetBpm: 125,
    bpmStep: 5,
    subdivision: 'triplet',
    beatsPerMeasure: 4,
    tablature: [
      '    h h  p p   h h  p p',
      'e|-------------------------5h7h8p7p5-|',
      'B|-------------5h6h8p6p5-------------|',
      'G|-5h7h9p7p5-------------------------|',
      'D|-----------------------------------|',
      'A|-----------------------------------|',
      'E|-----------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(3, 5, 'down'),
      makeNote(3, 7, 'hammer'),
      makeNote(3, 9, 'hammer'),
      makeNote(3, 7, 'pull'),
      makeNote(3, 5, 'pull'),
      makeNote(2, 5, 'down'),
      makeNote(2, 6, 'hammer'),
      makeNote(2, 8, 'hammer'),
      makeNote(2, 6, 'pull'),
      makeNote(2, 5, 'pull'),
      makeNote(1, 5, 'down'),
      makeNote(1, 7, 'hammer'),
      makeNote(1, 8, 'hammer'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Palhete apenas a primeira nota de cada corda; mantenha o pulso estável nas 6 subdivisões.',
      'Mantenha o dedo 4 arredondado para martelar com a ponta sem achatar.',
    ],
    commonMistakes: [
      'Apressar o pull-off do dedo 4→3→1 gerando ritmo irregular.',
      'Deixar o polegar atrás do braço alto demais travando a abertura 1–4.',
    ],
    guidedQuestions: [
      { id: 'leg-even', prompt: 'Dedo 4 manteve força equivalente aos dedos 2 e 3?', metricTarget: 'fluidity' },
      { id: 'leg-end', prompt: 'Completou a subida e descida sem fadiga excessiva no polegar?', metricTarget: 'endurance' },
    ],
    passScoreThreshold: 74,
  },
  {
    id: 'tech-legato-adv',
    moduleId: 'legato',
    level: 'avancado',
    title: 'Fluxo Contínuo & Ligados Descendentes sem Palheta',
    subFocus: 'Fluidez & Uniformidade Avançada',
    skillId: 'skill-expressive-solo',
    startBpm: 80,
    targetBpm: 145,
    bpmStep: 5,
    subdivision: 'sixteenth',
    beatsPerMeasure: 4,
    tablature: [
      '   (hammer from nowhere + pull-off contínuo)',
      'e|-8p7p5---8p7p5----------------------------|',
      'B|-------8-------8p6p5---6p5----------------|',
      'G|---------------------7-----7p5p4----------|',
      'D|---------------------------------7p5p3----|',
    ].join('\n'),
    notesSequence: [
      makeNote(1, 8, 'down'),
      makeNote(1, 7, 'pull'),
      makeNote(1, 5, 'pull'),
      makeNote(2, 8, 'hammer'),
      makeNote(1, 8, 'hammer'),
      makeNote(1, 7, 'pull'),
      makeNote(1, 5, 'pull'),
      makeNote(2, 8, 'hammer'),
      makeNote(2, 6, 'pull'),
      makeNote(2, 5, 'pull'),
      makeNote(3, 7, 'hammer'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['C', 'B', 'A', 'G', 'F', 'E', 'D'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Ao entrar em uma nova corda descendo, use "hammer-on from nowhere" firme sem precisar palhetar.',
      'Use a palma da mão direita acompanhando as cordas acima para manter silêncio absoluto.',
    ],
    commonMistakes: [
      'Ruído de cordas soltas vibrando por simpatia durante as descidas.',
      'Perda de articulação na passagem para a 3ª e 4ª cordas.',
    ],
    guidedQuestions: [
      { id: 'leg-nowhere', prompt: 'A entrada na corda seguinte sem palheta soou nítida e equilibrada?', metricTarget: 'fluidity' },
      { id: 'leg-mut2', prompt: 'Conseguiu abafar todas as cordas inativas durante a frase inteira?', metricTarget: 'synchronization' },
    ],
    passScoreThreshold: 76,
  },

  // ======================== 3. BENDS E VIBRATO ========================
  {
    id: 'tech-bends-init',
    moduleId: 'bends_vibrato',
    level: 'iniciante',
    title: 'Bend de Meio Tom (+100 cents) com Referência',
    subFocus: 'Bend ½ Tom & Afinação',
    skillId: 'skill-expressive-solo',
    startBpm: 55,
    targetBpm: 90,
    bpmStep: 5,
    subdivision: 'quarter',
    beatsPerMeasure: 4,
    tablature: [
      '   Ref(8)  Bend 1/2 (7b8)   Hold     Release',
      'e|------------------------------------------|',
      'B|--8-------7b8-------------(8)------r7-----|',
      'G|------------------------------------------|',
      'D|------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 8, 'down', 'Alvo G4'),
      makeNote(2, 7, 'bend_half', '7b8 (+100c)'),
      makeNote(2, 8, 'down', 'G4'),
      makeNote(2, 7, 'down', 'F#4'),
    ],
    audioSpec: {
      mode: 'bend_target',
      expectedNotes: ['F#', 'G'],
      originNote: 'F#',
      originOctave: 4,
      targetBendCents: 100,
      bendToleranceCents: 20,
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Apoie os dedos 1 e 2 atrás do dedo 3 na 2ª corda (casas 5, 6 e 7) — nunca empurre com 1 dedo só.',
      'Gire o punho como se rodasse uma maçaneta usando o polegar ancorado na borda superior do braço.',
    ],
    commonMistakes: [
      'Passar do ponto (over-bend) ao empurrar com força excessiva para um intervalo curto de ½ tom.',
      'Deixar a corda escapar debaixo da ponta dos dedos por inclinação plana.',
    ],
    guidedQuestions: [
      { id: 'bend-3f', prompt: 'Usou dedos 1+2 apoiando o dedo 3 no giro de punho?', metricTarget: 'synchronization' },
      { id: 'bend-rel', prompt: 'O retorno (release) para a casa 7 soou controlado sem estalar a corda de cima?', metricTarget: 'fluidity' },
    ],
    passScoreThreshold: 74,
  },
  {
    id: 'tech-bends-inter',
    moduleId: 'bends_vibrato',
    level: 'intermediario',
    title: 'Bend de Tom Inteiro (+200 cents) & Sustentação',
    subFocus: 'Bend 1 Tom (+200c)',
    skillId: 'skill-expressive-solo',
    startBpm: 60,
    targetBpm: 100,
    bpmStep: 5,
    subdivision: 'quarter',
    beatsPerMeasure: 4,
    tablature: [
      '   Ref(10) Bend 1 Tom (8b10)   Sustain    r8',
      'e|------------------------------------------|',
      'B|--10------8b10---------------(10)-------r8|',
      'G|------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 10, 'down', 'Alvo A4'),
      makeNote(2, 8, 'bend_full', '8b10 (+200c)'),
      makeNote(2, 10, 'down', 'A4'),
      makeNote(2, 8, 'down', 'G4'),
    ],
    audioSpec: {
      mode: 'bend_target',
      expectedNotes: ['G', 'G#', 'A'],
      originNote: 'G',
      originOctave: 4,
      targetBendCents: 200,
      bendToleranceCents: 22,
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Toque a casa 10 para memorizar exatamente a nota A4 (440 Hz), depois suba a casa 8 até o medidor marcar +200 cents.',
      'Use o dedo 1 encostando sutilmente na 3ª corda (G) para abafar o ruído quando empurrar a 2ª corda.',
    ],
    commonMistakes: [
      'Ficar 25–40 cents abaixo da nota alvo (under-bend).',
      'Soltar a pressão antes de completar a sustentação do bend no tempo.',
    ],
    guidedQuestions: [
      { id: 'bend-mute3', prompt: 'Manteve a 3ª corda silenciosa ao empurrar a 2ª corda para cima?', metricTarget: 'fluidity' },
      { id: 'bend-hold', prompt: 'Conseguiu sustentar a altura alvo estável por 2 tempos completos?', metricTarget: 'endurance' },
    ],
    passScoreThreshold: 75,
  },
  {
    id: 'tech-bends-adv',
    moduleId: 'bends_vibrato',
    level: 'avancado',
    title: 'Vibrato Vocal Controlado & Bend com Vibrato',
    subFocus: 'Vibrato & Estabilidade',
    skillId: 'skill-expressive-solo',
    startBpm: 55,
    targetBpm: 95,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '   Nota pura   Vibrato rítmico (~)    Bend + Vib',
      'e|------------------------------------------------|',
      'B|--10~~~~~~~~--10~~~~~~~~------------8b10~~~~----|',
      'G|------------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 10, 'vibrato', 'A4 ~~~'),
      makeNote(2, 10, 'vibrato', 'A4 ~~~'),
      makeNote(2, 8, 'bend_full', '8b10~~~'),
      makeNote(2, 10, 'vibrato', 'A4 ~~~'),
    ],
    audioSpec: {
      mode: 'vibrato_sustain',
      expectedNotes: ['A', 'G'],
      originNote: 'A',
      originOctave: 4,
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Estabilize a nota no centro antes de iniciar a oscilação em colcheias ou semicolcheias.',
      'Oscile retornando sempre à nota central (pitch floor) para não desafinar para cima.',
    ],
    commonMistakes: [
      'Vibrato nervoso e estreito demais ("mosquito") sem retorno à altura original.',
      'Perder o pulso do metrônomo ao oscilar a mão esquerda.',
    ],
    guidedQuestions: [
      { id: 'vib-pulse', prompt: 'A oscilação do vibrato acompanhou a pulsação do metrônomo?', metricTarget: 'rhythm' },
      { id: 'vib-center', prompt: 'A nota manteve o centro de afinação sem subir demais durante o vibrato?', metricTarget: 'intonation' },
    ],
    passScoreThreshold: 76,
  },

  // ======================== 4. SLIDES E ARTICULAÇÃO ========================
  {
    id: 'tech-slides-init',
    moduleId: 'slides_articulation',
    level: 'iniciante',
    title: 'Slides Ascendentes & Descendentes com Freio Preciso',
    subFocus: 'Slides / e \\',
    skillId: 'skill-pentatonic-pos1',
    startBpm: 60,
    targetBpm: 110,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '     5/7    7/9    9/12   12\\9   9\\7   7\\5',
      'e|------------------------------------------|',
      'B|------------------------------------------|',
      'G|---5/7----7/9----9/12---12\\9---9\\7---7\\5--|',
      'D|------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(3, 5, 'slide_up'),
      makeNote(3, 7, 'slide_up'),
      makeNote(3, 9, 'slide_up'),
      makeNote(3, 12, 'slide_down'),
      makeNote(3, 9, 'slide_down'),
      makeNote(3, 7, 'slide_down'),
      makeNote(3, 5, 'down'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['C', 'D', 'E', 'G'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Olhe diretamente para a casa de destino ANTES de iniciar o deslocamento do dedo.',
      'Mantenha pressão vertical uniforme durante o deslizamento para que o som não morra no traste.',
    ],
    commonMistakes: [
      'Ultrapassar a casa de destino (ex.: escorregar até a 13ª em vez de parar na 12ª).',
      'Aliviar a força no meio do caminho, apagando a nota de chegada.',
    ],
    guidedQuestions: [
      { id: 'sl-aim', prompt: 'Parou exatamente atrás do traste alvo sem ultrapassar?', metricTarget: 'intonation' },
      { id: 'sl-sus', prompt: 'A nota chegou ao destino com volume cheio sem precisar repalhetar?', metricTarget: 'fluidity' },
    ],
    passScoreThreshold: 72,
  },
  {
    id: 'tech-slides-inter',
    moduleId: 'slides_articulation',
    level: 'intermediario',
    title: 'Conexão Horizontal de Posições Pentatônicas',
    subFocus: 'Transições entre Regiões',
    skillId: 'skill-caged-pentatonic',
    startBpm: 70,
    targetBpm: 120,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '    Pos 1 → Pos 2 → Pos 3 (Pentatônica Am)',
      'e|-------------------------8-10--12\\10-8----|',
      'B|----------------8-10/12-------------------|',
      'G|-------5-7/9------------------------------|',
      'D|-5-7--------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(4, 5, 'down'),
      makeNote(4, 7, 'up'),
      makeNote(3, 5, 'down'),
      makeNote(3, 7, 'slide_up'),
      makeNote(3, 9, 'slide_up'),
      makeNote(2, 8, 'down'),
      makeNote(2, 10, 'slide_up'),
      makeNote(2, 12, 'slide_up'),
      makeNote(1, 8, 'down'),
      makeNote(1, 10, 'up'),
      makeNote(1, 12, 'slide_down'),
      makeNote(1, 10, 'pull'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['G', 'A', 'C', 'D', 'E'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Permita que o polegar acompanhe o deslizamento do bloco da mão esquerda ao subir da casa 5 para a 10.',
      'Reorganize imediatamente os dedos 1–3 após o slide 7/9.',
    ],
    commonMistakes: [
      'Deixar o polegar preso na casa 5 enquanto os dedos tentam esticar até a casa 12.',
      'Perder o tempo na mudança de região.',
    ],
    guidedQuestions: [
      { id: 'sl-thumb', prompt: 'O polegar deslizou junto com a mão esquerda mantendo postura neutra?', metricTarget: 'synchronization' },
      { id: 'sl-flow', prompt: 'A mudança entre blocos pentatônicos soou contínua sem pausa?', metricTarget: 'fluidity' },
    ],
    passScoreThreshold: 74,
  },
  {
    id: 'tech-slides-adv',
    moduleId: 'slides_articulation',
    level: 'avancado',
    title: 'Articulação Combinada (Slide + Ligado + Bend)',
    subFocus: 'Articulação Combinada',
    skillId: 'skill-solo-improvisation',
    startBpm: 72,
    targetBpm: 120,
    bpmStep: 4,
    subdivision: 'sixteenth',
    beatsPerMeasure: 4,
    tablature: [
      'e|------------------------------------------|',
      'B|-------8h10p8\\7--5h7/8--10b12~~~~---------|',
      'G|-7/9--------------------------------------|',
      'D|------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(3, 7, 'slide_up'),
      makeNote(3, 9, 'slide_up'),
      makeNote(2, 8, 'hammer'),
      makeNote(2, 10, 'hammer'),
      makeNote(2, 8, 'pull'),
      makeNote(2, 7, 'slide_down'),
      makeNote(2, 5, 'hammer'),
      makeNote(2, 7, 'slide_up'),
      makeNote(2, 8, 'slide_up'),
      makeNote(2, 10, 'bend_full'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['D', 'E', 'G', 'A', 'F#', 'B'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Diferencie claramente o ataque de palheta, a suavidade do slide, a ligadura e a chegada vocal no bend.',
      'Mantenha o abafamento da mão direita ativo durante todas as trocas de corda.',
    ],
    commonMistakes: [
      'Embolar a transição do pull-off 10p8 direto para o slide 8\\7.',
      'Chegar ao bend final apressado e sem vibrato.',
    ],
    guidedQuestions: [
      { id: 'comb-artic', prompt: 'Cada articulação (slide, h/p, bend) ficou audivelmente distinta e limpa?', metricTarget: 'fluidity' },
      { id: 'comb-sync', prompt: 'Completou a frase mantendo precisão rítmica até o vibrato final?', metricTarget: 'synchronization' },
    ],
    passScoreThreshold: 76,
  },

  // ======================== 5. VELOCIDADE E RESISTÊNCIA ========================
  {
    id: 'tech-speed-init',
    moduleId: 'speed_endurance',
    level: 'iniciante',
    title: 'Sequência Escalar em Semicolcheias (Grupos de 4)',
    subFocus: 'Escalas & Progressão de BPM',
    skillId: 'skill-metronome-44',
    startBpm: 65,
    targetBpm: 115,
    bpmStep: 5,
    subdivision: 'sixteenth',
    beatsPerMeasure: 4,
    tablature: [
      '    ↓ ↑ ↓ ↑   ↓ ↑ ↓ ↑   ↓ ↑ ↓ ↑   ↓ ↑ ↓ ↑',
      'e|-5-7-8-7---5-7-8-7------------------------|',
      'B|---------------------8-6-5-6---8-6-5------|',
      'G|-------------------------------------7----|',
    ].join('\n'),
    notesSequence: [
      makeNote(1, 5, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 8, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 5, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 8, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(2, 8, 'down'),
      makeNote(2, 6, 'up'),
      makeNote(2, 5, 'down'),
      makeNote(2, 6, 'up'),
      makeNote(2, 8, 'down'),
      makeNote(2, 6, 'up'),
      makeNote(2, 5, 'down'),
      makeNote(3, 7, 'up'),
    ],
    audioSpec: {
      mode: 'rhythm_onset',
      expectedNotes: ['A', 'B', 'C', 'G', 'F', 'E', 'D'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Só avance o BPM quando conseguir 4 compassos inteiros sem nenhum esbarrão ou atraso na cabeça do tempo.',
      'Use micro-movimento na mão direita: a palheta mal sai da linha da corda.',
    ],
    commonMistakes: [
      'Aumentar o andamento antes de limpar a troca da 1ª para a 2ª corda.',
      'Acelerar a 2ª e 3ª semicolcheias por tensão.',
    ],
    guidedQuestions: [
      { id: 'spd-sub', prompt: 'As 4 semicolcheias por tempo tiveram exatamente a mesma duração?', metricTarget: 'rhythm' },
      { id: 'spd-end1', prompt: 'Conseguiu repetir 4 ciclos sem travar o punho?', metricTarget: 'endurance' },
    ],
    passScoreThreshold: 74,
  },
  {
    id: 'tech-speed-inter',
    moduleId: 'speed_endurance',
    level: 'intermediario',
    title: 'Padrão Escalar em Terças & Grupos de 4 com Speed Trainer',
    subFocus: 'Sequências & Metrônomo Adaptativo',
    skillId: 'skill-pentatonic-pos1',
    startBpm: 75,
    targetBpm: 135,
    bpmStep: 5,
    subdivision: 'sixteenth',
    beatsPerMeasure: 4,
    tablature: [
      '    1-2-3-4  2-3-4-5  3-4-5-6  4-5-6-7',
      'e|----------------------------5-7-8-10------|',
      'B|-------------------5-6-8-5----------------|',
      'G|----------4-5-7-4-------------------------|',
      'D|-5-7-9-5----------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(4, 5, 'down'),
      makeNote(4, 7, 'up'),
      makeNote(4, 9, 'down'),
      makeNote(4, 5, 'up'),
      makeNote(3, 4, 'down'),
      makeNote(3, 5, 'up'),
      makeNote(3, 7, 'down'),
      makeNote(3, 4, 'up'),
      makeNote(2, 5, 'down'),
      makeNote(2, 6, 'up'),
      makeNote(2, 8, 'down'),
      makeNote(2, 5, 'up'),
      makeNote(1, 5, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 8, 'down'),
      makeNote(1, 10, 'up'),
    ],
    audioSpec: {
      mode: 'rhythm_onset',
      expectedNotes: ['G', 'A', 'B', 'C', 'D', 'E', 'F'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Mantenha os dedos da mão esquerda colados a ~3 mm das cordas quando não estão pressionando.',
      'Acompanhe a subida gradual automática do metrônomo mantendo relaxamento entre grupos.',
    ],
    commonMistakes: [
      'Levantar o dedo 4 muito longe da escala entre os ataques.',
      'Perder a alternância de palheta ao saltar de volta para o início do próximo grupo.',
    ],
    guidedQuestions: [
      { id: 'spd-fly', prompt: 'Manteve dedos da mão esquerda próximos às cordas sem "dedos voadores"?', metricTarget: 'synchronization' },
      { id: 'spd-end2', prompt: 'Sustentou a precisão quando o Speed Trainer subiu o andamento?', metricTarget: 'endurance' },
    ],
    passScoreThreshold: 75,
  },
  {
    id: 'tech-speed-adv',
    moduleId: 'speed_endurance',
    level: 'avancado',
    title: 'Pedal Point & Saltos de Corda de Alta Resistência',
    subFocus: 'Resistência & Controle de Precisão',
    skillId: 'skill-caged-pentatonic',
    startBpm: 85,
    targetBpm: 150,
    bpmStep: 5,
    subdivision: 'sixteenth',
    beatsPerMeasure: 4,
    tablature: [
      '   Pedal na nota fixa (12) + linha melódica descendente',
      'e|-12-10-12-8--12-7-12-8--12-10-12-8--12-7-5-|',
      'B|-------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(1, 12, 'down'),
      makeNote(1, 10, 'up'),
      makeNote(1, 12, 'down'),
      makeNote(1, 8, 'up'),
      makeNote(1, 12, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 12, 'down'),
      makeNote(1, 8, 'up'),
      makeNote(1, 12, 'down'),
      makeNote(1, 10, 'up'),
      makeNote(1, 12, 'down'),
      makeNote(1, 8, 'up'),
      makeNote(1, 12, 'down'),
      makeNote(1, 7, 'up'),
      makeNote(1, 5, 'down'),
    ],
    audioSpec: {
      mode: 'rhythm_onset',
      expectedNotes: ['E', 'D', 'C', 'B', 'A'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Aproxime os dedos alternadamente mantendo o dedo 4 ancorado apenas o tempo exato da nota pedal.',
      'Respire continuamente — travar a respiração provoca tensão imediata no punho após 8 compassos.',
    ],
    commonMistakes: [
      'Desacelerar no trecho 12-7-12-8 por abertura maior dos dedos.',
      'Acentuar apenas a nota pedal e apagar as notas melódicas.',
    ],
    guidedQuestions: [
      { id: 'ped-bal', prompt: 'As notas melódicas (10, 8, 7) mantiveram definição igual à nota pedal (12)?', metricTarget: 'fluidity' },
      { id: 'ped-end', prompt: 'Completou a série prolongada com respiração solta e punho leve?', metricTarget: 'endurance' },
    ],
    passScoreThreshold: 76,
  },

  // ======================== 6. EXPRESSIVIDADE ========================
  {
    id: 'tech-expr-init',
    moduleId: 'expressiveness',
    level: 'iniciante',
    title: 'Dinâmica Piano ↔ Forte & Acentuação Consciente',
    subFocus: 'Dinâmica & Acentuação',
    skillId: 'skill-solo-improvisation',
    startBpm: 65,
    targetBpm: 100,
    bpmStep: 5,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '   (p) suave     (>) acento    (p) suave    (f) forte',
      'e|--------------------------------------------------|',
      'B|-8---8---8---8--10>--8--8--8--10--10--12>---------|',
      'G|--------------------------------------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 8, 'down', 'p'),
      makeNote(2, 8, 'up', 'p'),
      makeNote(2, 10, 'accent', 'Acento >'),
      makeNote(2, 8, 'up', 'p'),
      makeNote(2, 10, 'down', 'mf'),
      makeNote(2, 12, 'accent', 'Forte >'),
    ],
    audioSpec: {
      mode: 'rhythm_onset',
      expectedNotes: ['G', 'A', 'B'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Controle o volume variando apenas a pressão do punho/dedos na palheta — nunca mudando a velocidade rítmica.',
      'Notas suaves (piano) devem continuar com afinação e clareza idênticas às fortes.',
    ],
    commonMistakes: [
      'Atrasar ou acelerar quando tenta tocar mais baixo ou mais forte.',
      'Deixar a palheta raspar na corda durante os trechos suaves.',
    ],
    guidedQuestions: [
      { id: 'exp-dyn', prompt: 'Ficou evidente o contraste entre as notas suaves e os acentos (>)?', metricTarget: 'fluidity' },
      { id: 'exp-rhy', prompt: 'O andamento manteve estabilidade mesmo mudando a força da palhetada?', metricTarget: 'rhythm' },
    ],
    passScoreThreshold: 72,
  },
  {
    id: 'tech-expr-inter',
    moduleId: 'expressiveness',
    level: 'intermediario',
    title: 'Fraseado Melódico, Pausas & Controle de Ruído',
    subFocus: 'Fraseado & Limpeza',
    skillId: 'skill-solo-improvisation',
    startBpm: 72,
    targetBpm: 112,
    bpmStep: 4,
    subdivision: 'eighth',
    beatsPerMeasure: 4,
    tablature: [
      '   Frase 1 (pergunta)      [silêncio]   Frase 2 (resposta)',
      'e|------------------------|------------|---------------------|',
      'B|-8/10--8--7b8r7---------|------------|-8/10--12--10~~~~----|',
      'G|----------------9-------|------------|---------------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 8, 'slide_up'),
      makeNote(2, 10, 'down'),
      makeNote(2, 8, 'up'),
      makeNote(2, 7, 'bend_half'),
      makeNote(3, 9, 'vibrato'),
      makeNote(2, 8, 'slide_up'),
      makeNote(2, 10, 'down'),
      makeNote(2, 12, 'up'),
      makeNote(2, 10, 'vibrato'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['G', 'A', 'F#', 'E', 'B'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'No compasso de pausa ("silêncio"), zere 100% o som com a palma direita e o relaxamento imediato da mão esquerda.',
      'Trate o silêncio como parte musical da frase, preparando o ataque da resposta.',
    ],
    commonMistakes: [
      'Deixar cordas soltas ressoando durante a pausa entre pergunta e resposta.',
      'Preencher todos os tempos sem respiração musical.',
    ],
    guidedQuestions: [
      { id: 'exp-sil', prompt: 'As pausas entre as frases ficaram 100% silenciosas, sem sobra de ruído?', metricTarget: 'fluidity' },
      { id: 'exp-voc', prompt: 'A frase-resposta soou cantada e conectada ao tempo forte?', metricTarget: 'intonation' },
    ],
    passScoreThreshold: 74,
  },
  {
    id: 'tech-expr-adv',
    moduleId: 'expressiveness',
    level: 'avancado',
    title: 'Aplicação Musical Completa: Solo Expressivo em Am',
    subFocus: 'Aplicação Musical Integrada',
    skillId: 'skill-band-performance',
    startBpm: 76,
    targetBpm: 116,
    bpmStep: 4,
    subdivision: 'sixteenth',
    beatsPerMeasure: 4,
    tablature: [
      '   Rake  Bend 1 Tom + Vib   Slide + Legato       Nota Final',
      'e|------------------------|---------------------|------------|',
      'B|-x-x-8b10~~~~-----------|-10/12p10p8----------|------------|',
      'G|------------------------|------------9p7p5----|-7~~~~------|',
      'D|------------------------|------------------7--|------------|',
    ].join('\n'),
    notesSequence: [
      makeNote(2, 8, 'bend_full', '8b10~~~'),
      makeNote(2, 10, 'slide_up', '10/12'),
      makeNote(2, 12, 'pull'),
      makeNote(2, 10, 'pull'),
      makeNote(2, 8, 'pull'),
      makeNote(3, 9, 'down'),
      makeNote(3, 7, 'pull'),
      makeNote(3, 5, 'pull'),
      makeNote(4, 7, 'down'),
      makeNote(3, 7, 'vibrato', 'D4 ~~~'),
    ],
    audioSpec: {
      mode: 'pitch_sequence',
      expectedNotes: ['G', 'A', 'B', 'E', 'D', 'C'],
      latencyCompensationMs: 25,
    },
    biomechanicalFocus: [
      'Combine todas as técnicas anteriores: ataque expressivo, bend afinado a +200c, vibrato no pulso, slide + ligado limpo e repouso cantado na quinta (D) ou tônica (A).',
      'Controle o timbre alternando palhetada perto do captador do braço (aveludado) ou da ponte (cortante).',
    ],
    commonMistakes: [
      'Executar as técnicas mecanicamente sem intenção dinâmica entre o clímax do bend e a resolução.',
      'Ruído nas trocas de corda após o ligado descendente.',
    ],
    guidedQuestions: [
      { id: 'exp-all', prompt: 'Integramente musicais: bend, slide, ligado e vibrato soaram como uma única linha expressiva?', metricTarget: 'fluidity' },
      { id: 'exp-ctrl', prompt: 'Manteve controle absoluto de ruído e afinação do início ao fim?', metricTarget: 'synchronization' },
    ],
    passScoreThreshold: 76,
  },
];

export function getTechniqueExercisesByModule(
  moduleId: GuitarTechniqueModuleId
): GuitarTechniqueExercise[] {
  return GUITAR_TECHNIQUE_EXERCISES.filter((e) => e.moduleId === moduleId);
}

export function getTechniqueExerciseById(
  exerciseId: string
): GuitarTechniqueExercise | undefined {
  return GUITAR_TECHNIQUE_EXERCISES.find((e) => e.id === exerciseId);
}

export function getModuleProgress(
  progress: UserProgress,
  moduleId: GuitarTechniqueModuleId
): GuitarTechniqueModuleProgress {
  const saved = progress.guitarTechniquePractice?.modules?.[moduleId];
  return (
    saved || {
      moduleId,
      unlockedLevel: 'iniciante',
      completedLevels: [],
      attempts: 0,
      hits: 0,
      misses: 0,
      bestBpm: 0,
    }
  );
}

export function getUnlockedTechniqueLevel(
  progress: UserProgress,
  moduleId: GuitarTechniqueModuleId
): GuitarTechniqueLevel {
  return getModuleProgress(progress, moduleId).unlockedLevel;
}

export function canAccessTechniqueLevel(
  progress: UserProgress,
  moduleId: GuitarTechniqueModuleId,
  targetLevel: GuitarTechniqueLevel
): boolean {
  if (targetLevel === 'iniciante') return true;
  const unlocked = getUnlockedTechniqueLevel(progress, moduleId);
  const rank: Record<GuitarTechniqueLevel, number> = {
    iniciante: 1,
    intermediario: 2,
    avancado: 3,
  };
  return rank[unlocked] >= rank[targetLevel];
}

export function evaluateTechniqueExerciseMastery(
  stats?: GuitarTechniqueExerciseStats | null
): {
  mastered: boolean;
  statusLabel: 'Não iniciado' | 'Em treino' | 'Consolidando' | 'Dominado';
  attempts: number;
  accuracyPercent: number;
  remainingToMaster: number;
} {
  if (!stats || stats.attempts === 0) {
    return {
      mastered: false,
      statusLabel: 'Não iniciado',
      attempts: 0,
      accuracyPercent: 0,
      remainingToMaster: 2,
    };
  }
  const remaining = Math.max(0, 2 - stats.hits);
  if (stats.mastered) {
    return {
      mastered: true,
      statusLabel: 'Dominado',
      attempts: stats.attempts,
      accuracyPercent: stats.accuracyPercent,
      remainingToMaster: 0,
    };
  }
  if (stats.accuracyPercent >= 70 && stats.hits >= 1) {
    return {
      mastered: false,
      statusLabel: 'Consolidando',
      attempts: stats.attempts,
      accuracyPercent: stats.accuracyPercent,
      remainingToMaster: remaining,
    };
  }
  return {
    mastered: false,
    statusLabel: 'Em treino',
    attempts: stats.attempts,
    accuracyPercent: stats.accuracyPercent,
    remainingToMaster: remaining,
  };
}

export interface AdaptiveBpmRecommendation {
  recommendedBpm: number;
  action: 'increase' | 'maintain' | 'decrease';
  rationale: string;
}

/**
 * Calcula ajuste adaptativo de BPM com base no score real da tentativa.
 * Nunca acelera quando precisão está abaixo do critério; reduz se < 65% para limpar mecânica.
 */
export function computeAdaptiveBpmRecommendation(
  currentBpm: number,
  exercise: GuitarTechniqueExercise,
  lastScore: number
): AdaptiveBpmRecommendation {
  if (lastScore >= 85) {
    const nextBpm = Math.min(exercise.targetBpm, currentBpm + exercise.bpmStep);
    if (nextBpm > currentBpm) {
      return {
        recommendedBpm: nextBpm,
        action: 'increase',
        rationale: `Execução limpa (${lastScore}%). Avance para ${nextBpm} BPM (passo +${exercise.bpmStep} BPM rumo à meta de ${exercise.targetBpm} BPM).`,
      };
    }
    return {
      recommendedBpm: exercise.targetBpm,
      action: 'maintain',
      rationale: `Meta de ${exercise.targetBpm} BPM atingida com ${lastScore}%! Mantenha para consolidar resistência e fluidez.`,
    };
  }

  if (lastScore < 65) {
    const minFloor = Math.max(40, exercise.startBpm - 10);
    const slowerBpm = Math.max(minFloor, currentBpm - exercise.bpmStep);
    return {
      recommendedBpm: slowerBpm,
      action: 'decrease',
      rationale: `Precisão atual de ${lastScore}% indica tensão ou desalinhamento. Reduza para ${slowerBpm} BPM para limpar a coordenação antes de acelerar.`,
    };
  }

  return {
    recommendedBpm: currentBpm,
    action: 'maintain',
    rationale: `Score ${lastScore}% na faixa de consolidação. Repita em ${currentBpm} BPM até estabilizar acima de 85%.`,
  };
}
