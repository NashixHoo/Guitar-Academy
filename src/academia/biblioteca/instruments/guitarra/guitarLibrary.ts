import { ChordShapeData } from '../../types/chordTypes';
import {
  GuitarCagedForm,
  GuitarChordCategoryGroup,
  GuitarChordFamilyId,
  GuitarChordPosition,
  GuitarDifficulty,
  GuitarNeckRegion,
  GuitarStringGroup,
  GuitarTuningId,
  GuitarVoicingType,
} from './guitarTypes';
import {
  buildFullGuitarCatalog,
  GUITAR_CHORD_FORMULAS,
  GUITAR_FAMILY_LIST,
  GUITAR_TUNINGS,
  normalizeGuitarNoteInput,
  TWELVE_GUITAR_ROOTS,
} from './guitarChordEngine';

const catalogCache: Partial<Record<GuitarTuningId, GuitarChordPosition[]>> = {};

export function getGuitarCatalog(tuningId: GuitarTuningId = 'standard'): GuitarChordPosition[] {
  if (!catalogCache[tuningId]) {
    catalogCache[tuningId] = buildFullGuitarCatalog(tuningId);
  }
  return catalogCache[tuningId]!;
}

export const GUITAR_CHORD_CATALOG: GuitarChordPosition[] = getGuitarCatalog('standard');

export interface GuitarChordSearchFilters {
  query?: string;
  root?: string | 'todos';
  familyId?: GuitarChordFamilyId | 'todas';
  categoryGroup?: GuitarChordCategoryGroup | 'todas';
  region?: GuitarNeckRegion | 'todas';
  cagedForm?: GuitarCagedForm | 'todas';
  voicingType?: GuitarVoicingType | 'todos';
  stringGroup?: GuitarStringGroup | 'todos';
  difficulty?: GuitarDifficulty | 'todas';
  tuningId?: GuitarTuningId;
}

export function searchGuitarChords(filters: GuitarChordSearchFilters = {}): GuitarChordPosition[] {
  const {
    query = '',
    root = 'todos',
    familyId = 'todas',
    categoryGroup = 'todas',
    region = 'todas',
    cagedForm = 'todas',
    voicingType = 'todos',
    stringGroup = 'todos',
    difficulty = 'todas',
    tuningId = 'standard',
  } = filters;

  const catalog = getGuitarCatalog(tuningId);
  const q = query.trim().toLowerCase();
  const normalizedRootFilter = root !== 'todos' ? normalizeGuitarNoteInput(root) : null;

  return catalog.filter((pos) => {
    if (normalizedRootFilter) {
      const matchesRoot =
        pos.root === normalizedRootFilter ||
        pos.rootEnharmonic === normalizedRootFilter ||
        normalizeGuitarNoteInput(pos.root) === normalizedRootFilter;
      if (!matchesRoot) return false;
    }

    if (familyId !== 'todas' && pos.familyId !== familyId) return false;
    if (categoryGroup !== 'todas' && pos.categoryGroup !== categoryGroup) return false;
    if (region !== 'todas' && pos.region !== region) return false;
    if (cagedForm !== 'todas' && pos.cagedForm !== cagedForm) return false;
    if (voicingType !== 'todos' && pos.voicingType !== voicingType) return false;
    if (stringGroup !== 'todos' && pos.stringGroup !== stringGroup) return false;
    if (difficulty !== 'todas' && pos.difficulty !== difficulty) return false;

    if (q.length > 0) {
      const haystack = [
        pos.symbol,
        pos.namePt,
        pos.root,
        pos.rootEnharmonic || '',
        pos.familyId,
        pos.inversion,
        pos.voicingType,
        pos.cagedForm ? `forma ${pos.cagedForm}` : '',
        pos.notes.join(' '),
        pos.notesPt.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function getPositionsForGuitarChord(
  root: string,
  familyId: GuitarChordFamilyId,
  tuningId: GuitarTuningId = 'standard'
): GuitarChordPosition[] {
  return searchGuitarChords({ root, familyId, tuningId });
}

export const GUITAR_CATEGORY_GROUPS: Array<{ id: GuitarChordCategoryGroup | 'todas'; label: string }> = [
  { id: 'todas', label: 'Todas as Categorias' },
  { id: 'triades', label: 'Tríades' },
  { id: 'power', label: 'Power Chords' },
  { id: 'suspensos', label: 'Suspensos (sus)' },
  { id: 'sextas', label: 'Sextas (6 / m6)' },
  { id: 'setimas', label: 'Sétimas (7 / maj7 / m7 / 7sus4)' },
  { id: 'nonas', label: 'Nonas (add9 / 9)' },
  { id: 'extensoes', label: 'Extensões (6/9 / 11 / 13)' },
  { id: 'alterados', label: 'Alterados & Jazz' },
];

export {
  GUITAR_CHORD_FORMULAS,
  GUITAR_FAMILY_LIST,
  GUITAR_TUNINGS,
  TWELVE_GUITAR_ROOTS,
};

// Compatibilidade retroativa com componentes legados que importam GUITAR_CHORDS_LIBRARY
function mapCategoryToLegacy(cat: GuitarChordCategoryGroup, familyId: GuitarChordFamilyId): ChordShapeData['category'] {
  if (cat === 'power') return 'power';
  if (familyId === 'minor' || familyId === 'm6' || familyId === 'm7' || familyId === 'm9') return 'menor';
  if (cat === 'setimas') return 'setima';
  if (cat === 'nonas' || cat === 'extensoes' || cat === 'alterados') return 'extensoes';
  return 'maior';
}

export const GUITAR_CHORDS_LIBRARY: ChordShapeData[] = (() => {
  const picks: GuitarChordPosition[] = [];
  const seenSymbols = new Set<string>();
  const preferred = GUITAR_CHORD_CATALOG.filter(
    (c) => c.voicingType === 'open' || c.voicingType === 'power' || c.voicingType === 'drop2' || c.voicingType === 'barre'
  );
  for (const item of preferred) {
    if (!seenSymbols.has(item.symbol) && picks.length < 48) {
      seenSymbols.add(item.symbol);
      picks.push(item);
    }
  }
  return picks.map((p) => ({
    id: p.id,
    symbol: p.symbol,
    namePt: p.namePt,
    root: p.root,
    quality: p.familyId,
    category: mapCategoryToLegacy(p.categoryGroup, p.familyId),
    formula: p.formulaLabels,
    frets: [...p.frets],
    fingers: [...p.fingers],
    baseFret: p.baseFret,
    barre: p.barre,
    notes: p.notes,
    notesPt: p.notesPt,
    description: p.harmonicExplanation,
    tips: p.tips,
  }));
})();
