import { DrumExerciseUnit, DrumStepHit } from '../../types';
import { computePolyrhythmGrid } from '../../core/rhythm/rhythmTheory';
import { validateDrumExerciseUnit } from '../../validation/musicalValidator';

export const DRUM_ENGINE_CATALOG: DrumExerciseUnit[] = [
  // 1. Rudimentos oficiais com Sticking
  {
    id: 'drum-rud-single-stroke',
    title: 'Single Stroke Roll (Toques Alternados)',
    category: 'rudimento',
    level: 'iniciante',
    timeSignature: '4/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 16,
    recommendedBpmRange: [70, 140],
    stickingPattern: ['R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L'],
    description: 'Alternância estrita entre mão direita (R) e esquerda (L) com acento no tempo 1 de cada grupo.',
    hits: Array.from({ length: 16 }, (_, i): DrumStepHit => ({
      stepIndex: i,
      limb: i % 2 === 0 ? 'RH' : 'LH',
      piece: 'snare',
      sticking: i % 2 === 0 ? 'R' : 'L',
      accent: i % 4 === 0,
      dynamic: i % 4 === 0 ? 'f' : 'mf',
    })),
  },
  {
    id: 'drum-rud-double-stroke',
    title: 'Double Stroke Roll (Toques Duplos RR LL)',
    category: 'rudimento',
    level: 'iniciante',
    timeSignature: '4/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 16,
    recommendedBpmRange: [65, 130],
    stickingPattern: ['R', 'R', 'L', 'L', 'R', 'R', 'L', 'L', 'R', 'R', 'L', 'L', 'R', 'R', 'L', 'L'],
    description: 'Controle de rebote duplo: segundo toque de cada mão com igual volume e clareza do primeiro.',
    hits: Array.from({ length: 16 }, (_, i): DrumStepHit => {
      const isRight = Math.floor(i / 2) % 2 === 0;
      return {
        stepIndex: i,
        limb: isRight ? 'RH' : 'LH',
        piece: 'snare',
        sticking: isRight ? 'R' : 'L',
        accent: i % 4 === 0,
        dynamic: i % 4 === 0 ? 'f' : 'mf',
      };
    }),
  },
  {
    id: 'drum-rud-paradiddle',
    title: 'Paradiddle Simples (RLRR LRLL)',
    category: 'rudimento',
    level: 'iniciante',
    timeSignature: '4/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 16,
    recommendedBpmRange: [70, 125],
    stickingPattern: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    description: 'Combinação de toques simples e duplos invertendo a mão guia a cada tempo.',
    hits: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'].map(
      (s, i): DrumStepHit => ({
        stepIndex: i,
        limb: s === 'R' ? 'RH' : 'LH',
        piece: 'snare',
        sticking: s as 'R' | 'L',
        accent: i % 4 === 0,
        ghost: i % 4 !== 0,
        dynamic: i % 4 === 0 ? 'f' : 'p',
      })
    ),
  },
  {
    id: 'drum-rud-flam-accent',
    title: 'Flam Accent & Drags (Ornamentos e Controle Dinâmico)',
    category: 'rudimento',
    level: 'intermediario',
    timeSignature: '4/4',
    subdivision: 'tercina',
    stepsPerBar: 12,
    recommendedBpmRange: [65, 110],
    stickingPattern: ['lR', 'L', 'R', 'rL', 'R', 'L', 'lR', 'L', 'R', 'rL', 'R', 'L'],
    description: 'Apojatura (flam) na cabeça da tercina e rulo drag para articulação expressiva na caixa.',
    hits: Array.from({ length: 12 }, (_, i): DrumStepHit => {
      const group = Math.floor(i / 3);
      const pos = i % 3;
      const isRightLead = group % 2 === 0;
      const limb = pos === 0 ? (isRightLead ? 'RH' : 'LH') : pos === 1 ? (isRightLead ? 'LH' : 'RH') : isRightLead ? 'RH' : 'LH';
      return {
        stepIndex: i,
        limb,
        piece: 'snare',
        sticking: limb === 'RH' ? 'R' : 'L',
        flam: pos === 0,
        drag: pos === 2 && group % 2 === 1,
        accent: pos === 0,
        dynamic: pos === 0 ? 'f' : 'mp',
      };
    }),
  },
  // 2. Coordenação e Independência dos Membros
  {
    id: 'drum-coord-4-way',
    title: 'Independência dos 4 Membros (Ostinato Chimbal + Caixa/Bumbo)',
    category: 'coordenacao',
    level: 'intermediario',
    timeSignature: '4/4',
    subdivision: 'colcheia',
    stepsPerBar: 8,
    recommendedBpmRange: [75, 120],
    description: 'Mão direita no condução (ride/chimbal), pé esquerdo marcando contratempo 2 e 4, bumbo sincopado e caixa.',
    hits: [
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((s): DrumStepHit => ({ stepIndex: s, limb: 'RH', piece: 'ride', accent: s % 2 === 0, dynamic: 'mf' })),
      { stepIndex: 2, limb: 'LF', piece: 'hihat_closed', dynamic: 'mp' },
      { stepIndex: 6, limb: 'LF', piece: 'hihat_closed', dynamic: 'mp' },
      { stepIndex: 0, limb: 'RF', piece: 'kick', accent: true, dynamic: 'f' },
      { stepIndex: 3, limb: 'RF', piece: 'kick', dynamic: 'mf' },
      { stepIndex: 5, limb: 'RF', piece: 'kick', dynamic: 'mf' },
      { stepIndex: 2, limb: 'LH', piece: 'snare', accent: true, dynamic: 'f' },
      { stepIndex: 6, limb: 'LH', piece: 'snare', accent: true, dynamic: 'f' },
    ],
  },
  // 3. Grooves & Síncopes por Estilo
  {
    id: 'drum-groove-funk-ghost',
    title: 'Groove Funk com Ghost Notes & Síncope de Bumbo',
    category: 'groove',
    styleId: 'groove_funk',
    level: 'intermediario',
    timeSignature: '4/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 16,
    recommendedBpmRange: [88, 112],
    description: 'Colcheias firmes no chimbal com notas fantasmas (pp) na caixa e contratempo no bumbo.',
    hits: [
      ...[0, 2, 4, 6, 8, 10, 12, 14].map((s): DrumStepHit => ({ stepIndex: s, limb: 'RH', piece: s === 14 ? 'hihat_open' : 'hihat_closed', accent: s % 4 === 0, dynamic: 'mf' })),
      { stepIndex: 0, limb: 'RF', piece: 'kick', accent: true, dynamic: 'f' },
      { stepIndex: 6, limb: 'RF', piece: 'kick', dynamic: 'mf' },
      { stepIndex: 10, limb: 'RF', piece: 'kick', dynamic: 'f' },
      { stepIndex: 4, limb: 'LH', piece: 'snare', accent: true, dynamic: 'ff' },
      { stepIndex: 7, limb: 'LH', piece: 'snare', ghost: true, dynamic: 'pp' },
      { stepIndex: 9, limb: 'LH', piece: 'snare', ghost: true, dynamic: 'pp' },
      { stepIndex: 12, limb: 'LH', piece: 'snare', accent: true, dynamic: 'ff' },
      { stepIndex: 15, limb: 'LH', piece: 'snare', ghost: true, dynamic: 'pp' },
    ],
  },
  {
    id: 'drum-groove-samba-surdo',
    title: 'Groove Brasileiro — Samba (Telecoteco & Surdo 1–2)',
    category: 'groove',
    styleId: 'samba',
    level: 'intermediario',
    timeSignature: '2/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 8,
    recommendedBpmRange: [85, 118],
    description: 'Padrão de samba no kit com chimbal no pé em 2, surdo/bumbo acentuado no tempo 2 e partido alto na caixa.',
    hits: [
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((s): DrumStepHit => ({ stepIndex: s, limb: 'RH', piece: 'hihat_closed', accent: s % 2 === 0, dynamic: 'mp' })),
      { stepIndex: 0, limb: 'RF', piece: 'kick', dynamic: 'mp' },
      { stepIndex: 3, limb: 'RF', piece: 'kick', dynamic: 'mf' },
      { stepIndex: 4, limb: 'RF', piece: 'kick', accent: true, dynamic: 'ff' },
      { stepIndex: 7, limb: 'RF', piece: 'kick', dynamic: 'mp' },
      { stepIndex: 0, limb: 'LH', piece: 'snare', accent: true, dynamic: 'f' },
      { stepIndex: 3, limb: 'LH', piece: 'snare', dynamic: 'mf' },
      { stepIndex: 6, limb: 'LH', piece: 'snare', accent: true, dynamic: 'f' },
    ],
  },
  // 4. Viradas / Fills
  {
    id: 'drum-fill-linear-toms',
    title: 'Virada Linear pelos Toms (RLRF RLRL + Crash)',
    category: 'virada',
    level: 'intermediario',
    timeSignature: '4/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 16,
    recommendedBpmRange: [80, 125],
    description: 'Fraseado linear sem sobreposição simultânea descendo da caixa pelos tons e resolvendo no prato de ataque.',
    hits: [
      { stepIndex: 0, limb: 'LH', piece: 'snare', accent: true, dynamic: 'f' },
      { stepIndex: 1, limb: 'RH', piece: 'snare', dynamic: 'mf' },
      { stepIndex: 2, limb: 'LH', piece: 'snare', dynamic: 'mf' },
      { stepIndex: 3, limb: 'RF', piece: 'kick', dynamic: 'f' },
      { stepIndex: 4, limb: 'RH', piece: 'tom_high', accent: true, dynamic: 'f' },
      { stepIndex: 5, limb: 'LH', piece: 'tom_high', dynamic: 'mf' },
      { stepIndex: 6, limb: 'RH', piece: 'tom_mid', dynamic: 'mf' },
      { stepIndex: 7, limb: 'LH', piece: 'tom_mid', dynamic: 'mf' },
      { stepIndex: 8, limb: 'RH', piece: 'floor_tom', accent: true, dynamic: 'ff' },
      { stepIndex: 9, limb: 'LH', piece: 'floor_tom', dynamic: 'f' },
      { stepIndex: 10, limb: 'RF', piece: 'kick', dynamic: 'f' },
      { stepIndex: 11, limb: 'RF', piece: 'kick', dynamic: 'f' },
      { stepIndex: 12, limb: 'RH', piece: 'crash', accent: true, dynamic: 'ff' },
      { stepIndex: 12, limb: 'RF', piece: 'kick', accent: true, dynamic: 'ff' },
    ],
  },
  // 5. Polirritmia 3:2
  {
    id: 'drum-poly-3-over-2',
    title: 'Polirritmia 3 contra 2 (Ride 3 × Chimbal/Bumbo 2)',
    category: 'polirritmia',
    styleId: 'fusion',
    level: 'avancado',
    timeSignature: '6/8',
    subdivision: 'tercina',
    stepsPerBar: 6,
    recommendedBpmRange: [70, 115],
    polyrhythmRatio: '3:2',
    description: computePolyrhythmGrid(3, 2).explanation,
    hits: [
      ...computePolyrhythmGrid(3, 2).primaryHits.map((s): DrumStepHit => ({ stepIndex: s, limb: 'RH', piece: 'ride', accent: s === 0, dynamic: 'f' })),
      ...computePolyrhythmGrid(3, 2).secondaryHits.map((s): DrumStepHit => ({ stepIndex: s, limb: 'RF', piece: 'kick', accent: s === 0, dynamic: 'f' })),
      { stepIndex: 3, limb: 'LH', piece: 'snare', accent: true, dynamic: 'mf' },
    ],
  },
  // 6. Solo de Bateria Estruturado
  {
    id: 'drum-solo-trading-4',
    title: 'Solo Estruturado (Motivo Paradiddle + Virada em 4/4)',
    category: 'solo',
    styleId: 'jazz',
    level: 'avancado',
    timeSignature: '4/4',
    subdivision: 'semicolcheia',
    stepsPerBar: 16,
    recommendedBpmRange: [90, 145],
    stickingPattern: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'K', 'R', 'L', 'R', 'C'],
    description: 'Frase de solo combinando paradiddle orquestrado entre caixa e tons com resolução em prato e bumbo.',
    hits: [
      { stepIndex: 0, limb: 'RH', piece: 'tom_high', accent: true, sticking: 'R', dynamic: 'f' },
      { stepIndex: 1, limb: 'LH', piece: 'snare', ghost: true, sticking: 'L', dynamic: 'p' },
      { stepIndex: 2, limb: 'RH', piece: 'snare', sticking: 'R', dynamic: 'p' },
      { stepIndex: 3, limb: 'RH', piece: 'snare', sticking: 'R', dynamic: 'mp' },
      { stepIndex: 4, limb: 'LH', piece: 'tom_mid', accent: true, sticking: 'L', dynamic: 'f' },
      { stepIndex: 5, limb: 'RH', piece: 'snare', ghost: true, sticking: 'R', dynamic: 'p' },
      { stepIndex: 6, limb: 'LH', piece: 'snare', sticking: 'L', dynamic: 'p' },
      { stepIndex: 7, limb: 'LH', piece: 'snare', sticking: 'L', dynamic: 'mp' },
      { stepIndex: 8, limb: 'RH', piece: 'floor_tom', accent: true, sticking: 'R', dynamic: 'ff' },
      { stepIndex: 9, limb: 'LH', piece: 'tom_mid', sticking: 'L', dynamic: 'f' },
      { stepIndex: 10, limb: 'RH', piece: 'tom_high', sticking: 'R', dynamic: 'f' },
      { stepIndex: 11, limb: 'RF', piece: 'kick', dynamic: 'ff' },
      { stepIndex: 12, limb: 'RH', piece: 'crash', accent: true, sticking: 'R', dynamic: 'ff' },
      { stepIndex: 12, limb: 'RF', piece: 'kick', accent: true, dynamic: 'ff' },
    ],
  },
];

export function getValidatedDrumCatalog(): DrumExerciseUnit[] {
  return DRUM_ENGINE_CATALOG.filter((item) => validateDrumExerciseUnit(item).valid);
}

export function getDrumExercisesByCategory(category?: DrumExerciseUnit['category']): DrumExerciseUnit[] {
  const all = getValidatedDrumCatalog();
  if (!category) return all;
  return all.filter((item) => item.category === category);
}
