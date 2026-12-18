import {
  FretboardPositionNote,
  MusicChordQualityId,
  SkillLevelId,
} from '../../types';
import {
  GUITAR_CHORD_FORMULAS,
  TWELVE_GUITAR_ROOTS,
  midiToGuitarNote,
  noteWithOctaveToMidi,
} from '../../../biblioteca/instruments/guitarra/guitarChordEngine';
import {
  getGuitarCatalog,
  getPositionsForGuitarChord,
  searchGuitarChords,
} from '../../../biblioteca/instruments/guitarra/guitarLibrary';
import {
  buildAdvancedCagedMap,
  getDefaultPracticePosition,
} from '../../../biblioteca/instruments/guitarra/guitarPracticeEngine';
import {
  GUITAR_TUNINGS,
  GuitarChordFamilyId,
  GuitarChordPosition,
  GuitarTuningId,
} from '../../../biblioteca/instruments/guitarra/guitarTypes';
import { getSemitoneIndex, normalizeNoteName } from '../../core/notes/noteTheory';
import { generateScale } from '../../core/scales/scaleEngine';

export type GuitarTechniqueTag =
  | 'alternate_picking'
  | 'legato'
  | 'hammer_on'
  | 'pull_off'
  | 'bend'
  | 'vibrato'
  | 'slide'
  | 'tapping'
  | 'sweep_picking';

export interface GuitarRiffOrPhraseSpec {
  id: string;
  title: string;
  key: string;
  level: SkillLevelId;
  technique: GuitarTechniqueTag;
  tuningId: GuitarTuningId;
  bpm: number;
  tablatureText: string;
  notes: string[];
  description: string;
}

const QUALITY_TO_GUITAR_FAMILY: Partial<Record<MusicChordQualityId, GuitarChordFamilyId>> = {
  major: 'major',
  minor: 'minor',
  power: 'power',
  dim: 'dim',
  aug: 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  '7sus4': '7sus4',
  '6': '6',
  m6: 'm6',
  '6/9': '6/9',
  maj7: 'maj7',
  m7: 'm7',
  '7': '7',
  m7b5: 'm7b5',
  dim7: 'dim7',
  mMaj7: 'mMaj7',
  'maj7#5': 'maj7#5',
  add9: 'add9',
  '9': '9',
  maj9: 'maj9',
  m9: 'm9',
  '11': '11',
  m11: 'm11',
  maj11: 'maj11',
  '13': '13',
  m13: 'm13',
  maj13: 'maj13',
  '7alt': '7alt',
  '7b9': '7b9',
  '7#9': '7#9',
  '7#11': '7#11',
  '7b13': '7b13',
  '7#5': '7#5',
  '7b5': '7b5',
};

/**
 * Reuses the existing dynamic guitarChordEngine & guitarLibrary without duplicating or simplifying it.
 */
export function queryGuitarDynamicChords(
  root: string,
  qualityId: MusicChordQualityId = 'major',
  tuningId: GuitarTuningId = 'standard'
): GuitarChordPosition[] {
  const famId = QUALITY_TO_GUITAR_FAMILY[qualityId] || 'major';
  return getPositionsForGuitarChord(normalizeNoteName(root), famId, tuningId);
}

export function getGuitarFullNeckNotes(
  tuningId: GuitarTuningId = 'standard',
  maxFret = 17
): FretboardPositionNote[] {
  const tuning = GUITAR_TUNINGS[tuningId] || GUITAR_TUNINGS.standard;
  const list: FretboardPositionNote[] = [];

  for (let sIdx = 0; sIdx < tuning.notes.length; sIdx++) {
    const openMidi = noteWithOctaveToMidi(tuning.notes[sIdx]);
    for (let fret = 0; fret <= maxFret; fret++) {
      const midi = openMidi + fret;
      const gNote = midiToGuitarNote(midi, false);
      list.push({
        stringIndex: sIdx,
        stringNumber: 6 - sIdx,
        fret,
        note: gNote.note,
        notePt: gNote.notePt,
        octave: gNote.octave,
        midi: gNote.midi,
        frequencyHz: gNote.frequencyHz,
      });
    }
  }
  return list;
}

