import { IntervalDefinition } from '../../types';
import { getSemitoneIndex, normalizeNoteName, semitoneToNoteName } from '../notes/noteTheory';

export const MUSIC_INTERVALS: IntervalDefinition[] = [
  { id: '1J', semitones: 0, shortLabel: '1J', chordLabel: 'R', namePt: 'Uníssono Justo', isCompound: false, quality: 'justo' },
  { id: '2m', semitones: 1, shortLabel: '2m', chordLabel: 'b2', namePt: 'Segunda Menor', isCompound: false, quality: 'menor' },
  { id: '2M', semitones: 2, shortLabel: '2M', chordLabel: '2', namePt: 'Segunda Maior', isCompound: false, quality: 'maior' },
  { id: '3m', semitones: 3, shortLabel: '3m', chordLabel: 'b3', namePt: 'Terça Menor', isCompound: false, quality: 'menor' },
  { id: '3M', semitones: 4, shortLabel: '3M', chordLabel: '3', namePt: 'Terça Maior', isCompound: false, quality: 'maior' },
  { id: '4J', semitones: 5, shortLabel: '4J', chordLabel: '4', namePt: 'Quarta Justa', isCompound: false, quality: 'justo' },
  { id: '4A/5d', semitones: 6, shortLabel: 'TT', chordLabel: 'b5', namePt: 'Trítono (4ª Aum / 5ª Dim)', isCompound: false, quality: 'aumentado' },
  { id: '5J', semitones: 7, shortLabel: '5J', chordLabel: '5', namePt: 'Quinta Justa', isCompound: false, quality: 'justo' },
  { id: '6m', semitones: 8, shortLabel: '6m', chordLabel: '#5', namePt: 'Sexta Menor / Quinta Aumentada', isCompound: false, quality: 'menor' },
  { id: '6M', semitones: 9, shortLabel: '6M', chordLabel: '6', namePt: 'Sexta Maior', isCompound: false, quality: 'maior' },
  { id: '7m', semitones: 10, shortLabel: '7m', chordLabel: 'b7', namePt: 'Sétima Menor', isCompound: false, quality: 'menor' },
  { id: '7M', semitones: 11, shortLabel: '7M', chordLabel: '7', namePt: 'Sétima Maior', isCompound: false, quality: 'maior' },
  { id: '8J', semitones: 12, shortLabel: '8J', chordLabel: '8', namePt: 'Oitava Justa', isCompound: false, quality: 'justo' },
  // Intervalos compostos
  { id: '9m', semitones: 13, shortLabel: '9m', chordLabel: 'b9', namePt: 'Nona Menor', isCompound: true, quality: 'menor' },
  { id: '9M', semitones: 14, shortLabel: '9M', chordLabel: '9', namePt: 'Nona Maior', isCompound: true, quality: 'maior' },
  { id: '9A', semitones: 15, shortLabel: '9A', chordLabel: '#9', namePt: 'Nona Aumentada', isCompound: true, quality: 'aumentado' },
  { id: '11J', semitones: 17, shortLabel: '11J', chordLabel: '11', namePt: 'Décima Primeira Justa', isCompound: true, quality: 'justo' },
  { id: '11A', semitones: 18, shortLabel: '11A', chordLabel: '#11', namePt: 'Décima Primeira Aumentada', isCompound: true, quality: 'aumentado' },
  { id: '13m', semitones: 20, shortLabel: '13m', chordLabel: 'b13', namePt: 'Décima Terceira Menor', isCompound: true, quality: 'menor' },
  { id: '13M', semitones: 21, shortLabel: '13M', chordLabel: '13', namePt: 'Décima Terceira Maior', isCompound: true, quality: 'maior' },
];

export function getIntervalBySemitones(semitones: number, preserveCompound = true): IntervalDefinition {
  if (preserveCompound) {
    const exact = MUSIC_INTERVALS.find((item) => item.semitones === semitones);
    if (exact) return exact;
  }
  const mod = ((semitones % 12) + 12) % 12;
  return MUSIC_INTERVALS.find((item) => item.semitones === mod) || MUSIC_INTERVALS[0];
}

export function getIntervalBetweenNotes(fromNote: string, toNote: string): IntervalDefinition {
  const a = getSemitoneIndex(fromNote);
  const b = getSemitoneIndex(toNote);
  const diff = (((b - a) % 12) + 12) % 12;
  return getIntervalBySemitones(diff, false);
}

export function applyIntervalToNote(root: string, semitones: number, preferFlats = false): string {
  const rootSemitone = getSemitoneIndex(normalizeNoteName(root));
  return semitoneToNoteName(rootSemitone + semitones, preferFlats);
}

export function invertInterval(semitones: number): IntervalDefinition {
  const simple = ((semitones % 12) + 12) % 12;
  const inverted = (12 - simple) % 12;
  return getIntervalBySemitones(inverted === 0 && simple === 0 ? 12 : inverted, true);
}
