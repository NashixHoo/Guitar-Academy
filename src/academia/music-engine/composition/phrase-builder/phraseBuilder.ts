import {
  MusicInstrumentId,
  PhraseStep,
  SkillLevelId,
} from '../../types';
import { findNearestMidiForPitchClass } from '../../core/melodies/melodyEngine';
import { getSemitoneIndex, midiToMusicNote, noteToMidi } from '../../core/notes/noteTheory';
import { generateScale } from '../../core/scales/scaleEngine';

export interface PhraseBuildInput {
  instrument: Exclude<MusicInstrumentId, 'bateria'>;
  chordRoot: string;
  scaleId: string;
  targetNotes: string[];
  level: SkillLevelId;
  region?: 'aberta' | 'media' | 'aguda';
  technique?: PhraseStep['technique'];
  tuningStringsWithOctave?: string[];
  beatOffset?: number;
  role: 'antecedent' | 'development' | 'resolution';
}

const INSTRUMENT_MIDI_BOUNDS: Record<
  Exclude<MusicInstrumentId, 'bateria'>,
  Record<'aberta' | 'media' | 'aguda', [number, number]>
> = {
  violao: { aberta: [45, 67], media: [52, 74], aguda: [60, 81] },
  guitarra: { aberta: [45, 69], media: [55, 76], aguda: [64, 86] },
  baixo: { aberta: [28, 48], media: [36, 55], aguda: [43, 62] },
  teclado: { aberta: [55, 74], media: [60, 79], aguda: [67, 88] },
};

function mapMidiToBestStringFret(
  midi: number,
  tuningStrings: string[],
  region: 'aberta' | 'media' | 'aguda'
): { stringNumber: number; fret: number } | null {
  const minPrefFret = region === 'aberta' ? 0 : region === 'media' ? 5 : 9;
  const maxPrefFret = region === 'aberta' ? 5 : region === 'media' ? 10 : 17;

  let best: { stringNumber: number; fret: number; score: number } | null = null;
  for (let sIdx = 0; sIdx < tuningStrings.length; sIdx++) {
    const openMidi = noteToMidi(tuningStrings[sIdx]);
    const fret = midi - openMidi;
    if (fret < 0 || fret > 19) continue;
    const distFromRegion =
      fret < minPrefFret ? minPrefFret - fret : fret > maxPrefFret ? fret - maxPrefFret : 0;
    const score = distFromRegion * 10 + Math.abs(fret - (minPrefFret + 2));
    if (!best || score < best.score) {
      best = {
        stringNumber: tuningStrings.length - sIdx,
        fret,
        score,
      };
    }
  }
  return best ? { stringNumber: best.stringNumber, fret: best.fret } : null;
}

export function buildCoherentMusicalPhrase(input: PhraseBuildInput): PhraseStep[] {
  const region = input.region || 'media';
  const [minMidi, maxMidi] = INSTRUMENT_MIDI_BOUNDS[input.instrument][region];
  const scale = generateScale(input.chordRoot, input.scaleId);
  const preferFlats = scale.root.includes('b') || scale.root === 'F';

  const anchorTarget = input.targetNotes[0] || scale.root;
  const resolveTarget = input.targetNotes[1] || input.targetNotes[0] || scale.root;
  const startMidi = findNearestMidiForPitchClass(
    anchorTarget,
    Math.round((minMidi + maxMidi) / 2),
    minMidi,
    maxMidi
  );

  const scaleMidis: number[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    const semi = ((m % 12) + 12) % 12;
    if (scale.notes.some((n) => getSemitoneIndex(n) === semi)) {
      scaleMidis.push(m);
    }
  }
  const safePool = scaleMidis.length > 0 ? scaleMidis : [startMidi];
  const startIdx = Math.max(
    0,
    safePool.findIndex((m) => m >= startMidi)
  );

  // Melodic contour depends on narrative role (Beginning -> Development -> Resolution)
  const contourOffsets =
    input.role === 'antecedent'
      ? input.level === 'iniciante'
        ? [0, 1, 2, 1]
        : [0, 2, 3, 2, 1]
      : input.role === 'development'
      ? input.level === 'iniciante'
        ? [1, 2, 3, 2]
        : [2, 4, 3, 5, 4, 2]
      : input.level === 'iniciante'
      ? [2, 1, 0]
      : [3, 2, 1, 0];

  const tuning =
    input.tuningStringsWithOctave ||
    (input.instrument === 'baixo'
      ? ['E1', 'A1', 'D2', 'G2']
      : ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);

  const beatStart = input.beatOffset ?? 0;
  const stepDur = 4 / contourOffsets.length;

  return contourOffsets.map((offset, idx) => {
    const isLastStep = idx === contourOffsets.length - 1;
    let midi = safePool[Math.max(0, Math.min(safePool.length - 1, startIdx + offset))];
    if (input.role === 'resolution' && isLastStep) {
      midi = findNearestMidiForPitchClass(resolveTarget, midi, minMidi, maxMidi);
    }

    const resolved = midiToMusicNote(midi, preferFlats);
    const isTarget = input.targetNotes.some((t) => getSemitoneIndex(t) === resolved.semitone);
    const mappedFret =
      input.instrument === 'teclado' ? null : mapMidiToBestStringFret(midi, tuning, region);

    const degreeIdx = scale.notes.findIndex((n) => getSemitoneIndex(n) === resolved.semitone);
    const degreeFromChord = degreeIdx >= 0 ? scale.degrees[degreeIdx] : 'passing';

    let stepTech: PhraseStep['technique'] = 'normal';
    if (isLastStep && input.role === 'resolution' && (input.instrument === 'guitarra' || input.instrument === 'violao')) {
      stepTech = 'vibrato';
    } else if (idx === 1 && input.technique && input.technique !== 'normal') {
      stepTech = input.technique;
    }

    return {
      beatIndex: Number((beatStart + idx * stepDur).toFixed(2)),
      durationBeats: Number(stepDur.toFixed(2)),
      note: resolved.name,
      octave: resolved.octave ?? 4,
      midi,
      frequencyHz: resolved.frequencyHz ?? 440,
      degreeFromChord,
      isChordTarget: isTarget,
      ...(mappedFret ? { stringNumber: mappedFret.stringNumber, fret: mappedFret.fret } : {}),
      technique: stepTech,
      ...(input.instrument === 'teclado' ? { hand: 'RH' as const } : {}),
    };
  });
}

export function formatPhraseAsTablature(
  steps: PhraseStep[],
  tuningStrings: string[]
): string {
  const stringLabels = [...tuningStrings].reverse().map((s) => s.replace(/-?\d+$/, '').padEnd(2, ' '));
  const lines = stringLabels.map((label, revIdx) => {
    const strNum = revIdx + 1;
    const cols = steps.map((st) => {
      if (st.stringNumber !== strNum || st.fret === undefined) return '----';
      const techSuffix =
        st.technique === 'bend'
          ? 'b'
          : st.technique === 'vibrato'
          ? '~'
          : st.technique === 'slide'
          ? '/'
          : st.technique === 'hammer'
          ? 'h'
          : st.technique === 'pull'
          ? 'p'
          : st.technique === 'slap'
          ? 'T'
          : st.technique === 'pop'
          ? 'P'
          : '';
      return `${st.fret}${techSuffix}`.padEnd(4, '-');
    });
    return `${label}|${cols.join('')}|`;
  });
  return lines.join('\n');
}
