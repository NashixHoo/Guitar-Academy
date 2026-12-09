import { DrumEvent, RhythmPattern } from '../../types/rhythmTypes';
import { DrumExerciseUnit, DrumPiece } from '../../../music-engine/types';
import { getValidatedDrumCatalog } from '../../../music-engine/instruments/bateria/bateriaEngine';

function mapPieceToElement(piece: DrumPiece): DrumEvent['element'] {
  switch (piece) {
    case 'kick':
      return 'kick';
    case 'snare':
      return 'snare';
    case 'hihat_closed':
      return 'hihat_closed';
    case 'hihat_open':
      return 'hihat_open';
    case 'crash':
      return 'crash';
    case 'ride':
      return 'ride';
    case 'tom_high':
      return 'tom1';
    case 'tom_mid':
      return 'tom2';
    case 'floor_tom':
    default:
      return 'floor_tom';
  }
}

function mapCategoryToGenre(unit: DrumExerciseUnit): string {
  switch (unit.category) {
    case 'rudimento':
      return 'Rudimento';
    case 'coordenacao':
      return 'Coordenação';
    case 'virada':
      return 'Virada';
    case 'polirritmia':
      return 'Polirritmia';
    case 'solo':
      return 'Solo';
    case 'groove':
    default:
      if (unit.styleId === 'bossa_nova') return 'Bossa Nova';
      if (unit.styleId === 'groove_funk') return 'Funk';
      if (unit.styleId === 'samba') return 'Samba';
      if (unit.styleId === 'rock') return 'Rock';
      if (unit.styleId === 'jazz') return 'Jazz';
      if (unit.styleId === 'blues') return 'Blues';
      if (unit.styleId === 'baiao') return 'Baião';
      if (unit.styleId === 'forro') return 'Forró';
      if (unit.styleId === 'reggae') return 'Reggae';
      if (unit.styleId === 'metal') return 'Metal';
      if (unit.styleId === 'worship') return 'Worship';
      if (unit.styleId === 'sertanejo') return 'Sertanejo';
      return 'Groove';
  }
}

export function convertDrumUnitToRhythmPattern(unit: DrumExerciseUnit, overrideId?: string): RhythmPattern {
  const legacyIdMap: Record<string, string> = {
    'drum-rud-paradiddle': 'paradiddle-rudiment',
    'drum-rud-single-stroke': 'single-stroke-roll',
    'drum-rud-double-stroke': 'double-stroke-roll',
    'drum-groove-rock-4-4': 'rock-groove-basic',
    'drum-groove-bossa-nova': 'bossa-nova-groove',
    'drum-groove-funk-ghost': 'funk-groove-syncopated',
  };

  const beatsPerBar = unit.timeSignature === '2/4' ? 2 : unit.timeSignature === '3/4' ? 3 : unit.timeSignature === '5/4' ? 5 : unit.timeSignature === '7/8' ? 7 : unit.timeSignature === '6/8' ? 6 : 4;
  const events: DrumEvent[] = unit.hits.map((h) => ({
    beat: Number((1 + (h.stepIndex / Math.max(1, unit.stepsPerBar)) * beatsPerBar).toFixed(2)),
    limb: h.limb,
    element: mapPieceToElement(h.piece),
    accent: h.accent,
    ghost: h.ghost,
  }));

  return {
    id: overrideId || legacyIdMap[unit.id] || unit.id,
    name: unit.title,
    genre: mapCategoryToGenre(unit),
    timeSignature: unit.timeSignature,
    tempoRecommended: `${unit.recommendedBpmRange[0]} - ${unit.recommendedBpmRange[1]} BPM`,
    description: unit.description,
    events,
    ...(unit.stickingPattern ? { rudimentSticking: unit.stickingPattern } : {}),
    category: unit.category,
    ...(unit.styleId ? { styleId: unit.styleId } : {}),
    level: unit.level,
    subdivision: unit.subdivision,
    unit,
  };
}

export const DRUM_CATALOG_UNITS: DrumExerciseUnit[] = getValidatedDrumCatalog();

export const DRUMS_RHYTHMS_LIBRARY: RhythmPattern[] = DRUM_CATALOG_UNITS.map((unit) =>
  convertDrumUnitToRhythmPattern(unit)
);
