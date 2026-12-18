import {
  BassLinePattern,
  FretboardPositionNote,
  MusicChordQualityId,
  ValidatedFretboardChord,
} from '../../types';
import { calculateChord, parseChordSymbolToCalculated } from '../../core/chords/chordTheory';
import { getSemitoneIndex, midiToMusicNote, noteToMidi, normalizeNoteName } from '../../core/notes/noteTheory';
import { generateScale } from '../../core/scales/scaleEngine';
import { validateFretboardChordPhysicalAndHarmonic } from '../../validation/musicalValidator';

export type { BassLinePattern };
export type BassTuningId = 'standard-4' | 'drop-d-4' | 'standard-5' | 'half-step-down-4';

export interface BassTuningDef {
  id: BassTuningId;
  namePt: string;
  stringsCount: 4 | 5;
  strings: string[]; // lowest pitch string at index 0
}

export const BASS_TUNINGS: Record<BassTuningId, BassTuningDef> = {
  'standard-4': { id: 'standard-4', namePt: '4 Cordas Padrão (E1-A1-D2-G2)', stringsCount: 4, strings: ['E1', 'A1', 'D2', 'G2'] },
  'drop-d-4': { id: 'drop-d-4', namePt: '4 Cordas Drop D (D1-A1-D2-G2)', stringsCount: 4, strings: ['D1', 'A1', 'D2', 'G2'] },
  'standard-5': { id: 'standard-5', namePt: '5 Cordas Padrão (B0-E1-A1-D2-G2)', stringsCount: 5, strings: ['B0', 'E1', 'A1', 'D2', 'G2'] },
  'half-step-down-4': { id: 'half-step-down-4', namePt: '4 Cordas Meio Tom Abaixo (Eb1-Ab1-Db2-Gb2)', stringsCount: 4, strings: ['Eb1', 'Ab1', 'Db2', 'Gb2'] },
};

export function getBassFretboardNotes(
  tuningId: BassTuningId = 'standard-4',
  maxFret = 17
): FretboardPositionNote[] {
  const tuning = BASS_TUNINGS[tuningId] || BASS_TUNINGS['standard-4'];
  const list: FretboardPositionNote[] = [];

  for (let sIdx = 0; sIdx < tuning.strings.length; sIdx++) {
    const openMidi = noteToMidi(tuning.strings[sIdx]);
    for (let fret = 0; fret <= maxFret; fret++) {
      const midi = openMidi + fret;
      const resolved = midiToMusicNote(midi, tuningId === 'half-step-down-4');
      list.push({
        stringIndex: sIdx,
        stringNumber: tuning.stringsCount - sIdx,
        fret,
        note: resolved.name,
        notePt: resolved.namePt,
        octave: resolved.octave ?? 1,
        midi,
        frequencyHz: resolved.frequencyHz ?? 55,
      });
    }
  }
  return list;
}

export function getBassScalePositions(
  root: string,
  scaleId: string,
  tuningId: BassTuningId = 'standard-4',
  fretRange: [number, number] = [0, 12]
): FretboardPositionNote[] {
  const scale = generateScale(root, scaleId);
  const scaleSemis = new Set(scale.notes.map((n) => getSemitoneIndex(n)));
  const rootSemi = getSemitoneIndex(scale.root);

  return getBassFretboardNotes(tuningId, fretRange[1])
    .filter(
      (n) =>
        n.fret >= fretRange[0] &&
        n.fret <= fretRange[1] &&
        scaleSemis.has(getSemitoneIndex(n.note))
    )
    .map((n) => ({
      ...n,
      isRoot: getSemitoneIndex(n.note) === rootSemi,
    }));
}

interface BassMovablePattern {
  qualities: MusicChordQualityId[];
  rootStringFromTop: 0 | 1 | 2 | 3; // relative index inside the 4-string band (0 = lowest in band)
  offsets: (number | null)[];       // length 4 applied from baseStringIdx relative to root anchor
  fingers: number[];
  voicingTag: ValidatedFretboardChord['voicingTag'];
  inversion: string;
}