export function getGuitarScalePositions(
  root: string,
  scaleId: string,
  tuningId: GuitarTuningId = 'standard',
  fretRange: [number, number] = [0, 17]
): FretboardPositionNote[] {
  const scale = generateScale(root, scaleId);
  const scaleSemis = new Set(scale.notes.map((n) => getSemitoneIndex(n)));
  const rootSemi = getSemitoneIndex(scale.root);

  return getGuitarFullNeckNotes(tuningId, fretRange[1])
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

export function getGuitarTechniqueLibraryRiffs(): GuitarRiffOrPhraseSpec[] {
  return [
    {
      id: 'gtr-riff-pentatonic-bend',
      title: 'Frase Blues-Rock com Bend de 1 Tom & Vibrato',
      key: 'A',
      level: 'intermediario',
      technique: 'bend',
      tuningId: 'standard',
      bpm: 88,
      notes: ['C', 'D', 'E', 'G', 'A', 'C', 'A', 'G'],
      tablatureText:
        'e|----------------5--8p5----------|\nB|----------5--8---------8~-------|\nG|--5--7b9------------------------|\nD|--------------------------------|\nA|--------------------------------|\nE|--------------------------------|',
      description: 'Bend de 1 tom na 3ª corda (D→E) resolvendo na tônica (A) com vibrato controlado.',
    },
    {
      id: 'gtr-riff-legato-run',
      title: 'Sequência Ligada (Hammer-On / Pull-Off) em Modo Dórico',
      key: 'D',
      level: 'intermediario',
      technique: 'legato',
      tuningId: 'standard',
      bpm: 104,
      notes: ['D', 'E', 'F', 'G', 'A', 'B', 'C', 'D'],
      tablatureText:
        'e|--------------------------------10h12h13p12p10--|\nB|--------------------10h12h13--------------------|\nG|--------9h10h12---------------------------------|\nD|--10h12-----------------------------------------|\nA|------------------------------------------------|\nE|------------------------------------------------|',
      description: 'Digitação 3 notas por corda para fluidez de mão esquerda sem sobrecarga de palheta.',
    },
    {
      id: 'gtr-riff-dropd-power',
      title: 'Riff Rítmico em Drop D com Slides',
      key: 'D',
      level: 'iniciante',
      technique: 'slide',
      tuningId: 'drop-d',
      bpm: 112,
      notes: ['D', 'F', 'G', 'A'],
      tablatureText:
        'e|--------------------------------|\nB|--------------------------------|\nG|--------------------------------|\nD|--0--0--3/5--0--7--5--3---------|\nA|--0--0--3/5--0--7--5--3---------|\nD|--0--0--3/5--0--7--5--3---------|',
      description: 'Power chords com um dedo nas cordas graves em Drop D alternando ataques secos e slides.',
    },
    {
      id: 'gtr-riff-sweep-triad',
      title: 'Arpejo em Sweep Picking (Tríade de Am nas 3 cordas)',
      key: 'A',
      level: 'avancado',
      technique: 'sweep_picking',
      tuningId: 'standard',
      bpm: 96,
      notes: ['C', 'E', 'A', 'C', 'E', 'A'],
      tablatureText:
        'e|--------8h12p8------------------|\nB|-----10--------10---------------|\nG|--9---------------9-------------|\nD|--------------------------------|\nA|--------------------------------|\nE|--------------------------------|',
      description: 'Movimento único descendente/ascendente de palheta com abafamento progressivo.',
    },
    {
      id: 'gtr-riff-tapping-motif',
      title: 'Motivo de Tapping em Tríade Maior (C)',
      key: 'C',
      level: 'avancado',
      technique: 'tapping',
      tuningId: 'standard',
      bpm: 100,
      notes: ['C', 'E', 'G'],
      tablatureText:
        'e|--12t3h8--12t3h8--15t8h12--12t3h8--|\nB|-----------------------------------|',
      description: 'Tapping de mão direita nas casas 12 (E) e 15 (G) sobre a tríade de C (G-C-E) com pull-off e hammer-on.',
    },
  ];
}

export {
  GUITAR_CHORD_FORMULAS,
  TWELVE_GUITAR_ROOTS,
  getGuitarCatalog,
  searchGuitarChords,
  buildAdvancedCagedMap,
  getDefaultPracticePosition,
};
