export interface TimeSignatureSpec {
  id: '4/4' | '3/4' | '2/4' | '6/8' | '5/4' | '7/8';
  beatsPerBar: number;
  beatUnit: 4 | 8;
  accentBeats: number[]; // 1-based strong/medium beats
  groupingLabel: string;
}

export const TIME_SIGNATURES_CATALOG: Record<TimeSignatureSpec['id'], TimeSignatureSpec> = {
  '4/4': { id: '4/4', beatsPerBar: 4, beatUnit: 4, accentBeats: [1, 3], groupingLabel: 'Quaternário Simples (4 semínimas)' },
  '3/4': { id: '3/4', beatsPerBar: 3, beatUnit: 4, accentBeats: [1], groupingLabel: 'Ternário Simples (Valsa / 3 semínimas)' },
  '2/4': { id: '2/4', beatsPerBar: 2, beatUnit: 4, accentBeats: [1], groupingLabel: 'Binário Simples (Samba / Baião / 2 semínimas)' },
  '6/8': { id: '6/8', beatsPerBar: 6, beatUnit: 8, accentBeats: [1, 4], groupingLabel: 'Binário Composto (6 colcheias em 2 pulsos)' },
  '5/4': { id: '5/4', beatsPerBar: 5, beatUnit: 4, accentBeats: [1, 4], groupingLabel: 'Ímpar 3+2 (Jazz / Fusion)' },
  '7/8': { id: '7/8', beatsPerBar: 7, beatUnit: 8, accentBeats: [1, 3, 5], groupingLabel: 'Ímpar 2+2+3 (Prog / Fusion)' },
};

export interface PolyrhythmPattern {
  id: string;
  ratio: string; // ex: '3:2', '4:3'
  primaryCycle: number;
  secondaryCycle: number;
  lcmSteps: number;
  primaryHits: number[];
  secondaryHits: number[];
  explanation: string;
}

export function computePolyrhythmGrid(primary: number, secondary: number): PolyrhythmPattern {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const lcm = (primary * secondary) / gcd(primary, secondary);
  const primaryStep = lcm / primary;
  const secondaryStep = lcm / secondary;

  const primaryHits: number[] = [];
  const secondaryHits: number[] = [];
  for (let i = 0; i < lcm; i++) {
    if (i % primaryStep === 0) primaryHits.push(i);
    if (i % secondaryStep === 0) secondaryHits.push(i);
  }

  return {
    id: `polyrhythm-${primary}-${secondary}`,
    ratio: `${primary}:${secondary}`,
    primaryCycle: primary,
    secondaryCycle: secondary,
    lcmSteps: lcm,
    primaryHits,
    secondaryHits,
    explanation: `Subdivisão comum em ${lcm} pulsos: voz A ataca a cada ${primaryStep} passos e voz B a cada ${secondaryStep} passos.`,
  };
}

export function stepDurationMs(bpm: number, subdivisionPerBeat: number): number {
  const safeBpm = Math.max(30, Math.min(260, bpm));
  const beatMs = 60000 / safeBpm;
  return beatMs / Math.max(1, subdivisionPerBeat);
}
