import { CHROMATIC_SCALE, NOTE_MAPPING_PT, getNoteIndex } from './musicTheory';

export interface NoteInfo {
  name: string;
  namePt: string;
  index: number;
}

export function getNoteInfo(note: string): NoteInfo {
  const clean = note.replace(/[0-9]/g, '');
  const index = getNoteIndex(clean);
  const name = CHROMATIC_SCALE[index];
  const namePt = NOTE_MAPPING_PT[name] || name;
  return { name, namePt, index };
}
