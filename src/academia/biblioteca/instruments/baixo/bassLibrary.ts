import { ChordCategory, ChordShapeData } from '../../types/chordTypes';
import {
  BassLinePattern,
  MusicChordQualityId,
  SkillLevelId,
  ValidatedFretboardChord,
} from '../../../music-engine/types';
import { MUSIC_CHORD_FORMULAS } from '../../../music-engine/core/chords/chordTheory';
import { CHROMATIC_SHARPS, getSemitoneIndex, toBrazilianNoteName } from '../../../music-engine/core/notes/noteTheory';
import {
  BassTuningId,
  buildBassLineForProgression,
  generateBassChordVoicings,
} from '../../../music-engine/instruments/baixo/baixoEngine';
import { buildStyleProgressionInKey, MUSICAL_STYLES_CATALOG } from '../../../music-engine/styles/stylesCatalog';

export const TWELVE_BASS_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const BASS_CHORD_QUALITIES: MusicChordQualityId[] = [
  'major',
  'minor',
  'power',
  'dim',
  'aug',
  'sus2',
  'sus4',
  '7',
  'maj7',
  'm7',
  'm7b5',
  '7sus4',
];

function mapBassCategory(qualityId: MusicChordQualityId, v: ValidatedFretboardChord): ChordCategory {
  if (v.voicingTag === 'inversao') return 'inversao';
  if (qualityId === 'power' || v.voicingTag === 'power') return 'power';
  if (qualityId === 'major') return 'maior';
  if (qualityId === 'minor') return 'menor';
  if (qualityId === 'dim') return 'dim';
  if (qualityId === 'aug') return 'aug';
  if (qualityId === 'sus2' || qualityId === 'sus4' || qualityId === '7sus4') return 'sus';
  if (qualityId === 'maj7') return 'maj7';
  if (qualityId === 'm7') return 'm7';
  if (qualityId === 'm7b5') return 'm7b5';
  if (qualityId === '7') return 'setima';
  return 'extensoes';
}

function toBassShapeData(v: ValidatedFretboardChord): ChordShapeData {
  const formula = MUSIC_CHORD_FORMULAS[v.qualityId];
  const is5 = v.tuningId === 'standard-5';
  const tuningTag = is5 ? 'Baixo 5 Cordas' : v.tuningId === 'drop-d-4' ? 'Baixo Drop D' : 'Baixo 4 Cordas';
  const level: SkillLevelId =
    v.voicingTag === 'power' || (v.qualityId === 'major' && v.region === 'aberta')
      ? 'iniciante'
      : v.voicingTag === 'inversao' || v.qualityId === 'm7b5'
      ? 'avancado'
      : 'intermediario';

  return {
    id: v.id,
    symbol: `${v.symbol} (${tuningTag})`,
    namePt: `${v.namePt} — ${v.inversion}`,
    root: v.root,
    quality: formula?.namePt.toLowerCase() || v.qualityId,
    category: mapBassCategory(v.qualityId, v),
    formula: formula?.degrees || ['R', '3', '5'],
    frets: v.frets,
    fingers: v.fingers,
    baseFret: v.baseFret,
    notes: v.notesTheoretical,
    notesPt: v.notesTheoretical.map((n) => toBrazilianNoteName(n)),
    position: `${tuningTag} • Região ${v.region} (${v.baseFret}ª casa)`,
    description: `${tuningTag} • ${v.inversion}. Notas soando: ${v.notesPlayed.join(' - ')}.`,
    tips: v.tips,
    inversion: v.voicingTag === 'inversao' ? 1 : 0,
    bassNote: v.bassNote,
    region: v.region,
    tuningId: v.tuningId,
    voicingTag: v.voicingTag,
    level,
    styles: ['jazz', 'groove_funk', 'soul_rnb', 'samba', 'rock', 'mpb'],
    harmonicFamily: v.qualityId,
    inversionLabel: v.inversion,
  };
}

