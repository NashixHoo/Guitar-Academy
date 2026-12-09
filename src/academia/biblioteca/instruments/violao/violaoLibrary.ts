import { ChordCategory, ChordShapeData } from '../../types/chordTypes';
import { MusicChordQualityId, ValidatedFretboardChord } from '../../../music-engine/types';
import { MUSIC_CHORD_FORMULAS } from '../../../music-engine/core/chords/chordTheory';
import { CHROMATIC_SHARPS, getSemitoneIndex, toBrazilianNoteName } from '../../../music-engine/core/notes/noteTheory';
import { generateViolaoChordsFor } from '../../../music-engine/instruments/violao/violaoEngine';

export const TWELVE_VIOLAO_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const VIOLAO_CHORD_QUALITIES: MusicChordQualityId[] = [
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
  'm11',
  '13',
];

function mapQualityToChordCategory(
  qualityId: MusicChordQualityId,
  voicingTag: ValidatedFretboardChord['voicingTag'],
  inversionLabel: string
): ChordCategory {
  if (voicingTag === 'inversao' || inversionLabel.toLowerCase().includes('inversão')) return 'inversao';
  if (voicingTag === 'pestana') return 'pestana';
  if (voicingTag === 'triade') return 'triade';
  if (qualityId === 'major') return 'maior';
  if (qualityId === 'minor') return 'menor';
  if (qualityId === 'dim' || qualityId === 'dim7') return 'dim';
  if (qualityId === 'aug') return 'aug';
  if (qualityId === 'sus2' || qualityId === 'sus4' || qualityId === '7sus4') return 'sus';
  if (qualityId === '6' || qualityId === 'm6' || qualityId === '6/9') return 'sexta';
  if (qualityId === 'maj7' || qualityId === 'mMaj7') return 'maj7';
  if (qualityId === 'm7') return 'm7';
  if (qualityId === '7') return 'setima';
  if (qualityId === 'm7b5') return 'm7b5';
  if (qualityId === 'add9') return 'add9';
  return 'extensoes';
}

function getLevelForViolaoChord(qualityId: MusicChordQualityId, voicingTag: string): 'iniciante' | 'intermediario' | 'avancado' {
  if (voicingTag === 'aberto' && ['major', 'minor', '7', 'm7', 'sus2', 'sus4', 'add9'].includes(qualityId)) {
    return 'iniciante';
  }
  if (['drop2', 'inversao'].includes(voicingTag) || ['m7b5', 'dim7', 'mMaj7', '9', 'maj9', 'm9', '11', 'm11', '13', '6/9'].includes(qualityId)) {
    return 'avancado';
  }
  return 'intermediario';
}

function getStylesForViolaoQuality(qualityId: MusicChordQualityId): string[] {
  if (['major', 'minor', 'sus2', 'sus4', 'add9'].includes(qualityId)) {
    return ['pop_rock', 'sertanejo', 'worship', 'country', 'rock', 'forro', 'reggae'];
  }
  if (['maj7', 'm7', '6', '6/9', '9', 'maj9', 'm9', 'm7b5'].includes(qualityId)) {
    return ['bossa_nova', 'mpb', 'samba', 'pagode', 'jazz', 'soul_rnb', 'gospel'];
  }
  if (['7', '7sus4', '13', '11'].includes(qualityId)) {
    return ['blues', 'samba', 'baiao', 'forro', 'jazz', 'gospel', 'groove_funk'];
  }
  return ['mpb', 'jazz', 'bossa_nova', 'fusion'];
}

function inferStringGroup(frets: number[]): string {
  const activeIndices = frets
    .map((f, idx) => (f >= 0 ? 6 - idx : -1))
    .filter((s) => s > 0);
  if (activeIndices.length === 3) {
    const sorted = [...activeIndices].sort((a, b) => a - b);
    return sorted.join('-');
  }
  if (activeIndices.length === 4 && activeIndices.join(',') === '4,3,2,1') {
    return '1-2-3-4';
  }
  return 'full';
}