// Geometries valid on consecutive 4ths strings (E-A-D-G and B-E-A-D / E-A-D-G in 5-string)
const BASS_4THS_TEMPLATES: BassMovablePattern[] = [
  // Power structures (R + 5)
  { qualities: ['power'], rootStringFromTop: 0, offsets: [0, 2, 2, null], fingers: [1, 3, 4, 0], voicingTag: 'power', inversion: 'Fundamental (Power R-5-8)' },
  { qualities: ['power'], rootStringFromTop: 0, offsets: [0, 2, null, null], fingers: [1, 3, 0, 0], voicingTag: 'power', inversion: 'Fundamental (Bicorde R-5)' },
  { qualities: ['power'], rootStringFromTop: 1, offsets: [null, 0, 2, 2], fingers: [0, 1, 3, 4], voicingTag: 'power', inversion: 'Fundamental (Power agudo)' },

  // Major triads (Fundamental, 1ª Inversão, 2ª Inversão across string bands)
  { qualities: ['major'], rootStringFromTop: 0, offsets: [0, 2, null, 1], fingers: [1, 4, 0, 2], voicingTag: 'triade', inversion: 'Fundamental (R-5-10ª)' },
  { qualities: ['major'], rootStringFromTop: 0, offsets: [0, -1, -3, null], fingers: [4, 3, 1, 0], voicingTag: 'triade', inversion: 'Fundamental fechada' },
  { qualities: ['major'], rootStringFromTop: 1, offsets: [null, 0, -1, -3], fingers: [0, 4, 3, 1], voicingTag: 'triade', inversion: 'Fundamental (cordas agudas)' },
  { qualities: ['major'], rootStringFromTop: 2, offsets: [2, 0, 0, null], fingers: [4, 1, 1, 0], voicingTag: 'inversao', inversion: '1ª Inversão (baixo na 3ª)' },
  { qualities: ['major'], rootStringFromTop: 3, offsets: [null, 2, 0, 0], fingers: [0, 4, 1, 1], voicingTag: 'inversao', inversion: '1ª Inversão aguda (baixo na 3ª)' },
  { qualities: ['major'], rootStringFromTop: 1, offsets: [0, 0, -1, null], fingers: [2, 3, 1, 0], voicingTag: 'inversao', inversion: '2ª Inversão (baixo na 5ª)' },
  { qualities: ['major'], rootStringFromTop: 2, offsets: [null, 0, 0, -1], fingers: [0, 2, 3, 1], voicingTag: 'inversao', inversion: '2ª Inversão aguda (baixo na 5ª)' },

  // Minor triads (Fundamental, 1ª Inversão, 2ª Inversão)
  { qualities: ['minor'], rootStringFromTop: 0, offsets: [0, 2, null, 0], fingers: [1, 4, 0, 2], voicingTag: 'triade', inversion: 'Fundamental (R-5-b10ª)' },
  { qualities: ['minor'], rootStringFromTop: 0, offsets: [0, -2, -3, null], fingers: [4, 2, 1, 0], voicingTag: 'triade', inversion: 'Fundamental fechada' },
  { qualities: ['minor'], rootStringFromTop: 1, offsets: [null, 0, -2, -3], fingers: [0, 4, 2, 1], voicingTag: 'triade', inversion: 'Fundamental (cordas agudas)' },
  { qualities: ['minor'], rootStringFromTop: 2, offsets: [1, 0, 0, null], fingers: [3, 1, 1, 0], voicingTag: 'inversao', inversion: '1ª Inversão (baixo na b3ª)' },
  { qualities: ['minor'], rootStringFromTop: 3, offsets: [null, 1, 0, 0], fingers: [0, 3, 1, 1], voicingTag: 'inversao', inversion: '1ª Inversão aguda (baixo na b3ª)' },
  { qualities: ['minor'], rootStringFromTop: 1, offsets: [0, 0, -2, null], fingers: [3, 4, 1, 0], voicingTag: 'inversao', inversion: '2ª Inversão (baixo na 5ª)' },
  { qualities: ['minor'], rootStringFromTop: 2, offsets: [null, 0, 0, -2], fingers: [0, 3, 4, 1], voicingTag: 'inversao', inversion: '2ª Inversão aguda (baixo na 5ª)' },

  // Dim / Aug / Sus2 / Sus4 triads
  { qualities: ['dim'], rootStringFromTop: 0, offsets: [0, 1, null, 0], fingers: [1, 3, 0, 2], voicingTag: 'triade', inversion: 'Fundamental (R-b5-b10)' },
  { qualities: ['aug'], rootStringFromTop: 0, offsets: [0, -1, -2, null], fingers: [4, 2, 1, 0], voicingTag: 'triade', inversion: 'Fundamental (R-3-#5)' },
  { qualities: ['sus2'], rootStringFromTop: 0, offsets: [0, 2, null, -1], fingers: [2, 4, 0, 1], voicingTag: 'triade', inversion: 'Fundamental (R-5-9)' },
  { qualities: ['sus4'], rootStringFromTop: 0, offsets: [0, 2, null, 2], fingers: [1, 3, 0, 4], voicingTag: 'triade', inversion: 'Fundamental (R-5-11)' },

  // Tetrads (maj7, m7, 7, 7sus4, m7b5, dim7, mMaj7)
  { qualities: ['maj7'], rootStringFromTop: 0, offsets: [0, null, 1, 1], fingers: [1, 0, 2, 3], voicingTag: 'shell', inversion: 'Shell (R-7-10ª)' },
  { qualities: ['maj7'], rootStringFromTop: 0, offsets: [0, -1, 1, null], fingers: [2, 1, 4, 0], voicingTag: 'extensao', inversion: 'Fundamental (R-3-7)' },
  { qualities: ['maj7'], rootStringFromTop: 1, offsets: [null, 0, -1, 1], fingers: [0, 2, 1, 4], voicingTag: 'extensao', inversion: 'Fundamental aguda (R-3-7)' },

  { qualities: ['m7'], rootStringFromTop: 0, offsets: [0, null, 0, 0], fingers: [1, 0, 2, 3], voicingTag: 'shell', inversion: 'Shell (R-b7-b10ª)' },
  { qualities: ['m7'], rootStringFromTop: 0, offsets: [0, 2, 0, 0], fingers: [1, 4, 1, 1], voicingTag: 'extensao', inversion: 'Tétrade completa (R-5-b7-b3)' },
  { qualities: ['m7'], rootStringFromTop: 1, offsets: [null, 0, -2, 0], fingers: [0, 3, 1, 4], voicingTag: 'extensao', inversion: 'Fundamental aguda (R-b3-b7)' },

  { qualities: ['7'], rootStringFromTop: 0, offsets: [0, null, 0, 1], fingers: [1, 0, 2, 3], voicingTag: 'shell', inversion: 'Shell (R-b7-10ª)' },
  { qualities: ['7'], rootStringFromTop: 0, offsets: [0, 2, 0, 1], fingers: [1, 4, 1, 2], voicingTag: 'extensao', inversion: 'Tétrade completa (R-5-b7-3)' },
  { qualities: ['7'], rootStringFromTop: 1, offsets: [null, 0, -1, 0], fingers: [0, 2, 1, 3], voicingTag: 'extensao', inversion: 'Fundamental aguda (R-3-b7)' },

  { qualities: ['7sus4'], rootStringFromTop: 0, offsets: [0, null, 0, 2], fingers: [1, 0, 2, 4], voicingTag: 'shell', inversion: 'Shell (R-b7-11)' },
  { qualities: ['m7b5'], rootStringFromTop: 0, offsets: [0, 1, 0, 0], fingers: [1, 4, 2, 3], voicingTag: 'extensao', inversion: 'Meio-diminuto completo (R-b5-b7-b3)' },
  { qualities: ['dim7'], rootStringFromTop: 0, offsets: [0, 1, -1, 0], fingers: [2, 3, 1, 4], voicingTag: 'extensao', inversion: 'Diminuto completo (R-b5-bb7-b3)' },
  { qualities: ['mMaj7'], rootStringFromTop: 0, offsets: [0, null, 1, 0], fingers: [1, 0, 3, 2], voicingTag: 'shell', inversion: 'Shell (R-7-b10ª)' },
];