let cachedBassChords: ChordShapeData[] | null = null;

export function buildBassDynamicChordCatalog(): ChordShapeData[] {
  if (cachedBassChords) return cachedBassChords;

  const list: ChordShapeData[] = [
    // Preserve legacy canonical IDs explicitly verified in 4-string standard tuning
    {
      id: 'c-bass-triad',
      symbol: 'C (Baixo 4 Cordas)',
      namePt: 'Dó Tríade Fundamental',
      root: 'C',
      quality: 'maior',
      category: 'maior',
      formula: ['R', '3', '5'],
      frets: [-1, 3, 2, 0], // A3=C2, D2=E2, G0=G2
      fingers: [0, 3, 2, 0],
      baseFret: 1,
      notes: ['C', 'E', 'G'],
      notesPt: ['Dó', 'Mi', 'Sol'],
      region: 'aberta',
      tuningId: 'standard-4',
      voicingTag: 'triade',
      level: 'iniciante',
      styles: ['rock', 'pop_rock', 'samba', 'country'],
      harmonicFamily: 'major',
      inversionLabel: 'Fundamental (R-3-5)',
      description: 'Tríade fundamental aberta executada nas cordas A, D e G do contrabaixo 4 cordas.',
      tips: 'Ancore o polegar no captador e use alternância de dedos (pizzicato i-m).',
    },
    {
      id: 'g7-bass-arpeggio',
      symbol: 'G7 (Arpejo)',
      namePt: 'Sol com Sétima (Arpejo / Acorde)',
      root: 'G',
      quality: '7',
      category: 'setima',
      formula: ['R', '5', 'b7', '3'],
      frets: [3, 5, 3, 4], // E3=G, A5=D, D3=F, G4=B -> real G7!
      fingers: [1, 4, 1, 2],
      baseFret: 3,
      notes: ['G', 'D', 'F', 'B'],
      notesPt: ['Sol', 'Ré', 'Fá', 'Si'],
      region: 'aberta',
      tuningId: 'standard-4',
      voicingTag: 'extensao',
      level: 'intermediario',
      styles: ['blues', 'jazz', 'groove_funk', 'baiao'],
      harmonicFamily: '7',
      inversionLabel: 'Fundamental (R-5-b7-3)',
      description: 'Arpejo e voicing completo de G7 no contrabaixo para walking bass e blues.',
      tips: 'Fundamental para transições harmônicas no jazz, blues e funk.',
    },
    {
      id: 'a-slap-octave',
      symbol: 'A5 (Slap Oitavado)',
      namePt: 'Lá Power / Oitava (Slap & Pop)',
      root: 'A',
      quality: 'power',
      category: 'power',
      formula: ['R', '5', '8'],
      frets: [5, 7, 7, -1], // A1-E2-A2
      fingers: [1, 3, 4, 0],
      baseFret: 5,
      notes: ['A', 'E'],
      notesPt: ['Lá', 'Mi'],
      region: 'media',
      tuningId: 'standard-4',
      voicingTag: 'power',
      level: 'iniciante',
      styles: ['groove_funk', 'rock', 'hard_rock', 'fusion'],
      harmonicFamily: 'power',
      inversionLabel: 'Fundamental (Slap T-P)',
      description: 'Padrão percussivo de slap e pop com tônica, quinta e oitava no baixo de 4 cordas.',
      tips: 'Polegar (Thumb) bate na 4ª corda (E) e indicador (Pop) puxa a oitava na 2ª corda (D).',
    },
    {
      id: 'f-bass-triad',
      symbol: 'F (Baixo 4 Cordas)',
      namePt: 'Fá Tríade Fundamental (10ª)',
      root: 'F',
      quality: 'maior',
      category: 'maior',
      formula: ['R', '5', '3'],
      frets: [1, 3, -1, 2], // E1=F, A3=C, G2=A -> 100% real F major!
      fingers: [1, 3, 0, 2],
      baseFret: 1,
      notes: ['F', 'C', 'A'],
      notesPt: ['Fá', 'Dó', 'Lá'],
      region: 'aberta',
      tuningId: 'standard-4',
      voicingTag: 'triade',
      level: 'iniciante',
      styles: ['soul_rnb', 'mpb', 'pop_rock'],
      harmonicFamily: 'major',
      inversionLabel: 'Fundamental (R-5-10ª)',
      description: 'Tríade de Fá com décima na 1ª corda (E1-A3-G2).',
      tips: 'Mantenha sustentação uniforme entre polegar/indicador no pizzicato.',
    },
  ];

  const dedupe = new Set<string>(list.map((i) => `${i.tuningId}:${i.root}:${i.harmonicFamily}:${i.frets.join(',')}`));

  const tunings: BassTuningId[] = ['standard-4', 'standard-5'];
  for (const tuningId of tunings) {
    for (const root of TWELVE_BASS_ROOTS) {
      const qualitiesForTuning: MusicChordQualityId[] =
        tuningId === 'standard-5'
          ? ['major', 'minor', 'power', '7', 'maj7', 'm7']
          : BASS_CHORD_QUALITIES;
      for (const q of qualitiesForTuning) {
        const voicings = generateBassChordVoicings(root, q, tuningId);
        // Take top 2 distinct shapes per root/quality/tuning so catalog is rich without redundant transposition bloat
        for (const v of voicings.slice(0, 2)) {
          const k = `${tuningId}:${root}:${q}:${v.frets.join(',')}`;
          if (dedupe.has(k)) continue;
          dedupe.add(k);
          list.push(toBassShapeData(v));
        }
      }
    }
  }

  cachedBassChords = list;
  return list;
}

