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

  // Bass chords sound cleanest on higher strings (e.g., A-D-G or E-D-G in high register) or 10th voicings
  for (let anchorFret = 1; anchorFret <= 12; anchorFret++) {
    for (let bassStringIdx = 0; bassStringIdx <= tuning.stringsCount - 3; bassStringIdx++) {
      const bassOpenSemi = getSemitoneIndex(tuning.strings[bassStringIdx]);
      const fretForRoot = (((rootSemi - bassOpenSemi) % 12) + 12) % 12;
      const targetBassFret = fretForRoot === 0 && anchorFret > 5 ? 12 : fretForRoot;
      if (targetBassFret < anchorFret - 1 || targetBassFret > anchorFret + 2) continue;

      const frets = Array<number>(tuning.stringsCount).fill(-1);
      const fingers = Array<number>(tuning.stringsCount).fill(0);
      frets[bassStringIdx] = targetBassFret;
      fingers[bassStringIdx] = 1;

      const chordSemis = theoretical.notes.map((n) => getSemitoneIndex(n));
      let fCursor = 2;
      for (let s = bassStringIdx + 1; s < tuning.stringsCount; s++) {
        const sOpen = getSemitoneIndex(tuning.strings[s]);
        for (let f = Math.max(0, targetBassFret - 1); f <= targetBassFret + 3; f++) {
          const semiAt = (sOpen + f) % 12;
          if (chordSemis.includes(semiAt) && semiAt !== rootSemi) {
            frets[s] = f;
            fingers[s] = f === 0 ? 0 : Math.min(4, fCursor++);
            break;
          }
        }
      }

      const key = frets.join(',');
      if (seen.has(key)) continue;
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
      if (!validation.isValid) continue;

      seen.add(key);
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
        baseFret: Math.max(1, targetBassFret),
        voicingTag: frets.filter((f) => f >= 0).length <= 3 ? 'triade' : 'extensao',
        region: targetBassFret <= 4 ? 'aberta' : targetBassFret <= 9 ? 'media' : 'aguda',
        inversion: getSemitoneIndex(validation.bassNote) === rootSemi ? 'Fundamental' : 'Inversão',
        bassNote: validation.bassNote,
        notesTheoretical: theoretical.notes,
        notesPlayed: validation.notesPlayed,
        stringNotes: validation.stringNotes,
        isValid: true,
        validationErrors: [],
        tips: 'No contrabaixo, toque acordes na região média/aguda para evitar embolamento nos graves.',
      });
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
    const chord = parseChordSymbolToCalculated(chordSymbol, 2);
    const rootSemi = getSemitoneIndex(chord.root);
    const thirdSemi = getSemitoneIndex(chord.notes[1] || chord.root);
    const fifthSemi = getSemitoneIndex(chord.notes[2] || chord.root);
    const nextChord = parseChordSymbolToCalculated(progression[(measureIdx + 1) % progression.length], 2);
    const nextRootSemi = getSemitoneIndex(nextChord.root);
    const chromaticApproachSemi = (nextRootSemi + 11) % 12; // half-step below next root

    const targetSemis =
      style === 'slap_pop'
        ? [rootSemi, rootSemi, rootSemi, fifthSemi]
        : style === 'groove'
        ? [rootSemi, fifthSemi, thirdSemi, rootSemi]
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
