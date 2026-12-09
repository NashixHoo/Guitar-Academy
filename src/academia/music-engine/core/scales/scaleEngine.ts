import { AccidentalPreference, GeneratedScale, ScaleDefinitionV1 } from '../../types';
import {
  getSemitoneIndex,
  normalizeNoteName,
  semitoneToNoteName,
  shouldPreferFlats,
  toBrazilianNoteName,
} from '../notes/noteTheory';

export const MUSIC_SCALES_CATALOG: ScaleDefinitionV1[] = [
  {
    id: 'major',
    namePt: 'Escala Maior (Jônio)',
    category: 'maior_menor',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degrees: ['1', '2', '3', '4', '5', '6', '7'],
    parentModeDegree: 1,
    characteristicIntervals: ['3', '7'],
    compatibleChords: ['maj7', 'major', 'maj9', '6', '6/9'],
    description: 'Escala diatônica maior fundamental da harmonia tonal ocidental.',
  },
  {
    id: 'natural_minor',
    namePt: 'Menor Natural (Eólio)',
    category: 'maior_menor',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degrees: ['1', '2', 'b3', '4', '5', 'b6', 'b7'],
    parentModeDegree: 6,
    characteristicIntervals: ['b3', 'b6', 'b7'],
    compatibleChords: ['minor', 'm7', 'm9', 'm11'],
    description: 'Escala relativa menor natural; base do pop, rock e baladas menores.',
  },
  {
    id: 'harmonic_minor',
    namePt: 'Menor Harmônica',
    category: 'maior_menor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degrees: ['1', '2', 'b3', '4', '5', 'b6', '7'],
    characteristicIntervals: ['b6', '7'],
    compatibleChords: ['mMaj7', 'minor', '7b9', 'dim7'],
    description: 'Menor com sétima maior, criando dominante forte (V7) e sonoridade neoclássica.',
  },
  {
    id: 'melodic_minor',
    namePt: 'Menor Melódica',
    category: 'maior_menor',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    degrees: ['1', '2', 'b3', '4', '5', '6', '7'],
    characteristicIntervals: ['b3', '6', '7'],
    compatibleChords: ['mMaj7', 'm6', 'minor'],
    description: 'Escala menor jazz/contemporânea com 6ª e 7ª maiores; gera modos Lídio Dominante e Alterado.',
  },
  {
    id: 'pentatonic_major',
    namePt: 'Pentatônica Maior',
    category: 'pentatonica_blues',
    intervals: [0, 2, 4, 7, 9],
    degrees: ['1', '2', '3', '5', '6'],
    characteristicIntervals: ['3', '6'],
    compatibleChords: ['major', '6', 'add9', 'maj7', 'sus2'],
    description: 'Cinco notas abertas e melódicas sem semitons; ideal para country, pop e gospel.',
  },
  {
    id: 'pentatonic_minor',
    namePt: 'Pentatônica Menor',
    category: 'pentatonica_blues',
    intervals: [0, 3, 5, 7, 10],
    degrees: ['1', 'b3', '4', '5', 'b7'],
    characteristicIntervals: ['b3', 'b7'],
    compatibleChords: ['minor', 'm7', '7', 'power'],
    description: 'Cinco notas essenciais para rock, blues, pop e solos expressivos.',
  },
  {
    id: 'blues',
    namePt: 'Escala Blues (Hexafônica)',
    category: 'pentatonica_blues',
    intervals: [0, 3, 5, 6, 7, 10],
    degrees: ['1', 'b3', '4', 'b5', '5', 'b7'],
    characteristicIntervals: ['b5'],
    compatibleChords: ['7', 'm7', '7#9', 'minor'],
    description: 'Pentatônica menor acrescida da blue note (b5) para tensão idiomática de blues.',
  },
  {
    id: 'dorian',
    namePt: 'Modo Dórico',
    category: 'modos_gregos',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degrees: ['1', '2', 'b3', '4', '5', '6', 'b7'],
    parentModeDegree: 2,
    characteristicIntervals: ['6'],
    compatibleChords: ['m7', 'm9', 'm6', 'm11'],
    description: 'Modo menor com 6ª maior; assinatura de funk, fusion, soul e Santana.',
  },
  {
    id: 'phrygian',
    namePt: 'Modo Frígio',
    category: 'modos_gregos',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    degrees: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
    parentModeDegree: 3,
    characteristicIntervals: ['b2'],
    compatibleChords: ['m7', 'sus4', 'minor'],
    description: 'Modo menor tenso com segunda menor (b2); característico do metal e flamenco.',
  },
  {
    id: 'lydian',
    namePt: 'Modo Lídio',
    category: 'modos_gregos',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    degrees: ['1', '2', '3', '#4', '5', '6', '7'],
    parentModeDegree: 4,
    characteristicIntervals: ['#4'],
    compatibleChords: ['maj7', 'maj9', 'add9'],
    description: 'Modo maior luminoso com 4ª aumentada (#4 / #11).',
  },
  {
    id: 'mixolydian',
    namePt: 'Modo Mixolídio',
    category: 'modos_gregos',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degrees: ['1', '2', '3', '4', '5', '6', 'b7'],
    parentModeDegree: 5,
    characteristicIntervals: ['b7'],
    compatibleChords: ['7', '9', '13', 'sus4'],
    description: 'Modo maior com 7ª menor; base de acordes dominantes, baião, rock clássico e blues.',
  },
  {
    id: 'locrian',
    namePt: 'Modo Lócrio',
    category: 'modos_gregos',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    degrees: ['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'],
    parentModeDegree: 7,
    characteristicIntervals: ['b2', 'b5'],
    compatibleChords: ['m7b5', 'dim'],
    description: 'Modo meio-diminuto com b2 e b5 sobre o VII grau maior ou iiº menor.',
  },
  {
    id: 'lydian_dominant',
    namePt: 'Lídio Dominante (Mixolídio #11)',
    category: 'simetrica_exotica',
    intervals: [0, 2, 4, 6, 7, 9, 10],
    degrees: ['1', '2', '3', '#4', '5', '6', 'b7'],
    characteristicIntervals: ['#4', 'b7'],
    compatibleChords: ['7#11', '7', '9', '13'],
    description: '4º modo da menor melódica; sonoridade moderna de jazz, fusion e música nordestina modal.',
  },
  {
    id: 'phrygian_dominant',
    namePt: 'Frígio Dominante (5º da Menor Harmônica)',
    category: 'simetrica_exotica',
    intervals: [0, 1, 4, 5, 7, 8, 10],
    degrees: ['1', 'b2', '3', '4', '5', 'b6', 'b7'],
    characteristicIntervals: ['b2', '3'],
    compatibleChords: ['7b9', '7b13', '7'],
    description: 'Modo dominante com b2 e b6 para resoluções em acordes menores.',
  },
  {
    id: 'altered',
    namePt: 'Escala Alterada (Super Lócrio)',
    category: 'simetrica_exotica',
    intervals: [0, 1, 3, 4, 6, 8, 10],
    degrees: ['1', 'b9', '#9', '3', 'b5', '#5', 'b7'],
    characteristicIntervals: ['b9', '#9', 'b5', '#5'],
    compatibleChords: ['7alt', '7#9', '7b9', '7b13'],
    description: '7º modo da menor melódica; reúne todas as tensões alteradas sobre dominantes V7.',
  },
  {
    id: 'diminished_wh',
    namePt: 'Diminuta (Tom–Semitom)',
    category: 'simetrica_exotica',
    intervals: [0, 2, 3, 5, 6, 8, 9, 11],
    degrees: ['1', '2', 'b3', '4', 'b5', 'b6', '6', '7'],
    characteristicIntervals: ['b3', 'b5', '6'],
    compatibleChords: ['dim7', 'dim'],
    description: 'Escala simétrica octatônica alternando tom e semitom sobre acordes dim7.',
  },
  {
    id: 'diminished_hw',
    namePt: 'Dom-Dim (Semitom–Tom)',
    category: 'simetrica_exotica',
    intervals: [0, 1, 3, 4, 6, 7, 9, 10],
    degrees: ['1', 'b9', '#9', '3', '#11', '5', '13', 'b7'],
    characteristicIntervals: ['b9', '#9', '#11', '13'],
    compatibleChords: ['7b9', '7#9', '13'],
    description: 'Escala octatônica simétrica para dominantes V7 com 13ª e nonas alteradas.',
  },
  {
    id: 'whole_tone',
    namePt: 'Tons Inteiros (Hexafônica)',
    category: 'simetrica_exotica',
    intervals: [0, 2, 4, 6, 8, 10],
    degrees: ['1', '2', '3', '#4', '#5', 'b7'],
    characteristicIntervals: ['#4', '#5'],
    compatibleChords: ['aug', '7#11', '7alt'],
    description: 'Escala simétrica composta exclusivamente por tons inteiros, sem resolução tonal fixa.',
  },
];

