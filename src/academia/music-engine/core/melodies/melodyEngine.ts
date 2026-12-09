import { CalculatedChord } from '../../types';
import { getSemitoneIndex, midiToMusicNote } from '../notes/noteTheory';

export interface GuideToneResolution {
  fromChord: string;
  toChord: string;
  connections: {
    fromNote: string;
    fromDegree: string;
    toNote: string;
    toDegree: string;
    semitoneStep: number;
    description: string;
  }[];
}

/**
 * Computes smooth voice-leading guide-tone connections (3rd -> 7th / 7th -> 3rd)
 * between two consecutive chords.
 */
export function resolveGuideTonesBetweenChords(
  fromChord: CalculatedChord,
  toChord: CalculatedChord
): GuideToneResolution {
  const fromGuideIndices = [1, 3].filter((idx) => idx < fromChord.notes.length);
  const toGuideIndices = [1, 3].filter((idx) => idx < toChord.notes.length);

  const connections = fromGuideIndices.map((fIdx) => {
    const fNote = fromChord.notes[fIdx];
    const fSemi = getSemitoneIndex(fNote);
    let bestTarget = {
      note: toChord.notes[1] || toChord.notes[0],
      degree: toChord.degrees[1] || toChord.degrees[0],
      dist: 99,
      signedStep: 0,
    };

    for (const tIdx of toGuideIndices.length > 0 ? toGuideIndices : [0, 1]) {
      const tNote = toChord.notes[tIdx];
      if (!tNote) continue;
      const tSemi = getSemitoneIndex(tNote);
      let diff = (tSemi - fSemi + 12) % 12;
      if (diff > 6) diff -= 12;
      if (Math.abs(diff) < bestTarget.dist) {
        bestTarget = {
          note: tNote,
          degree: toChord.degrees[tIdx] || 'R',
          dist: Math.abs(diff),
          signedStep: diff,
        };
      }
    }

    return {
      fromNote: fNote,
      fromDegree: fromChord.degrees[fIdx] || '3',
      toNote: bestTarget.note,
      toDegree: bestTarget.degree,
      semitoneStep: bestTarget.signedStep,
      description:
        bestTarget.signedStep === 0
          ? `${fNote} permanece como nota comum (${bestTarget.degree} de ${toChord.symbol}).`
          : `${fNote} resolve por ${bestTarget.signedStep > 0 ? `+${bestTarget.signedStep}` : bestTarget.signedStep} semitom(ns) para ${bestTarget.note} (${bestTarget.degree} de ${toChord.symbol}).`,
    };
  });

  return {
    fromChord: fromChord.symbol,
    toChord: toChord.symbol,
    connections,
  };
}

export function findNearestMidiForPitchClass(
  pitchClass: string,
  anchorMidi: number,
  minMidi: number,
  maxMidi: number
): number {
  const targetSemi = getSemitoneIndex(pitchClass);
  let bestMidi = anchorMidi;
  let bestDist = Infinity;

  for (let m = minMidi; m <= maxMidi; m++) {
    if (((m % 12) + 12) % 12 === targetSemi) {
      const d = Math.abs(m - anchorMidi);
      if (d < bestDist) {
        bestDist = d;
        bestMidi = m;
      }
    }
  }
  return bestMidi;
}

export function formatMidiToPitch(midi: number, preferFlats = false) {
  return midiToMusicNote(midi, preferFlats);
}
