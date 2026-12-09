import { AccidentalPreference, MusicNote, NotationSystem } from '../../types';

export const CHROMATIC_SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const CHROMATIC_FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const ENHARMONIC_EQUIVALENTS: Record<string, string> = {
  'C#': 'Db', 'Db': 'C#',
  'D#': 'Eb', 'Eb': 'D#',
  'F#': 'Gb', 'Gb': 'F#',
  'G#': 'Ab', 'Ab': 'G#',
  'A#': 'Bb', 'Bb': 'A#',
  'E#': 'F',  'F': 'E#',
  'B#': 'C',  'C': 'B#',
  'Fb': 'E',  'E': 'Fb',
  'Cb': 'B',  'B': 'Cb',
};

export const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0, 'B#': 0, Dbb: 0,
  'C#': 1, Db: 1, 'B##': 1,
  D: 2, 'C##': 2, Ebb: 2,
  'D#': 3, Eb: 3, Fbb: 3,
  E: 4, Fb: 4, 'D##': 4,
  F: 5, 'E#': 5, Gbb: 5,
  'F#': 6, Gb: 6, 'E##': 6,
  G: 7, 'F##': 7, Abb: 7,
  'G#': 8, Ab: 8,
  A: 9, 'G##': 9, Bbb: 9,
  'A#': 10, Bb: 10, Cbb: 10,
  B: 11, Cb: 11, 'A##': 11,
};

export const NOTE_PT_MAP: Record<string, string> = {
  C: 'Dó', 'C#': 'Dó#', Db: 'Réb', 'B#': 'Si#',
  D: 'Ré', 'D#': 'Ré#', Eb: 'Mib',
  E: 'Mi', Fb: 'Fáb', 'E#': 'Mi#',
  F: 'Fá', 'F#': 'Fá#', Gb: 'Solb',
  G: 'Sol', 'G#': 'Sol#', Ab: 'Láb',
  A: 'Lá', 'A#': 'Lá#', Bb: 'Sib', Bbb: 'Sibb',
  B: 'Si', Cb: 'Dób',
};

const PT_BASE_TO_INTL: Record<string, string> = {
  do: 'C', 'dó': 'C',
  re: 'D', 'ré': 'D',
  mi: 'E',
  fa: 'F', 'fá': 'F',
  sol: 'G',
  la: 'A', 'lá': 'A',
  si: 'B',
};

const FLAT_PREFERRED_ROOTS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