export function generateBassChordVoicings(
  rootInput: string,
  qualityId: MusicChordQualityId = 'major',
  tuningId: BassTuningId = 'standard-4'
): ValidatedFretboardChord[] {
  const tuning = BASS_TUNINGS[tuningId] || BASS_TUNINGS['standard-4'];
  const root = normalizeNoteName(rootInput);
  const rootSemi = getSemitoneIndex(root);
  const theoretical = calculateChord(root, qualityId);
  const results: ValidatedFretboardChord[] = [];
  const seen = new Set<string>();

  const pushIfValid = (
    frets: number[],
    fingers: number[],
    voicingTag: ValidatedFretboardChord['voicingTag'],
    inversionLabel: string
  ) => {
    const key = frets.join(',');
    if (seen.has(key)) return;

    const validation = validateFretboardChordPhysicalAndHarmonic({
      instrument: 'baixo',
      root,
      qualityId,
      frets,
      fingers,
      tuningNotesWithOctave: tuning.strings,
      maxFretSpan: 4,
      allowOmittedFifth: true,
    });
    if (!validation.isValid) return;

    seen.add(key);
    const activeFrets = frets.filter((f) => f > 0);
    const minFret = activeFrets.length > 0 ? Math.min(...activeFrets) : 0;
    const region: ValidatedFretboardChord['region'] =
      minFret <= 4 ? 'aberta' : minFret <= 9 ? 'media' : 'aguda';

    results.push({
      id: `bass-${tuningId}-${root}-${qualityId}-${key}`,
      instrument: 'baixo',
      symbol: theoretical.symbol,
      namePt: theoretical.namePt,
      root,
      qualityId,
      tuningId,
      frets,
      fingers,
      baseFret: Math.max(1, minFret),
      voicingTag,
      region,
      inversion: inversionLabel,
      bassNote: validation.bassNote,
      notesTheoretical: theoretical.notes,
      notesPlayed: validation.notesPlayed,
      stringNotes: validation.stringNotes,
      isValid: true,
      validationErrors: [],
      tips: 'No contrabaixo, priorize bicordes/shell voicings na região média/aguda ou arpejos em tempo real para clareza grave.',
    });
  };

  // 1. Apply 4ths-based movable bass templates (shifting onto E..G for standard-4 or B..D / E..G for standard-5)
  const bandOffsets = tuning.stringsCount === 5 ? [0, 1] : [0];
  for (const band of bandOffsets) {
    for (const tpl of BASS_4THS_TEMPLATES) {
      if (tuningId === 'drop-d-4' && band === 0 && tpl.offsets[0] !== null) continue;
      if (!tpl.qualities.includes(qualityId)) continue;
      const targetStrIdx = band + tpl.rootStringFromTop;
      if (targetStrIdx >= tuning.stringsCount) continue;

      const openSemi = getSemitoneIndex(tuning.strings[targetStrIdx]);
      const baseAnchor = (((rootSemi - openSemi) % 12) + 12) % 12;

      for (const anchor of [baseAnchor, baseAnchor + 12]) {
        if (anchor > 14) continue;
        const frets = Array<number>(tuning.stringsCount).fill(-1);
        const fingers = Array<number>(tuning.stringsCount).fill(0);
        let outOfRange = false;

        tpl.offsets.forEach((off, localIdx) => {
          const sIdx = band + localIdx;
          if (sIdx >= tuning.stringsCount || off === null) return;
          const fret = anchor + off;
          if (fret < 0 || fret > 17) {
            outOfRange = true;
            return;
          }
          frets[sIdx] = fret;
          fingers[sIdx] = fret === 0 ? 0 : tpl.fingers[localIdx] || 1;
        });

        if (outOfRange) continue;
        pushIfValid(frets, fingers, tpl.voicingTag, tpl.inversion);
      }
    }
  }

  // 2. Algorithmic fallback across all tunings (including drop-d-4 & extended qualities)
  if (results.length < 2) {
    const chordSemis = theoretical.notes.map((n) => getSemitoneIndex(n));
    for (let anchorFret = 0; anchorFret <= 12 && results.length < 4; anchorFret++) {
      for (let bassStringIdx = 0; bassStringIdx <= tuning.stringsCount - 3; bassStringIdx++) {
        const bassOpenSemi = getSemitoneIndex(tuning.strings[bassStringIdx]);
        const fretForRoot = (((rootSemi - bassOpenSemi) % 12) + 12) % 12;
        const targetBassFret = fretForRoot === 0 && anchorFret > 5 ? 12 : fretForRoot;
        if (Math.abs(targetBassFret - anchorFret) > 2) continue;

        const frets = Array<number>(tuning.stringsCount).fill(-1);
        const fingers = Array<number>(tuning.stringsCount).fill(0);
        frets[bassStringIdx] = targetBassFret;
        fingers[bassStringIdx] = targetBassFret === 0 ? 0 : 1;

        let fCursor = 2;
        for (let s = bassStringIdx + 1; s < tuning.stringsCount; s++) {
          const sOpen = getSemitoneIndex(tuning.strings[s]);
          for (let f = Math.max(0, targetBassFret - 3); f <= targetBassFret + 3; f++) {
            const semiAt = (sOpen + f) % 12;
            if (chordSemis.includes(semiAt) && semiAt !== rootSemi) {
              frets[s] = f;
              fingers[s] = f === 0 ? 0 : Math.min(4, fCursor++);
              break;
            }
          }
        }
        pushIfValid(
          frets,
          fingers,
          frets.filter((f) => f >= 0).length <= 3 ? 'triade' : 'extensao',
          'Fundamental'
        );
      }
    }
  }

  return results;
}

