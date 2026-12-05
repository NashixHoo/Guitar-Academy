import { RhythmPattern } from '../../types/rhythmTypes';

export const DRUMS_RHYTHMS_LIBRARY: RhythmPattern[] = [
  {
    id: 'paradiddle-rudiment',
    name: 'Paradiddle Simples',
    genre: 'Rudimento',
    timeSignature: '4/4',
    tempoRecommended: '80 - 120 BPM',
    description: 'Rudimento essencial combinando toques alternados e duplos: Direita-Esquerda-Direita-Direita.',
    rudimentSticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    events: [
      { beat: 1, limb: 'RH', element: 'snare', accent: true },
      { beat: 2, limb: 'LH', element: 'snare' },
      { beat: 3, limb: 'RH', element: 'snare' },
      { beat: 4, limb: 'RH', element: 'snare' },
    ]
  },
  {
    id: 'rock-groove-basic',
    name: 'Groove Básico de Rock',
    genre: 'Rock',
    timeSignature: '4/4',
    tempoRecommended: '100 - 130 BPM',
    description: 'Batida padrão de rock com chimbal em colcheias, bumbo nos tempos 1 e 3, e caixa nos tempos 2 e 4.',
    events: [
      { beat: 1, limb: 'RF', element: 'kick', accent: true },
      { beat: 1, limb: 'RH', element: 'hihat_closed' },
      { beat: 2, limb: 'LH', element: 'snare', accent: true },
      { beat: 2, limb: 'RH', element: 'hihat_closed' },
      { beat: 3, limb: 'RF', element: 'kick', accent: true },
      { beat: 3, limb: 'RH', element: 'hihat_closed' },
      { beat: 4, limb: 'LH', element: 'snare', accent: true },
      { beat: 4, limb: 'RH', element: 'hihat_closed' },
    ]
  },
  {
    id: 'bossa-nova-groove',
    name: 'Groove de Bossa Nova',
    genre: 'Bossa Nova',
    timeSignature: '2/4',
    tempoRecommended: '120 - 140 BPM',
    description: 'Ritmo brasileiro caracterizado pela síncope do bumbo e toque constante no aro/chimbal.',
    events: [
      { beat: 1, limb: 'RF', element: 'kick', accent: true },
      { beat: 1, limb: 'RH', element: 'hihat_closed' },
      { beat: 1.5, limb: 'RF', element: 'kick' },
      { beat: 2, limb: 'RH', element: 'hihat_closed' },
    ]
  }
];
