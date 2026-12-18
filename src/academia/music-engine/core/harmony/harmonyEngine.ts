import {
  HarmonicFieldDegree,
  HarmonicFieldResult,
  MusicChordQualityId,
  TonalFunction,
} from '../../types';
import { calculateChord } from '../chords/chordTheory';
import { getSemitoneIndex, normalizeNoteName, semitoneToNoteName, shouldPreferFlats } from '../notes/noteTheory';

type HarmonicMode = 'maior' | 'menor_natural' | 'menor_harmonica' | 'menor_melodica';

interface DegreeSpec {
  semitone: number;
  romanTriad: string;
  romanTetrad: string;
  triadQuality: MusicChordQualityId;
  tetradQuality: MusicChordQualityId;
  tonalFunction: TonalFunction;
  modeSuggestion: string;
  scaleId: string;
}

const MODE_TEMPLATES: Record<HarmonicMode, DegreeSpec[]> = {
  maior: [
    { semitone: 0, romanTriad: 'I', romanTetrad: 'Imaj7', triadQuality: 'major', tetradQuality: 'maj7', tonalFunction: 'tonica', modeSuggestion: 'Jônio (Maior)', scaleId: 'major' },
    { semitone: 2, romanTriad: 'ii', romanTetrad: 'ii7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'subdominante', modeSuggestion: 'Dórico', scaleId: 'dorian' },
    { semitone: 4, romanTriad: 'iii', romanTetrad: 'iii7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'tonica', modeSuggestion: 'Frígio', scaleId: 'phrygian' },
    { semitone: 5, romanTriad: 'IV', romanTetrad: 'IVmaj7', triadQuality: 'major', tetradQuality: 'maj7', tonalFunction: 'subdominante', modeSuggestion: 'Lídio', scaleId: 'lydian' },
    { semitone: 7, romanTriad: 'V', romanTetrad: 'V7', triadQuality: 'major', tetradQuality: '7', tonalFunction: 'dominante', modeSuggestion: 'Mixolídio', scaleId: 'mixolydian' },
    { semitone: 9, romanTriad: 'vi', romanTetrad: 'vi7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'tonica', modeSuggestion: 'Eólio (Menor Natural)', scaleId: 'natural_minor' },
    { semitone: 11, romanTriad: 'viiº', romanTetrad: 'viiø7', triadQuality: 'dim', tetradQuality: 'm7b5', tonalFunction: 'dominante', modeSuggestion: 'Lócrio', scaleId: 'locrian' },
  ],
  menor_natural: [
    { semitone: 0, romanTriad: 'i', romanTetrad: 'i7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'tonica', modeSuggestion: 'Eólio (Menor Natural)', scaleId: 'natural_minor' },
    { semitone: 2, romanTriad: 'iiº', romanTetrad: 'iiø7', triadQuality: 'dim', tetradQuality: 'm7b5', tonalFunction: 'subdominante', modeSuggestion: 'Lócrio', scaleId: 'locrian' },
    { semitone: 3, romanTriad: 'bIII', romanTetrad: 'bIIImaj7', triadQuality: 'major', tetradQuality: 'maj7', tonalFunction: 'tonica', modeSuggestion: 'Jônio (Relativa Maior)', scaleId: 'major' },
    { semitone: 5, romanTriad: 'iv', romanTetrad: 'iv7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'subdominante', modeSuggestion: 'Dórico', scaleId: 'dorian' },
    { semitone: 7, romanTriad: 'v', romanTetrad: 'v7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'dominante', modeSuggestion: 'Frígio', scaleId: 'phrygian' },
    { semitone: 8, romanTriad: 'bVI', romanTetrad: 'bVImaj7', triadQuality: 'major', tetradQuality: 'maj7', tonalFunction: 'subdominante', modeSuggestion: 'Lídio', scaleId: 'lydian' },
    { semitone: 10, romanTriad: 'bVII', romanTetrad: 'bVII7', triadQuality: 'major', tetradQuality: '7', tonalFunction: 'dominante', modeSuggestion: 'Mixolídio', scaleId: 'mixolydian' },
  ],
  menor_harmonica: [
    { semitone: 0, romanTriad: 'i', romanTetrad: 'i(maj7)', triadQuality: 'minor', tetradQuality: 'mMaj7', tonalFunction: 'tonica', modeSuggestion: 'Menor Harmônica', scaleId: 'harmonic_minor' },
    { semitone: 2, romanTriad: 'iiº', romanTetrad: 'iiø7', triadQuality: 'dim', tetradQuality: 'm7b5', tonalFunction: 'subdominante', modeSuggestion: 'Lócrio #6', scaleId: 'locrian' },
    { semitone: 3, romanTriad: 'bIII+', romanTetrad: 'bIII+maj7', triadQuality: 'aug', tetradQuality: 'maj7#5', tonalFunction: 'tonica', modeSuggestion: 'Jônio #5', scaleId: 'major' },
    { semitone: 5, romanTriad: 'iv', romanTetrad: 'iv7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'subdominante', modeSuggestion: 'Dórico #4', scaleId: 'dorian' },
    { semitone: 7, romanTriad: 'V', romanTetrad: 'V7(b9)', triadQuality: 'major', tetradQuality: '7b9', tonalFunction: 'dominante', modeSuggestion: 'Frígio Dominante', scaleId: 'phrygian_dominant' },
    { semitone: 8, romanTriad: 'bVI', romanTetrad: 'bVImaj7', triadQuality: 'major', tetradQuality: 'maj7', tonalFunction: 'subdominante', modeSuggestion: 'Lídio #2', scaleId: 'lydian' },
    { semitone: 11, romanTriad: 'viiº', romanTetrad: 'viiº7', triadQuality: 'dim', tetradQuality: 'dim7', tonalFunction: 'dominante', modeSuggestion: 'Diminuta (Tom-Semitom)', scaleId: 'diminished_wh' },
  ],
  menor_melodica: [
    { semitone: 0, romanTriad: 'i', romanTetrad: 'i(maj7)', triadQuality: 'minor', tetradQuality: 'mMaj7', tonalFunction: 'tonica', modeSuggestion: 'Menor Melódica', scaleId: 'melodic_minor' },
    { semitone: 2, romanTriad: 'ii', romanTetrad: 'ii7', triadQuality: 'minor', tetradQuality: 'm7', tonalFunction: 'subdominante', modeSuggestion: 'Dórico b2', scaleId: 'dorian' },
    { semitone: 3, romanTriad: 'bIII+', romanTetrad: 'bIII+maj7', triadQuality: 'aug', tetradQuality: 'maj7#5', tonalFunction: 'tonica', modeSuggestion: 'Lídio Aumentado', scaleId: 'lydian' },
    { semitone: 5, romanTriad: 'IV', romanTetrad: 'IV7(#11)', triadQuality: 'major', tetradQuality: '7#11', tonalFunction: 'subdominante', modeSuggestion: 'Lídio Dominante', scaleId: 'lydian_dominant' },
    { semitone: 7, romanTriad: 'V', romanTetrad: 'V7', triadQuality: 'major', tetradQuality: '7', tonalFunction: 'dominante', modeSuggestion: 'Mixolídio b6', scaleId: 'mixolydian' },
    { semitone: 9, romanTriad: 'viº', romanTetrad: 'viø7', triadQuality: 'dim', tetradQuality: 'm7b5', tonalFunction: 'subdominante', modeSuggestion: 'Lócrio #2', scaleId: 'locrian' },
    { semitone: 11, romanTriad: 'viiº', romanTetrad: 'viiø7', triadQuality: 'dim', tetradQuality: 'm7b5', tonalFunction: 'dominante', modeSuggestion: 'Alterado (Super Lócrio) / Meio-Diminuto', scaleId: 'altered' },
  ],
};

const MINOR_FLAT_KEYS = new Set(['D', 'G', 'C', 'F', 'Bb', 'Eb', 'Ab']);

export function generateHarmonicField(
  keyInput: string,
  mode: HarmonicMode = 'maior',
  voicingDepth: 'triades' | 'tetrades' = 'tetrades'
): HarmonicFieldResult {
  const key = normalizeNoteName(keyInput);
  const rootSemi = getSemitoneIndex(key);
  const preferFlats =
    mode === 'maior'
      ? shouldPreferFlats(key, 'auto')
      : MINOR_FLAT_KEYS.has(key) || key.includes('b');

  const degrees: HarmonicFieldDegree[] = MODE_TEMPLATES[mode].map((spec, idx) => {
    const degreeRoot = semitoneToNoteName(rootSemi + spec.semitone, preferFlats);
    const qualityId = voicingDepth === 'triades' ? spec.triadQuality : spec.tetradQuality;
    const calc = calculateChord(degreeRoot, qualityId, { accidentalPref: preferFlats ? 'flat' : 'sharp' });
    return {
      degreeIndex: idx + 1,
      roman: voicingDepth === 'triades' ? spec.romanTriad : spec.romanTetrad,
      root: degreeRoot,
      chordSymbol: calc.symbol,
      qualityId,
      notes: calc.notes,
      tonalFunction: spec.tonalFunction,
      modeSuggestion: spec.modeSuggestion,
      scaleId: spec.scaleId,
    };
  });

  // Dominantes secundárias (V7/ii, V7/iii, V7/IV, V7/V, V7/vi)
  const secondaryDominants = degrees
    .filter((_, idx) => idx >= 1 && idx <= 5 && degrees[idx].qualityId !== 'dim' && degrees[idx].qualityId !== 'm7b5')
    .map((target) => {
      const domRoot = semitoneToNoteName(getSemitoneIndex(target.root) + 7, preferFlats);
      return {
        targetRoman: `V7/${target.roman.replace(/7|maj7/g, '')}`,
        dominantSymbol: `${domRoot}7`,
        resolvesTo: target.chordSymbol,
      };
    });

  // Empréstimo modal (intercâmbio do modo paralelo menor <-> maior)
  const modalBorrowing =
    mode === 'maior'
      ? [
          {
            sourceMode: 'Menor Natural (Eólio)',
            roman: 'iv7',
            symbol: `${semitoneToNoteName(rootSemi + 5, true)}m7`,
            colorNote: semitoneToNoteName(rootSemi + 8, true),
          },
          {
            sourceMode: 'Menor Natural (Eólio)',
            roman: 'bVImaj7',
            symbol: `${semitoneToNoteName(rootSemi + 8, true)}maj7`,
            colorNote: semitoneToNoteName(rootSemi + 8, true),
          },
          {
            sourceMode: 'Mixolídio / Menor',
            roman: 'bVII7',
            symbol: `${semitoneToNoteName(rootSemi + 10, true)}7`,
            colorNote: semitoneToNoteName(rootSemi + 10, true),
          },
        ]
      : [
          {
            sourceMode: 'Dórico',
            roman: 'IV7',
            symbol: `${semitoneToNoteName(rootSemi + 5, preferFlats)}7`,
            colorNote: semitoneToNoteName(rootSemi + 9, preferFlats),
          },
          {
            sourceMode: 'Maior (Picardia)',
            roman: 'Imaj7',
            symbol: `${key}maj7`,
            colorNote: semitoneToNoteName(rootSemi + 4, preferFlats),
          },
        ];

  const d1 = degrees[0].chordSymbol;
  const d2 = degrees[1].chordSymbol;
  const d4 = degrees[3].chordSymbol;
  const d5 = degrees[4].chordSymbol;
  const d6 = degrees[5].chordSymbol;

  const cadences = [
    {
      namePt: 'Cadência Autêntica (V → I)',
      romanProgression: [degrees[4].roman, degrees[0].roman],
      chords: [d5, d1],
      feeling: 'Resolução conclusiva forte por movimento de quinta descendente e trítono.',
    },
    {
      namePt: 'Cadência Plagal (IV → I)',
      romanProgression: [degrees[3].roman, degrees[0].roman],
      chords: [d4, d1],
      feeling: 'Resolução suave e solene característica de gospel, worship e rock melódico.',
    },
    {
      namePt: 'Cadência Deceptiva (V → vi)',
      romanProgression: [degrees[4].roman, degrees[5].roman],
      chords: [d5, d6],
      feeling: 'Surpresa harmônica que prolonga o discurso sem fechar na tônica.',
    },
    {
      namePt: 'Cadência Composta ii – V – I',
      romanProgression: [degrees[1].roman, degrees[4].roman, degrees[0].roman],
      chords: [d2, d5, d1],
      feeling: 'Base funcional do jazz, MPB, bossa nova e pop sofisticado.',
    },
  ];

  // Substituições harmônicas (relativa + subV7)
  const subV7Root = semitoneToNoteName(getSemitoneIndex(degrees[4].root) + 6, true);
  const substitutions = [
    {
      originalSymbol: d1,
      substituteSymbol: d6,
      type: 'relativa' as const,
      explanation: `Compartilha 2 ou 3 notas estruturais com ${d1}, mantendo função tônica.`,
    },
    {
      originalSymbol: d5,
      substituteSymbol: `${subV7Root}7`,
      type: 'subV7' as const,
      explanation: `Substituto tritonal de ${d5}: preserva as mesmas notas-guia (3ª e 7ª invertidas) resolvendo por semitom em ${d1}.`,
    },
    {
      originalSymbol: d4,
      substituteSymbol: d2,
      type: 'diatonica' as const,
      explanation: `${d2} substitui ${d4} na função subdominante preparando melhor o ${d5}.`,
    },
  ];

  return {
    key,
    mode,
    voicingDepth,
    degrees,
    secondaryDominants,
    modalBorrowing,
    cadences,
    substitutions,
  };
}
