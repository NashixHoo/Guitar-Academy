import type { DrumExerciseUnit, SkillLevelId } from '../../music-engine/types';

export interface DrumEvent {
  beat: number; // 1 a N (ou subdivisões)
  limb: 'RH' | 'LH' | 'RF' | 'LF';
  element: 'kick' | 'snare' | 'hihat_closed' | 'hihat_open' | 'crash' | 'ride' | 'tom1' | 'tom2' | 'floor_tom';
  accent?: boolean;
  ghost?: boolean;
}

export interface RhythmPattern {
  id: string;
  name: string;
  genre: string; // Rudimento, Groove, Virada, Coordenação, Polirritmia, Solo
  timeSignature: string;
  tempoRecommended: string;
  description: string;
  events: DrumEvent[];
  rudimentSticking?: string[]; // Ex: ["R", "L", "R", "R"] para Paradiddle
  category?: DrumExerciseUnit['category'];
  styleId?: string;
  level?: SkillLevelId;
  subdivision?: DrumExerciseUnit['subdivision'];
  unit?: DrumExerciseUnit;
}