export interface BassLibraryLineItem {
  id: string;
  pattern: BassLinePattern;
  category: 'walking' | 'slap' | 'groove' | 'arpejo' | 'passagem' | 'ghost_notes';
  key: string;
  styleId: string;
  styleName: string;
  level: SkillLevelId;
  tips: string;
}

let cachedBassLines: BassLibraryLineItem[] | null = null;

export function buildBassLinesCatalog(): BassLibraryLineItem[] {
  if (cachedBassLines) return cachedBassLines;

  const lines: BassLibraryLineItem[] = [];
  const sampleKeys = ['C', 'G', 'D', 'A', 'E', 'F'];

  // 1. Style-specific basslines for ALL 20 musical styles (4-string and 5-string coverage)
  MUSICAL_STYLES_CATALOG.forEach((style, idx) => {
    const key = sampleKeys[idx % sampleKeys.length];
    const prog = buildStyleProgressionInKey(style.id, key);
    const tech: BassLinePattern['technique'] =
      style.id === 'jazz' || style.id === 'blues'
        ? 'walking_bass'
        : style.id === 'groove_funk' || style.id === 'fusion' || style.id === 'gospel'
        ? 'slap_pop'
        : style.id === 'soul_rnb' || style.id === 'mpb'
        ? 'slides'
        : style.id === 'pagode' || style.id === 'metal'
        ? 'ghost_notes'
        : 'groove';
    const tuningId: BassTuningId =
      style.id === 'metal' || style.id === 'fusion' || style.id === 'gospel'
        ? 'standard-5'
        : style.id === 'hard_rock'
        ? 'drop-d-4'
        : 'standard-4';
    const bpm = Math.round((style.typicalBpmRange[0] + style.typicalBpmRange[1]) / 2);
    const pattern = buildBassLineForProgression(prog, tech, tuningId, bpm);

    const cat: BassLibraryLineItem['category'] =
      tech === 'walking_bass'
        ? 'walking'
        : tech === 'slap_pop'
        ? 'slap'
        : tech === 'ghost_notes'
        ? 'ghost_notes'
        : tech === 'slides'
        ? 'passagem'
        : 'groove';

    lines.push({
      id: `bass-style-${style.id}-${tuningId}`,
      pattern: {
        ...pattern,
        id: `bass-style-${style.id}-${tuningId}`,
        title: `${style.namePt} — ${pattern.title}`,
      },
      category: cat,
      key,
      styleId: style.id,
      styleName: style.namePt,
      level:
        style.id === 'jazz' || style.id === 'fusion' || style.id === 'metal'
          ? 'avancado'
          : style.id === 'rock' || style.id === 'pop_rock' || style.id === 'sertanejo' || style.id === 'worship'
          ? 'iniciante'
          : 'intermediario',
      tips: style.instrumentApplications.baixo.voicingOrGrooveHint,
    });
  });

  // 2. Essential Arpeggios & Passing-Tone drills across 4 and 5 strings
  const studyDrills: {
    id: string;
    title: string;
    prog: string[];
    key: string;
    tech: BassLinePattern['technique'];
    cat: BassLibraryLineItem['category'];
    tuningId: BassTuningId;
    bpm: number;
    level: SkillLevelId;
    tips: string;
  }[] = [
    {
      id: 'bass-arp-ii-v-i-4',
      title: 'Arpejos Tétrades no ii-V-I (Dm7 – G7 – Cmaj7)',
      prog: ['Dm7', 'G7', 'Cmaj7', 'A7'],
      key: 'C',
      tech: 'solo',
      cat: 'arpejo',
      tuningId: 'standard-4',
      bpm: 96,
      level: 'intermediario',
      tips: 'Toque 1–3–5–7 em cada acorde mantendo a digitação 1 dedo por casa.',
    },
    {
      id: 'bass-passing-chromatic-4',
      title: 'Notas de Passagem Cromáticas (Aproximação Superior/Inferior)',
      prog: ['C', 'Am', 'F', 'G7'],
      key: 'C',
      tech: 'walking_bass',
      cat: 'passagem',
      tuningId: 'standard-4',
      bpm: 100,
      level: 'iniciante',
      tips: 'Use a nota meio tom abaixo no tempo 4 para preparar a entrada do próximo acorde.',
    },
    {
      id: 'bass-slap-ghost-5',
      title: 'Slap, Ghost Notes & Pop em 5 Cordas (Corda B0)',
      prog: ['Em7', 'A7', 'Dm7', 'G7'],
      key: 'E',
      tech: 'slap_pop',
      cat: 'slap',
      tuningId: 'standard-5',
      bpm: 102,
      level: 'avancado',
      tips: 'Controle o abafamento da 5ª corda (B0) com a mão esquerda durante os pops na 1ª corda.',
    },
    {
      id: 'bass-walking-minor-4',
      title: 'Walking Bass Menor Harmônico (Am7 – Dm7 – Bm7b5 – E7)',
      prog: ['Am7', 'Dm7', 'Bm7b5', 'E7'],
      key: 'A',
      tech: 'walking_bass',
      cat: 'walking',
      tuningId: 'standard-4',
      bpm: 118,
      level: 'avancado',
      tips: 'Destaque a terça menor e a quinta diminuta no acorde meio-diminuto.',
    },
  ];

  studyDrills.forEach((d) => {
    const p = buildBassLineForProgression(d.prog, d.tech, d.tuningId, d.bpm);
    lines.push({
      id: d.id,
      pattern: { ...p, id: d.id, title: d.title },
      category: d.cat,
      key: d.key,
      styleId: 'jazz',
      styleName: d.cat === 'slap' ? 'Groove / Funk' : 'Jazz / Estudo Técnico',
      level: d.level,
      tips: d.tips,
    });
  });

  cachedBassLines = lines;
  return lines;
}

export const BASS_CHORDS_LIBRARY: ChordShapeData[] = buildBassDynamicChordCatalog();
export const BASS_LINES_LIBRARY: BassLibraryLineItem[] = buildBassLinesCatalog();
