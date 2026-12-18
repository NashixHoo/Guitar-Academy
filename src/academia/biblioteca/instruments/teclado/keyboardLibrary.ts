import { getKeyboardInversions, KeyboardVoicing } from '../../core/voicingEngine';
import {
  ArpeggioPattern,
  HarmonicFieldResult,
  KeyboardChordVoicingV1,
  MusicChordQualityId,
  SkillLevelId,
} from '../../../music-engine/types';
import {
  buildChordArpeggio,
  calculateChord,
  generateHarmonicField,
  MUSIC_CHORD_FORMULAS,
  MUSIC_SCALES_CATALOG,
  parseChordSymbolToCalculated,
} from '../../../music-engine/core/music-theory';
import {
  generateKeyboardChordVoicings,
  getKeyboardScaleKeys,
  KeyboardRangePreset,
} from '../../../music-engine/instruments/teclado/tecladoEngine';
import { buildStyleProgressionInKey, MUSICAL_STYLES_CATALOG } from '../../../music-engine/styles/stylesCatalog';
import { toBrazilianNoteName } from '../../../music-engine/core/notes/noteTheory';

export interface KeyboardChordData {
  id: string;
  symbol: string;
  namePt: string;
  root: string;
  quality: string;
  category: string;
  notes: string[];
  inversions: KeyboardVoicing[];
  voicingsV1?: KeyboardChordVoicingV1[];
  tips: string;
  level?: SkillLevelId;
  styles?: string[];
  harmonicFamily?: MusicChordQualityId;
}

export const TWELVE_KEYBOARD_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const KEYBOARD_CHORD_QUALITIES: MusicChordQualityId[] = [
  'major',
  'minor',
  'dim',
  'aug',
  'sus2',
  'sus4',
  '7sus4',
  '6',
  'm6',
  '6/9',
  'maj7',
  'm7',
  '7',
  'm7b5',
  'dim7',
  'mMaj7',
  'add9',
  '9',
  'maj9',
  'm9',
  '11',
  '13',
];

function mapKeyboardQualityCategory(qualityId: MusicChordQualityId): string {
  if (qualityId === 'major') return 'maior';
  if (qualityId === 'minor') return 'menor';
  if (qualityId === 'dim' || qualityId === 'dim7') return 'dim';
  if (qualityId === 'aug') return 'aug';
  if (qualityId === 'sus2' || qualityId === 'sus4' || qualityId === '7sus4') return 'sus';
  if (qualityId === '6' || qualityId === 'm6' || qualityId === '6/9') return 'sexta';
  if (qualityId === 'maj7' || qualityId === 'm7' || qualityId === '7' || qualityId === 'm7b5' || qualityId === 'mMaj7') return 'setima';
  return 'extensoes';
}

function getKeyboardLevel(qualityId: MusicChordQualityId): SkillLevelId {
  if (['major', 'minor', 'sus2', 'sus4', '7', 'm7', 'maj7'].includes(qualityId)) return 'iniciante';
  if (['dim', 'aug', '6', 'm6', 'add9', '7sus4', 'dim7', 'm7b5'].includes(qualityId)) return 'intermediario';
  return 'avancado';
}

function getKeyboardStyles(qualityId: MusicChordQualityId): string[] {
  if (['major', 'minor', 'sus2', 'sus4', 'add9'].includes(qualityId)) {
    return ['pop_rock', 'worship', 'sertanejo', 'country', 'rock'];
  }
  if (['maj7', 'm7', '6', '6/9', '9', 'maj9', 'm9', '13', 'm7b5'].includes(qualityId)) {
    return ['jazz', 'bossa_nova', 'mpb', 'soul_rnb', 'gospel', 'samba', 'pagode'];
  }
  return ['jazz', 'blues', 'groove_funk', 'fusion', 'gospel'];
}

let cachedKeyboardChords: KeyboardChordData[] | null = null;