export function getScaleDefinition(scaleId: string): ScaleDefinitionV1 | undefined {
  return MUSIC_SCALES_CATALOG.find((s) => s.id === scaleId);
}

export function generateScale(
  root: string,
  scaleId: string,
  accidentalPref: AccidentalPreference = 'auto'
): GeneratedScale {
  const def = getScaleDefinition(scaleId) || MUSIC_SCALES_CATALOG[0];
  const normRoot = normalizeNoteName(root);
  const rootSemi = getSemitoneIndex(normRoot);
  const preferFlats =
    shouldPreferFlats(normRoot, accidentalPref) ||
    (accidentalPref === 'auto' && def.degrees.some((d) => d.startsWith('b')) && !normRoot.includes('#'));

  const notes = def.intervals.map((semi) => semitoneToNoteName(rootSemi + semi, preferFlats));
  const notesPt = notes.map((n) => toBrazilianNoteName(n));

  return {
    id: def.id,
    namePt: def.namePt,
    root: normRoot,
    rootPt: toBrazilianNoteName(normRoot),
    notes,
    notesPt,
    intervals: [...def.intervals],
    degrees: [...def.degrees],
    description: def.description,
  };
}

export function suggestScalesForChordQuality(qualityId: string): ScaleDefinitionV1[] {
  const matches = MUSIC_SCALES_CATALOG.filter((s) => s.compatibleChords.includes(qualityId));
  return matches.length > 0 ? matches : [MUSIC_SCALES_CATALOG[0]];
}
