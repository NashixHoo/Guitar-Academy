export type ChordCategory = 
  | 'maior' 
  | 'menor' 
  | 'pestana' 
  | 'setima' 
  | 'maj7' 
  | 'm7' 
  | 'm7b5' 
  | 'dim' 
  | 'aug' 
  | 'sus' 
  | 'add9' 
  | 'extensoes' 
  | 'power' 
  | 'inversao' 
  | 'caged'
  | 'sexta'
  | 'alterado'
  | 'triade'
  | 'arpejo'
  | 'slap'
  | 'walking'
  | 'groove';

export interface ChordShapeData {
  id: string;
  symbol: string;
  namePt: string;
  root: string;
  quality: string;
  category: ChordCategory;
  formula: string[];
  frets: number[]; // -1 = X, 0 = O, >=1 = casa
  fingers: number[]; // 0 = sem dedo, 1..4 = dedo
  baseFret?: number;
  barre?: { fret: number; fromString: number; toString: number };
  notes: string[];
  notesPt: string[];
  cagedForm?: 'C' | 'A' | 'G' | 'E' | 'D' | null;
  position?: string;
  description?: string;
  tips?: string;
  inversion?: number; // 0 = fundamental, 1 = 1ª inversão, 2 = 2ª inversão, 3 = 3ª inversão
  bassNote?: string;
  region?: 'aberta' | 'media' | 'aguda';
  tuningId?: string;
  voicingTag?: string;
  stringGroup?: string;
  level?: 'iniciante' | 'intermediario' | 'avancado';
  styles?: string[];
  harmonicFamily?: string;
  inversionLabel?: string;
}