export function buildKeyboardDynamicCatalog(rangeId: KeyboardRangePreset = '61'): KeyboardChordData[] {
  if (cachedKeyboardChords && rangeId === '61') return cachedKeyboardChords;

  const list: KeyboardChordData[] = [];
  const legacyIdMap: Record<string, string> = {
    'C:major': 'c-major-keyboard',
    'A:minor': 'am-minor-keyboard',
    'G:major': 'g-major-keyboard',
    'F:major': 'f-major-keyboard',
  };

  for (const root of TWELVE_KEYBOARD_ROOTS) {
    for (const qualityId of KEYBOARD_CHORD_QUALITIES) {
      const calc = calculateChord(root, qualityId, { baseOctave: 4 });
      const formula = MUSIC_CHORD_FORMULAS[qualityId];
      const voicingsV1 = generateKeyboardChordVoicings(root, qualityId, rangeId);
      if (voicingsV1.length === 0) continue;

      const legacyKey = `${root}:${qualityId}`;
      const legacyInvs: KeyboardVoicing[] = voicingsV1
        .filter((v) => v.voicingStyle === 'close')
        .map((v) => ({
          root,
          quality: formula.namePt.toLowerCase(),
          inversionNumber: (Math.min(3, v.inversionIndex) as 0 | 1 | 2 | 3),
          name: v.inversionName,
          notes: v.rightHandNotes.map((n) => n.note),
          bassNote: v.bassNote,
          description: v.description,
        }));

      const fallbackInvs =
        legacyInvs.length > 0
          ? legacyInvs
          : getKeyboardInversions(root, qualityId === 'major' ? '' : qualityId === 'minor' ? 'm' : formula.symbolSuffix);

      list.push({
        id: legacyIdMap[legacyKey] || `kb-${root}-${qualityId}`,
        symbol: calc.symbol,
        namePt: `${toBrazilianNoteName(root)} ${formula.namePt}`,
        root,
        quality: formula.namePt.toLowerCase(),
        category: mapKeyboardQualityCategory(qualityId),
        notes: calc.notes,
        inversions: fallbackInvs,
        voicingsV1,
        level: getKeyboardLevel(qualityId),
        styles: getKeyboardStyles(qualityId),
        harmonicFamily: qualityId,
        tips:
          voicingsV1.some((v) => v.voicingStyle === 'shell_lh_rh')
            ? 'Explore inversões próximas, Shell Voicing (R+7 na esquerda / 3+5 na direita) e Drop 2 para condução de vozes suave.'
            : 'Pratique as inversões para conectar os acordes sem saltos bruscos entre as mãos.',
      });
    }
  }

  // Keep legacy beginner C, Am, G, F near top of default list
  const topIds = new Set(['c-major-keyboard', 'am-minor-keyboard', 'g-major-keyboard', 'f-major-keyboard']);
  list.sort((a, b) => {
    const at = topIds.has(a.id) ? 0 : 1;
    const bt = topIds.has(b.id) ? 0 : 1;
    return at - bt;
  });

  if (rangeId === '61') cachedKeyboardChords = list;
  return list;
}

export interface KeyboardStudyUnit {
  id: string;
  kind: 'escala' | 'arpejo' | 'campo_harmonico' | 'acompanhamento';
  title: string;
  key: string;
  level: SkillLevelId;
  styleId?: string;
  summary: string;
  notesWithOctave: string[];
  frequenciesHz: number[];
  rhFingers?: number[];
  lhFingers?: number[];
  harmonicField?: HarmonicFieldResult;
  arpeggio?: ArpeggioPattern;
}

let cachedKeyboardStudies: KeyboardStudyUnit[] | null = null;

