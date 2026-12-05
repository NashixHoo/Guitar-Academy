export interface FretboardDiagramConfig {
  frets: number[];
  fingers?: number[];
  stringCount: number;
  baseFret?: number;
  barre?: { fret: number; fromString: number; toString: number };
  highlightNotes?: string[];
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export interface KeyboardDiagramConfig {
  notes: string[];
  bassNote?: string;
  inversionName?: string;
  highlightFingers?: number[];
  startOctave?: number;
  octaveCount?: number;
}
