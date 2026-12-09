import { ArpeggioDirection, ArpeggioPattern, MusicChordQualityId } from '../../types';
import { calculateChord } from '../chords/chordTheory';
import { midiToMusicNote, noteToMidi } from '../notes/noteTheory';

export function buildChordArpeggio(
  root: string,
  qualityId: MusicChordQualityId = 'major',
  options?: {
    direction?: ArpeggioDirection;
    baseOctave?: number;
    octavesSpan?: 1 | 2;
  }
): ArpeggioPattern {
  const direction = options?.direction ?? 'ascending';
  const baseOctave = options?.baseOctave ?? 3;
  const octavesSpan = options?.octavesSpan ?? 1;
  const chord = calculateChord(root, qualityId, { baseOctave });

  const startMidi = noteToMidi(`${chord.root}${baseOctave}`);
  const ascendingSeq: ArpeggioPattern['sequence'] = [];

  for (let oct = 0; oct < octavesSpan; oct++) {
    chord.intervals.forEach((semi, idx) => {
      const midi = startMidi + oct * 12 + semi;
      const resolved = midiToMusicNote(midi, chord.root.includes('b') || chord.root === 'F');
      ascendingSeq.push({
        note: chord.notes[idx] || resolved.name,
        octave: resolved.octave ?? baseOctave,
        midi,
        frequencyHz: resolved.frequencyHz ?? 440,
        degree: chord.degrees[idx] || 'R',
      });
    });
  }
  // Top octave root
  const topMidi = startMidi + octavesSpan * 12;
  const topNote = midiToMusicNote(topMidi, chord.root.includes('b') || chord.root === 'F');
  ascendingSeq.push({
    note: chord.root,
    octave: topNote.octave ?? baseOctave + octavesSpan,
    midi: topMidi,
    frequencyHz: topNote.frequencyHz ?? 440,
    degree: '8',
  });

  let sequence = ascendingSeq;
  if (direction === 'descending') {
    sequence = [...ascendingSeq].reverse();
  } else if (direction === 'asc_desc') {
    sequence = [...ascendingSeq, ...ascendingSeq.slice(0, -1).reverse()];
  } else if (direction === 'pivot' && ascendingSeq.length >= 4) {
    // Pattern 1-3-5-7 -> 3-5-7-8
    sequence = [
      ascendingSeq[0],
      ascendingSeq[1],
      ascendingSeq[2],
      ascendingSeq[3],
      ascendingSeq[1],
      ascendingSeq[2],
      ascendingSeq[3],
      ascendingSeq[ascendingSeq.length - 1],
    ];
  }

  return {
    id: `arp-${chord.symbol}-${direction}-oct${octavesSpan}`,
    chordSymbol: chord.symbol,
    root: chord.root,
    qualityId,
    direction,
    sequence,
  };
}