export function normalizeNoteName(raw: string): string {
  const trimmed = raw.trim().replace(/-?\d+$/, '');
  if (!trimmed) return 'C';

  // Support Portuguese input (e.g., "Dó#", "Sib", "Fá")
  const lower = trimmed.toLowerCase();
  for (const [ptBase, intl] of Object.entries(PT_BASE_TO_INTL)) {
    if (lower.startsWith(ptBase)) {
      const rest = trimmed.slice(ptBase.length);
      return `${intl}${rest}`;
    }
  }

  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function getSemitoneIndex(note: string): number {
  const norm = normalizeNoteName(note);
  if (NOTE_TO_SEMITONE[norm] !== undefined) {
    return NOTE_TO_SEMITONE[norm];
  }
  const baseMap: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const base = baseMap[norm.charAt(0)];
  if (base === undefined) {
    throw new Error(`Nota inválida: ${note}`);
  }
  let offset = 0;
  for (const ch of norm.slice(1)) {
    if (ch === '#') offset += 1;
    else if (ch === 'b') offset -= 1;
  }
  return (((base + offset) % 12) + 12) % 12;
}

export function shouldPreferFlats(keyOrRoot: string, pref: AccidentalPreference = 'auto'): boolean {
  if (pref === 'flat') return true;
  if (pref === 'sharp') return false;
  return FLAT_PREFERRED_ROOTS.has(normalizeNoteName(keyOrRoot)) || keyOrRoot.includes('b');
}

export function semitoneToNoteName(semitone: number, preferFlats = false): string {
  const idx = ((semitone % 12) + 12) % 12;
  return preferFlats ? CHROMATIC_FLATS[idx] : CHROMATIC_SHARPS[idx];
}

export function toBrazilianNoteName(note: string): string {
  const norm = normalizeNoteName(note);
  if (NOTE_PT_MAP[norm]) return NOTE_PT_MAP[norm];
  const base = norm.charAt(0);
  const acc = norm.slice(1);
  return `${NOTE_PT_MAP[base] || base}${acc}`;
}

export function formatNoteLabel(note: string, notation: NotationSystem = 'international'): string {
  const intl = normalizeNoteName(note);
  const pt = toBrazilianNoteName(intl);
  if (notation === 'brazilian') return pt;
  if (notation === 'both') return `${intl} (${pt})`;
  return intl;
}

export function areNotesEnharmonic(a: string, b: string): boolean {
  try {
    return getSemitoneIndex(a) === getSemitoneIndex(b);
  } catch {
    return false;
  }
}

export function noteToMidi(noteWithOctave: string): number {
  const match = noteWithOctave.trim().match(/^([A-Ga-gÀ-ú]+[#b]*)(-?\d+)$/);
  if (!match) {
    throw new Error(`Nota com oitava inválida: ${noteWithOctave}`);
  }
  const semitone = getSemitoneIndex(match[1]);
  const octave = parseInt(match[2], 10);
  return (octave + 1) * 12 + semitone;
}

export function midiToFrequencyHz(midi: number): number {
  return Number((440 * Math.pow(2, (midi - 69) / 12)).toFixed(2));
}

export function noteOctaveToFrequencyHz(note: string, octave: number): number {
  const semitone = getSemitoneIndex(note);
  const midi = (octave + 1) * 12 + semitone;
  return midiToFrequencyHz(midi);
}

export function midiToMusicNote(midi: number, preferFlats = false): MusicNote {
  const semitone = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = semitoneToNoteName(semitone, preferFlats);
  const enharmonic = ENHARMONIC_EQUIVALENTS[name];
  return {
    name,
    namePt: toBrazilianNoteName(name),
    semitone,
    octave,
    midi,
    frequencyHz: midiToFrequencyHz(midi),
    enharmonic,
    enharmonicPt: enharmonic ? toBrazilianNoteName(enharmonic) : undefined,
  };
}

export function frequencyToClosestNote(frequencyHz: number, preferFlats = false): MusicNote & { centsDeviation: number } {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
    throw new Error(`Frequência inválida: ${frequencyHz}`);
  }
  const floatMidi = 69 + 12 * Math.log2(frequencyHz / 440);
  const nearestMidi = Math.round(floatMidi);
  const centsDeviation = Math.round((floatMidi - nearestMidi) * 100);
  return {
    ...midiToMusicNote(nearestMidi, preferFlats),
    centsDeviation,
  };
}

export function transposeNoteName(note: string, semitones: number, preferFlats = false): string {
  const hasOctave = /-?\d+$/.test(note.trim());
  if (hasOctave) {
    const midi = noteToMidi(note) + semitones;
    const resolved = midiToMusicNote(midi, preferFlats);
    return `${resolved.name}${resolved.octave}`;
  }
  const idx = getSemitoneIndex(note) + semitones;
  return semitoneToNoteName(idx, preferFlats);
}

export function buildMusicNote(note: string, octave?: number): MusicNote {
  const norm = normalizeNoteName(note);
  const semitone = getSemitoneIndex(norm);
  const enharmonic = ENHARMONIC_EQUIVALENTS[norm];
  const midi = octave !== undefined ? (octave + 1) * 12 + semitone : undefined;
  return {
    name: norm,
    namePt: toBrazilianNoteName(norm),
    semitone,
    octave,
    midi,
    frequencyHz: midi !== undefined ? midiToFrequencyHz(midi) : undefined,
    enharmonic,
    enharmonicPt: enharmonic ? toBrazilianNoteName(enharmonic) : undefined,
  };
}