function toLegacyCompatibleViolaoShape(v: ValidatedFretboardChord): ChordShapeData {
  const formula = MUSIC_CHORD_FORMULAS[v.qualityId];
  const isRootInBass = getSemitoneIndex(v.bassNote) === getSemitoneIndex(v.root);
  const displaySymbol = isRootInBass ? v.symbol : `${v.symbol}/${v.bassNote}`;
  const invNumber = v.inversion.includes('1ª')
    ? 1
    : v.inversion.includes('2ª')
    ? 2
    : v.inversion.includes('3ª')
    ? 3
    : 0;

  let canonicalId = v.id;
  const fretsKey = v.frets.join(',');
  if (v.root === 'C' && v.qualityId === 'major' && fretsKey === '-1,3,2,0,1,0') canonicalId = 'c-maior-aberto';
  else if (v.root === 'A' && v.qualityId === 'minor' && fretsKey === '-1,0,2,2,1,0') canonicalId = 'a-menor-aberto';
  else if (v.root === 'G' && v.qualityId === 'major' && fretsKey === '3,2,0,0,3,3') canonicalId = 'g-maior-aberto';
  else if (v.root === 'E' && v.qualityId === 'minor' && fretsKey === '0,2,2,0,0,0') canonicalId = 'e-menor-aberto';
  else if (v.root === 'D' && v.qualityId === 'major' && fretsKey === '-1,-1,0,2,3,2') canonicalId = 'd-maior-aberto';
  else if (v.root === 'F' && v.qualityId === 'major' && fretsKey === '1,3,3,2,1,1') canonicalId = 'f-maior-pestana';
  else if (v.root === 'B' && v.qualityId === 'minor' && fretsKey === '-1,2,4,4,3,2') canonicalId = 'b-menor-pestana';

  return {
    id: canonicalId,
    symbol: displaySymbol,
    namePt: isRootInBass ? v.namePt : `${v.namePt} (Baixo em ${toBrazilianNoteName(v.bassNote)})`,
    root: v.root,
    quality: formula?.namePt.toLowerCase() || v.qualityId,
    category: mapQualityToChordCategory(v.qualityId, v.voicingTag, v.inversion),
    formula: formula?.degrees || ['R', '3', '5'],
    frets: v.frets,
    fingers: v.fingers,
    baseFret: v.baseFret,
    ...(v.barre ? { barre: v.barre } : {}),
    notes: v.notesTheoretical,
    notesPt: v.notesTheoretical.map((n) => toBrazilianNoteName(n)),
    cagedForm: v.cagedForm ?? null,
    position: `Região ${v.region} (${v.baseFret}ª casa)`,
    description: `${v.voicingTag.toUpperCase()} • ${v.inversion} • Região ${v.region}. Notas soando: ${v.notesPlayed.join(' - ')}.`,
    tips: v.tips,
    inversion: invNumber,
    bassNote: v.bassNote,
    region: v.region,
    tuningId: v.tuningId,
    voicingTag: v.voicingTag,
    stringGroup: inferStringGroup(v.frets),
    level: getLevelForViolaoChord(v.qualityId, v.voicingTag),
    styles: getStylesForViolaoQuality(v.qualityId),
    harmonicFamily: v.qualityId,
    inversionLabel: v.inversion,
  };
}

let cachedViolaoLibrary: ChordShapeData[] | null = null;

export function buildViolaoDynamicCatalog(): ChordShapeData[] {
  if (cachedViolaoLibrary) return cachedViolaoLibrary;

  const catalog: ChordShapeData[] = [];
  const dedupe = new Set<string>();

  for (const root of TWELVE_VIOLAO_ROOTS) {
    for (const qualityId of VIOLAO_CHORD_QUALITIES) {
      const shapes = generateViolaoChordsFor(root, qualityId, 'standard');
      for (const shape of shapes) {
        const key = `${root}:${qualityId}:${shape.frets.join(',')}`;
        if (dedupe.has(key)) continue;
        dedupe.add(key);
        catalog.push(toLegacyCompatibleViolaoShape(shape));
      }
    }
  }

  // Ensure canonical beginner chords lead the list cleanly
  const priorityIds = new Set([
    'c-maior-aberto',
    'a-menor-aberto',
    'g-maior-aberto',
    'e-menor-aberto',
    'd-maior-aberto',
    'f-maior-pestana',
    'b-menor-pestana',
  ]);
  catalog.sort((a, b) => {
    const ap = priorityIds.has(a.id) ? 0 : 1;
    const bp = priorityIds.has(b.id) ? 0 : 1;
    if (ap !== bp) return ap - bp;
    const aRootIdx = CHROMATIC_SHARPS.indexOf(a.root as (typeof CHROMATIC_SHARPS)[number]);
    const bRootIdx = CHROMATIC_SHARPS.indexOf(b.root as (typeof CHROMATIC_SHARPS)[number]);
    if (aRootIdx !== bRootIdx) return aRootIdx - bRootIdx;
    return (a.baseFret ?? 1) - (b.baseFret ?? 1);
  });

  cachedViolaoLibrary = catalog;
  return catalog;
}

export const VIOLAO_CHORDS_LIBRARY: ChordShapeData[] = buildViolaoDynamicCatalog();
