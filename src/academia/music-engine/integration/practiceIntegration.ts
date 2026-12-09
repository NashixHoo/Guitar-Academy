import {
  ArpeggioPattern,
  DrumExerciseUnit,
  GeneratedMusicalPhrase,
  GeneratedScale,
  KeyboardChordVoicingV1,
  MusicEnginePracticeItem,
  MusicInstrumentId,
  ValidatedFretboardChord,
} from '../types';
import { storageService } from '../../../services/storageService';
import type {
  MusicEngineFavoriteItem,
  MusicEngineSequenceItem,
  UserProgress,
} from '../../../types';

export function buildPracticeItemFromFretboardChord(
  chord: ValidatedFretboardChord,
  bpm = 84
): MusicEnginePracticeItem {
  const frequenciesHz = chord.stringNotes.map((n) => n.frequencyHz);
  return {
    id: `me-chord-${chord.instrument}-${chord.id}`,
    kind: 'chord',
    instrument: chord.instrument,
    title: `${chord.symbol} (${chord.namePt})`,
    key: chord.root,
    bpm,
    payloadSummary: `${chord.inversion} • Região ${chord.region} • Notas: ${chord.notesPlayed.join(' - ')}`,
    tablatureOrNotation: chord.frets.map((f, i) => `${chord.frets.length - i}ª:${f === -1 ? 'x' : f}`).join(' '),
    frequenciesHz,
    createdAt: new Date().toISOString(),
  };
}

export function buildPracticeItemFromKeyboardVoicing(
  voicing: KeyboardChordVoicingV1,
  bpm = 84
): MusicEnginePracticeItem {
  return {
    id: `me-kb-${voicing.id}`,
    kind: 'chord',
    instrument: 'teclado',
    title: `${voicing.symbol} — ${voicing.inversionName}`,
    key: voicing.root,
    bpm,
    payloadSummary: `LH: ${voicing.leftHandNotes.map((n) => `${n.note}${n.octave}`).join('-')} | RH: ${voicing.rightHandNotes.map((n) => `${n.note}${n.octave}`).join('-')}`,
    tablatureOrNotation: voicing.allNotes.join(' • '),
    frequenciesHz: voicing.frequenciesHz,
    createdAt: new Date().toISOString(),
  };
}

export function buildPracticeItemFromScale(
  scale: GeneratedScale,
  instrument: MusicInstrumentId,
  frequenciesHz: number[],
  bpm = 90
): MusicEnginePracticeItem {
  return {
    id: `me-scale-${instrument}-${scale.root}-${scale.id}`,
    kind: 'scale',
    instrument,
    title: `${scale.namePt} em ${scale.root}`,
    key: scale.root,
    bpm,
    payloadSummary: `Graus: ${scale.degrees.join(' - ')} | Notas: ${scale.notes.join(' - ')}`,
    tablatureOrNotation: scale.notes.join(' → '),
    frequenciesHz,
    createdAt: new Date().toISOString(),
  };
}

export function buildPracticeItemFromArpeggio(
  arp: ArpeggioPattern,
  instrument: MusicInstrumentId,
  bpm = 96
): MusicEnginePracticeItem {
  return {
    id: `me-arp-${instrument}-${arp.id}`,
    kind: 'arpeggio',
    instrument,
    title: `Arpejo ${arp.chordSymbol} (${arp.direction})`,
    key: arp.root,
    bpm,
    payloadSummary: `Sequência: ${arp.sequence.map((s) => `${s.note}(${s.degree})`).join(' - ')}`,
    tablatureOrNotation: arp.sequence.map((s) => `${s.note}${s.octave}`).join(' → '),
    frequenciesHz: arp.sequence.map((s) => s.frequencyHz),
    createdAt: new Date().toISOString(),
  };
}

export function buildPracticeItemFromPhraseOrSolo(phrase: GeneratedMusicalPhrase): MusicEnginePracticeItem {
  return {
    id: `me-solo-${phrase.id}`,
    kind: 'phrase_solo',
    instrument: phrase.instrument,
    title: phrase.title,
    key: phrase.key,
    bpm: phrase.bpm,
    styleId: phrase.styleId,
    payloadSummary: phrase.notationSummary,
    tablatureOrNotation: phrase.tablatureText || phrase.steps.map((s) => `${s.note}${s.octave}`).join(' '),
    frequenciesHz: phrase.steps.map((s) => s.frequencyHz),
    createdAt: new Date().toISOString(),
  };
}

export function buildPracticeItemFromDrumUnit(unit: DrumExerciseUnit, bpm?: number): MusicEnginePracticeItem {
  return {
    id: `me-drum-${unit.id}`,
    kind: 'groove_rudiment',
    instrument: 'bateria',
    title: unit.title,
    key: 'Rítmico',
    bpm: bpm ?? unit.recommendedBpmRange[0],
    styleId: unit.styleId,
    payloadSummary: `${unit.category.toUpperCase()} • ${unit.timeSignature} (${unit.subdivision}) — ${unit.description}`,
    tablatureOrNotation: unit.stickingPattern ? unit.stickingPattern.join(' ') : `${unit.hits.length} eventos rítmicos`,
    createdAt: new Date().toISOString(),
  };
}

export function sendItemToPracticeQueue(item: MusicEnginePracticeItem): UserProgress {
  const seqItem: MusicEngineSequenceItem = {
    id: item.id,
    kind: item.kind,
    instrument: item.instrument,
    title: item.title,
    key: item.key,
    bpm: item.bpm,
    payloadSummary: item.payloadSummary,
    createdAt: item.createdAt,
    ...(item.styleId ? { styleId: item.styleId } : {}),
    ...(item.tablatureOrNotation ? { tablatureOrNotation: item.tablatureOrNotation } : {}),
    ...(item.frequenciesHz && item.frequenciesHz.length > 0 ? { frequenciesHz: item.frequenciesHz } : {}),
  };
  return storageService.addMusicEngineSequenceItem(seqItem);
}

export function toggleFavoriteItem(fav: MusicEngineFavoriteItem): UserProgress {
  return storageService.toggleMusicEngineFavorite(fav);
}

export function removeItemFromPracticeQueue(itemId: string): UserProgress {
  return storageService.removeMusicEngineSequenceItem(itemId);
}

export function clearPracticeQueue(): UserProgress {
  return storageService.clearMusicEngineSequence();
}

export function recordPracticeModuleSession(params: {
  instrument: MusicInstrumentId;
  moduleKind: 'notes_intervals' | 'scales_harmony' | 'chords_voicings' | 'solos_improv' | 'styles' | 'practice_sequence';
  title: string;
  key: string;
  bpm: number;
  durationSeconds?: number;
}): UserProgress {
  return storageService.recordMusicEngineSession(params);
}
