export type InstrumentId = 'violao' | 'guitarra' | 'baixo' | 'teclado' | 'bateria';

export interface InstrumentMeta {
  id: InstrumentId;
  name: string;
  namePlural: string;
  description: string;
  iconName: string;
  tuning?: string[];
  stringCount?: number;
}

export const OFFICIAL_INSTRUMENTS_META: Record<InstrumentId, InstrumentMeta> = {
  violao: {
    id: 'violao',
    name: 'Violão',
    namePlural: 'Violões',
    description: 'Violão acústico (nylon/aço), acordes abertos, pestanas e sistema CAGED.',
    iconName: 'Guitar',
    tuning: ['E', 'A', 'D', 'G', 'B', 'E'],
    stringCount: 6,
  },
  guitarra: {
    id: 'guitarra',
    name: 'Guitarra',
    namePlural: 'Guitarras',
    description: 'Guitarra elétrica, power chords, tríades, pentatônicas e voicings avançados.',
    iconName: 'Zap',
    tuning: ['E', 'A', 'D', 'G', 'B', 'E'],
    stringCount: 6,
  },
  baixo: {
    id: 'baixo',
    name: 'Contrabaixo',
    namePlural: 'Contrabaixos',
    description: 'Contrabaixo de 4 e 5 cordas, pizzicato, slap, arpejos e walking bass.',
    iconName: 'Activity',
    tuning: ['E', 'A', 'D', 'G'],
    stringCount: 4,
  },
  teclado: {
    id: 'teclado',
    name: 'Teclado / Piano',
    namePlural: 'Teclados',
    description: 'Teclado e piano acústico, tétrades, voicings, inversões e condução de vozes.',
    iconName: 'Music',
  },
  bateria: {
    id: 'bateria',
    name: 'Bateria',
    namePlural: 'Baterias',
    description: 'Rudimentos, paradiddles, grooves de rock, jazz, funk e independência rítmica.',
    iconName: 'Disc',
  },
};
