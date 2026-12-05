export const INTERVAL_NAMES: Record<number, { name: string; symbol: string }> = {
  0: { name: 'Tônica', symbol: 'R' },
  1: { name: 'Nona Menor / Seg. Menor', symbol: 'b2' },
  2: { name: 'Segunda Maior', symbol: '2' },
  3: { name: 'Terça Menor', symbol: 'b3' },
  4: { name: 'Terça Maior', symbol: '3' },
  5: { name: 'Quarta Justa', symbol: '4' },
  6: { name: 'Quarta Aumentada / 5ª Diminuta', symbol: 'b5' },
  7: { name: 'Quinta Justa', symbol: '5' },
  8: { name: 'Sexta Menor / 5ª Aumentada', symbol: '#5' },
  9: { name: 'Sexta Maior', symbol: '6' },
  10: { name: 'Sétima Menor', symbol: 'b7' },
  11: { name: 'Sétima Maior', symbol: '7' },
  12: { name: 'Oitava', symbol: '8' }
};

export function getIntervalName(semitonesFromRoot: number): string {
  const semitones = ((semitonesFromRoot % 12) + 12) % 12;
  return INTERVAL_NAMES[semitones]?.symbol || String(semitones);
}
