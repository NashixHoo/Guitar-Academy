import { CalculatedChord, ScaleDefinitionV1 } from '../../types';
import { calculateChord, parseChordSymbolToCalculated } from '../chords/chordTheory';
import { generateHarmonicField } from '../harmony/harmonyEngine';
import { getSemitoneIndex, normalizeNoteName, semitoneToNoteName, shouldPreferFlats } from '../notes/noteTheory';
import { getScaleDefinition, suggestScalesForChordQuality } from '../scales/scaleEngine';

export interface ProgressionStepAnalysis {
  measureNumber: number;
  chord: CalculatedChord;
  romanNumeral: string;
  tonalFunction: string;
  compatibleScales: ScaleDefinitionV1[];
  targetNotes: string[];
}

export interface ProgressionAnalysisResult {
  key: string;
  mode: 'maior' | 'menor_natural';
  progression: string[];
  measures: ProgressionStepAnalysis[];
}

export const COMMON_PROGRESSIONS_BY_STYLE: {
  id: string;
  title: string;
  romanFormula: string[];
  mode: 'maior' | 'menor_natural';
  degreesIndices: number[]; // 0-based indices into harmonic field
  description: string;
}[] = [
  {
    id: 'pop-axis',
    title: 'Progressão Pop / Worship (I – V – vi – IV)',
    romanFormula: ['I', 'V', 'vi', 'IV'],
    mode: 'maior',
    degreesIndices: [0, 4, 5, 3],
    description: 'Estrutura universal de Pop, Rock, Sertanejo e Worship.',
  },
  {
    id: 'jazz-ii-v-i',
    title: 'Cadência Jazz / Bossa (ii7 – V7 – Imaj7 – vi7)',
    romanFormula: ['ii7', 'V7', 'Imaj7', 'vi7'],
    mode: 'maior',
    degreesIndices: [1, 4, 0, 5],
    description: 'Movimento funcional em ciclo de quintas para Jazz, MPB e Bossa Nova.',
  },
  {
    id: 'blues-12-short',
    title: 'Turnaround Blues / Rock (I7 – IV7 – I7 – V7)',
    romanFormula: ['I7', 'IV7', 'I7', 'V7'],
    mode: 'maior',
    degreesIndices: [0, 3, 0, 4],
    description: 'Tensão dominante característica de Blues e Rock Clássico.',
  },
  {
    id: 'andalusian-minor',
    title: 'Cadência Menor (i7 – bVII7 – bVImaj7 – V7)',
    romanFormula: ['i7', 'bVII7', 'bVImaj7', 'V7'],
    mode: 'menor_natural',
    degreesIndices: [0, 6, 5, 4],
    description: 'Movimento descendente menor dramático para Rock, Metal e Soul.',
  },
];

export function buildProgressionInKey(
  keyInput: string,
  degreesIndices: number[],
  mode: 'maior' | 'menor_natural' = 'maior',
  voicingDepth: 'triades' | 'tetrades' = 'tetrades'
): string[] {
  const field = generateHarmonicField(keyInput, mode, voicingDepth);
  return degreesIndices.map((idx) => field.degrees[idx % field.degrees.length].chordSymbol);
}

export function transposeProgressionSymbols(
  chords: string[],
  semitones: number,
  targetPreferFlats?: boolean
): string[] {
  return chords.map((symbol) => {
    const parsed = parseChordSymbolToCalculated(symbol);
    if (parsed.isSupported === false || !parsed.root) {
      return symbol;
    }
    const newRootSemi = getSemitoneIndex(parsed.root) + semitones;
    const useFlat = targetPreferFlats ?? shouldPreferFlats(semitoneToNoteName(newRootSemi, true), 'auto');
    const newRoot = semitoneToNoteName(newRootSemi, useFlat);
    const newBass =
      parsed.isSlashChord && parsed.bassNote
        ? semitoneToNoteName(getSemitoneIndex(parsed.bassNote) + semitones, useFlat)
        : undefined;
    const rebuilt = calculateChord(newRoot, parsed.qualityId, {
      bassNote: newBass,
      accidentalPref: useFlat ? 'flat' : 'sharp',
    });
    return rebuilt.symbol;
  });
}

export function analyzeProgression(
  progressionChords: string[],
  keyInput?: string,
  mode: 'maior' | 'menor_natural' = 'maior'
): ProgressionAnalysisResult {
  const firstParsed = parseChordSymbolToCalculated(progressionChords[0] || 'C');
  const fallbackKey = firstParsed.isSupported !== false && firstParsed.root ? firstParsed.root : 'C';
  const key = normalizeNoteName(keyInput || fallbackKey);
  const field = generateHarmonicField(key, mode, 'tetrades');
  const keySemi = getSemitoneIndex(key);

  const measures: ProgressionStepAnalysis[] = progressionChords.map((symbol, index) => {
    const chord = parseChordSymbolToCalculated(symbol);
    if (chord.isSupported === false || !chord.root) {
      return {
        measureNumber: index + 1,
        chord,
        romanNumeral: '?',
        tonalFunction: 'secundaria',
        compatibleScales: [],
        targetNotes: [],
      };
    }

    const matchedDegree = field.degrees.find(
      (deg) => getSemitoneIndex(deg.root) === getSemitoneIndex(chord.root)
    );

    const relSemi = (((getSemitoneIndex(chord.root) - keySemi) % 12) + 12) % 12;
    const fallbackRomans: Record<number, string> = {
      0: 'I', 1: 'bII', 2: 'II', 3: 'bIII', 4: 'III', 5: 'IV',
      6: '#IV', 7: 'V', 8: 'bVI', 9: 'VI', 10: 'bVII', 11: 'VII',
    };

    const romanNumeral = matchedDegree
      ? matchedDegree.roman
      : `${fallbackRomans[relSemi] || '?'}${chord.qualityId === 'minor' ? 'm' : chord.qualityId === '7' ? '7' : ''}`;

    const compatibleScales = matchedDegree
      ? [getScaleDefinition(matchedDegree.scaleId)!, ...suggestScalesForChordQuality(chord.qualityId)].filter(
          (item, i, arr) => Boolean(item) && arr.findIndex((x) => x?.id === item.id) === i
        )
      : suggestScalesForChordQuality(chord.qualityId);

    // Target notes prioritize 3rd, 7th, and root for clear voice-leading
    const targetNotes = [
      chord.notes[1], // 3rd / sus
      chord.notes[3], // 7th if present
      chord.notes[0], // root
      chord.notes[2], // 5th
    ].filter((n): n is string => Boolean(n));

    return {
      measureNumber: index + 1,
      chord,
      romanNumeral,
      tonalFunction: matchedDegree?.tonalFunction || 'secundaria',
      compatibleScales,
      targetNotes: Array.from(new Set(targetNotes)),
    };
  });

  return {
    key,
    mode,
    progression: progressionChords,
    measures,
  };
}