export function buildBassLineForProgression(
  progression: string[],
  style: BassLinePattern['technique'] = 'walking_bass',
  tuningId: BassTuningId = 'standard-4',
  bpm = 108
): BassLinePattern {
  const tuning = BASS_TUNINGS[tuningId] || BASS_TUNINGS['standard-4'];
  const allNotes = getBassFretboardNotes(tuningId, 12);
  const generatedSteps: BassLinePattern['notes'] = [];
  let prevMidi = noteToMidi(tuning.strings[0]) + 3;

  progression.forEach((chordSymbol, measureIdx) => {
    const parsedChord = parseChordSymbolToCalculated(chordSymbol, 2);
    const chord = parsedChord.isSupported !== false && parsedChord.root ? parsedChord : calculateChord('C', 'major', { baseOctave: 2 });
    const rootSemi = getSemitoneIndex(chord.root);
    const thirdSemi = getSemitoneIndex(chord.notes[1] || chord.root);
    const fifthSemi = getSemitoneIndex(chord.notes[2] || chord.root);
    const seventhSemi = getSemitoneIndex(chord.notes[3] || chord.root);
    const parsedNext = parseChordSymbolToCalculated(progression[(measureIdx + 1) % progression.length], 2);
    const nextChord = parsedNext.isSupported !== false && parsedNext.root ? parsedNext : chord;
    const nextRootSemi = getSemitoneIndex(nextChord.root);
    const chromaticApproachSemi = (nextRootSemi + 11) % 12; // half-step below next root

    const targetSemis =
      style === 'slap_pop'
        ? [rootSemi, rootSemi, rootSemi, fifthSemi]
        : style === 'groove'
        ? [rootSemi, fifthSemi, thirdSemi, rootSemi]
        : style === 'solo'
        ? [rootSemi, thirdSemi, fifthSemi, seventhSemi]
        : [rootSemi, thirdSemi, fifthSemi, chromaticApproachSemi];

    targetSemis.forEach((semi, beatIdx) => {
      const isOctavePop = style === 'slap_pop' && beatIdx === 2;
      const desiredMidiMin = isOctavePop ? prevMidi + 7 : noteToMidi(tuning.strings[0]);
      const candidates = allNotes.filter(
        (n) => getSemitoneIndex(n.note) === semi && n.fret <= 9 && n.midi >= desiredMidiMin
      );
      const chosen =
        candidates.sort((a, b) => Math.abs(a.midi - prevMidi) - Math.abs(b.midi - prevMidi))[0] ||
        allNotes.find((n) => getSemitoneIndex(n.note) === semi) ||
        allNotes[0];

      prevMidi = chosen.midi;
      const articulation: BassLinePattern['notes'][0]['articulation'] =
        style === 'slap_pop'
          ? isOctavePop
            ? 'pop'
            : beatIdx === 1
            ? 'ghost'
            : 'slap'
          : style === 'ghost_notes' && beatIdx === 1
          ? 'ghost'
          : style === 'slides' && beatIdx === 3
          ? 'slide'
          : 'normal';

      generatedSteps.push({
        step: measureIdx * 4 + beatIdx,
        stringNumber: chosen.stringNumber,
        fret: chosen.fret,
        note: chosen.note,
        octave: chosen.octave,
        frequencyHz: chosen.frequencyHz,
        articulation,
      });
    });
  });

  // Format 4 or 5 string bass TAB
  const stringNames = [...tuning.strings].reverse().map((s) => s.replace(/\d+/, '').padEnd(2, ' '));
  const tabLines = stringNames.map((label, revIdx) => {
    const strNum = revIdx + 1;
    const cells = generatedSteps.map((st) => {
      if (st.stringNumber !== strNum) return '---';
      const marker =
        st.articulation === 'slap'
          ? 'T'
          : st.articulation === 'pop'
          ? 'P'
          : st.articulation === 'ghost'
          ? 'x'
          : st.articulation === 'slide'
          ? '/'
          : '';
      return st.articulation === 'ghost'
        ? '-x-'
        : `${st.fret}${marker}`.padEnd(3, '-');
    });
    return `${label}|${cells.join('')}|`;
  });

  return {
    id: `bassline-${style}-${tuningId}-${progression.join('-')}`,
    title: `Linha de Baixo (${style.replace('_', ' ')}) em ${progression.join(' – ')}`,
    technique: style,
    tuningId,
    stringsCount: tuning.stringsCount,
    timeSignature: '4/4',
    bpm,
    chordProgression: progression,
    notes: generatedSteps,
    tablatureText: tabLines.join('\n'),
    description:
      style === 'walking_bass'
        ? 'Construção com tônica, terça, quinta e aproximação cromática para o próximo acorde.'
        : style === 'slap_pop'
        ? 'Alternância de polegar (T) na fundamental, ghost note percussiva (x) e puxada de oitava (P).'
        : 'Condução rítmico-harmônica respeitando tessitura e digitação econômica no braço do baixo.',
  };
}