export function buildKeyboardStudiesCatalog(): KeyboardStudyUnit[] {
  if (cachedKeyboardStudies) return cachedKeyboardStudies;
  const units: KeyboardStudyUnit[] = [];

  // 1. Key Scales across main tonalities with LH/RH fingerings
  const scaleKeys = ['C', 'G', 'D', 'F', 'Bb', 'A', 'E'];
  const scaleTypes = ['major', 'natural_minor', 'dorian', 'mixolydian', 'pentatonic_major', 'blues'];
  scaleKeys.forEach((root) => {
    scaleTypes.forEach((scaleId) => {
      const def = MUSIC_SCALES_CATALOG.find((s) => s.id === scaleId);
      const keys = getKeyboardScaleKeys(root, scaleId, 4, '61');
      units.push({
        id: `kb-scale-${root}-${scaleId}`,
        kind: 'escala',
        title: `Escala ${def?.namePt || scaleId} em ${root}`,
        key: root,
        level: scaleId === 'major' || scaleId === 'pentatonic_major' ? 'iniciante' : 'intermediario',
        summary: `Dedilhado LH: [${keys.map((k) => k.fingerLh).join('-')}] • RH: [${keys.map((k) => k.fingerRh).join('-')}]`,
        notesWithOctave: keys.map((k) => `${k.key.note}${k.key.octave}`),
        frequenciesHz: keys.map((k) => k.key.frequencyHz),
        rhFingers: keys.map((k) => k.fingerRh),
        lhFingers: keys.map((k) => k.fingerLh),
      });
    });
  });

  // 2. Arpeggios (Ascending + Descending) across key qualities
  const arpQualities: MusicChordQualityId[] = ['major', 'minor', 'maj7', 'm7', '7', 'm7b5'];
  ['C', 'G', 'D', 'F', 'Bb', 'A'].forEach((root) => {
    arpQualities.forEach((q) => {
      const arp = buildChordArpeggio(root, q, { direction: 'asc_desc', octavesSpan: 2, baseOctave: 3 });
      units.push({
        id: `kb-arp-${root}-${q}`,
        kind: 'arpejo',
        title: `Arpejo ${arp.chordSymbol} (2 Oitavas Ida e Volta)`,
        key: root,
        level: q === 'major' || q === 'minor' ? 'iniciante' : 'intermediario',
        summary: `Sequência harmônica: ${arp.sequence.slice(0, 8).map((s) => `${s.note}${s.octave}`).join(' → ')}`,
        notesWithOctave: arp.sequence.map((s) => `${s.note}${s.octave}`),
        frequenciesHz: arp.sequence.map((s) => s.frequencyHz),
        arpeggio: arp,
      });
    });
  });

  // 3. Harmonic Fields (Maior e Menor)
  ['C', 'G', 'D', 'F', 'Bb', 'A', 'E'].forEach((key) => {
    const field = generateHarmonicField(key, 'maior', 'tetrades');
    const fieldChords = field.degrees.map((d) => calculateChord(d.root, d.qualityId, { baseOctave: 4 }));
    const rootsFreq = fieldChords.flatMap((c) => c.frequenciesHz.slice(0, 1));
    const playableRootNotes = fieldChords.map((c) => c.notesWithOctave[0]).filter(Boolean);
    units.push({
      id: `kb-hf-${key}-maior`,
      kind: 'campo_harmonico',
      title: `Campo Harmônico Maior em ${key} (Tétrades I–viiø7)`,
      key,
      level: 'intermediario',
      summary: field.degrees.map((d) => `${d.roman}:${d.chordSymbol}`).join(' • '),
      notesWithOctave: playableRootNotes,
      frequenciesHz: rootsFreq,
      harmonicField: field,
    });
  });

  // 4. Accompaniments & Comping Patterns across Styles
  MUSICAL_STYLES_CATALOG.forEach((style, idx) => {
    const key = ['C', 'G', 'D', 'F', 'Bb', 'A'][idx % 6];
    const prog = buildStyleProgressionInKey(style.id, key);
    const voicingEntries = prog.map((sym) => {
      const parsed = parseChordSymbolToCalculated(sym, 4);
      const chordRoot = parsed.isSupported === false ? (sym.match(/^([A-G][#b]?)/)?.[1] || key) : parsed.root;
      const chordQuality: MusicChordQualityId = parsed.isSupported === false ? 'major' : parsed.qualityId;
      const vs = generateKeyboardChordVoicings(chordRoot, chordQuality, '61', parsed.bassNote);
      const chosen = vs[0];
      if (chosen) {
        return {
          freqs: chosen.frequenciesHz,
          notesWithOctave: [...chosen.leftHandNotes, ...chosen.rightHandNotes].map((n) => `${n.note}${n.octave}`),
        };
      }
      const fallback = calculateChord(chordRoot, chordQuality, { baseOctave: 4, bassNote: parsed.bassNote });
      return {
        freqs: fallback.frequenciesHz,
        notesWithOctave: fallback.notesWithOctave,
      };
    });
    const voicingSeq = voicingEntries.flatMap((e) => e.freqs);
    const firstVoicingNotes = voicingEntries[0]?.notesWithOctave || [];
    units.push({
      id: `kb-comp-${style.id}`,
      kind: 'acompanhamento',
      title: `Acompanhamento ${style.namePt} (${prog.join(' → ')})`,
      key,
      styleId: style.id,
      level: style.id === 'jazz' || style.id === 'fusion' ? 'avancado' : 'intermediario',
      summary: `${style.instrumentApplications.teclado.focus} — ${style.instrumentApplications.teclado.voicingOrGrooveHint}`,
      notesWithOctave: firstVoicingNotes,
      frequenciesHz: voicingSeq,
    });
  });

  cachedKeyboardStudies = units;
  return units;
}

export const KEYBOARD_CHORDS_LIBRARY: KeyboardChordData[] = buildKeyboardDynamicCatalog('61');
export const KEYBOARD_STUDIES_LIBRARY: KeyboardStudyUnit[] = buildKeyboardStudiesCatalog();
