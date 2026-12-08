import React, { useEffect, useMemo, useState } from 'react';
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
} from '../instruments/guitarra/guitarTypes';
import {
  getGuitarCatalog,
  GUITAR_CATEGORY_GROUPS,
  GUITAR_CHORD_FORMULAS,
  GUITAR_FAMILY_LIST,
  GUITAR_TUNINGS,
  searchGuitarChords,
  TWELVE_GUITAR_ROOTS,
} from '../instruments/guitarra/guitarLibrary';
import { spellChordNotes } from '../instruments/guitarra/guitarChordEngine';
import { buildAdvancedCagedMap } from '../instruments/guitarra/guitarPracticeEngine';
import { audioEngine } from '../../../audio/audioEngine';
import { GuitarChordDiagram, GuitarDiagramLabelMode } from './GuitarChordDiagram';
import { GuitarWholeNeckView } from './GuitarWholeNeckView';
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  RotateCcw,
  Eye,
  EyeOff,
  Music2,
  ArrowLeft,
  Compass,
  Volume2,
  Target,
} from 'lucide-react';

const PAGE_SIZE = 36;

export interface GuitarLibraryTarget {
  root: string;
  familyId: GuitarChordFamilyId;
  positionId?: string;
  tuningId?: GuitarTuningId;
  fromPractice?: boolean;
  nonce?: number;
}

interface GuitarLibraryViewProps {
  initialTarget?: GuitarLibraryTarget | null;
  onPracticePosition?: (position: GuitarChordPosition) => void;
  onReturnToPractice?: () => void;
  showReturnToPractice?: boolean;
}

export const GuitarLibraryView: React.FC<GuitarLibraryViewProps> = ({
  initialTarget,
  onPracticePosition,
  onReturnToPractice,
  showReturnToPractice = false,
}) => {
  const [tuningId, setTuningId] = useState<GuitarTuningId>('standard');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRoot, setSelectedRoot] = useState<string | 'todos'>('todos');
  const [selectedCategoryGroup, setSelectedCategoryGroup] = useState<GuitarChordCategoryGroup | 'todas'>('todas');
  const [selectedFamily, setSelectedFamily] = useState<GuitarChordFamilyId | 'todas'>('todas');

  const [selectedRegion, setSelectedRegion] = useState<GuitarNeckRegion | 'todas'>('todas');
  const [selectedCaged, setSelectedCaged] = useState<GuitarCagedForm | 'todas'>('todas');
  const [selectedVoicing, setSelectedVoicing] = useState<GuitarVoicingType | 'todos'>('todos');
  const [selectedStringGroup, setSelectedStringGroup] = useState<GuitarStringGroup | 'todos'>('todos');
  const [selectedDifficulty, setSelectedDifficulty] = useState<GuitarDifficulty | 'todas'>('todas');

  const [labelMode, setLabelMode] = useState<GuitarDiagramLabelMode>('fingers');
  const [showWholeNeck, setShowWholeNeck] = useState(true);
  const [showCagedPanel, setShowCagedPanel] = useState(false);
  const [activeNeckPositionId, setActiveNeckPositionId] = useState<string | null>(
    initialTarget?.positionId || null
  );
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    if (!initialTarget) return;
    if (initialTarget.tuningId) {
      setTuningId(initialTarget.tuningId);
    }
    setSearchTerm('');
    setSelectedRoot(initialTarget.root);
    setSelectedCategoryGroup('todas');
    setSelectedFamily(initialTarget.familyId);
    setSelectedRegion('todas');
    setSelectedCaged('todas');
    setSelectedVoicing('todos');
    setSelectedStringGroup('todos');
    setSelectedDifficulty('todas');
    setActiveNeckPositionId(initialTarget.positionId || null);
    setVisibleLimit(PAGE_SIZE);
  }, [initialTarget]);

  const totalCatalogCount = useMemo(() => getGuitarCatalog(tuningId).length, [tuningId]);

  const visibleFamilies = useMemo(() => {
    if (selectedCategoryGroup === 'todas') return GUITAR_FAMILY_LIST;
    return GUITAR_FAMILY_LIST.filter((f) => f.categoryGroup === selectedCategoryGroup);
  }, [selectedCategoryGroup]);

  const filteredPositions = useMemo(() => {
    const results = searchGuitarChords({
      query: searchTerm,
      root: selectedRoot,
      familyId: selectedFamily,
      categoryGroup: selectedCategoryGroup,
      region: selectedRegion,
      cagedForm: selectedCaged,
      voicingType: selectedVoicing,
      stringGroup: selectedStringGroup,
      difficulty: selectedDifficulty,
      tuningId,
    });
    if (!activeNeckPositionId) return results;
    const matchIdx = results.findIndex((p) => p.id === activeNeckPositionId);
    if (matchIdx <= 0) return results;
    const matched = results[matchIdx];
    return [matched, ...results.slice(0, matchIdx), ...results.slice(matchIdx + 1)];
  }, [
    searchTerm,
    selectedRoot,
    selectedFamily,
    selectedCategoryGroup,
    selectedRegion,
    selectedCaged,
    selectedVoicing,
    selectedStringGroup,
    selectedDifficulty,
    tuningId,
    activeNeckPositionId,
  ]);

  const displayedPositions = useMemo(
    () => filteredPositions.slice(0, visibleLimit),
    [filteredPositions, visibleLimit]
  );

  // Posição destacada no mapa completo do braço (0–17)
  const activePosition: GuitarChordPosition | null = useMemo(() => {
    if (activeNeckPositionId) {
      const found = filteredPositions.find((p) => p.id === activeNeckPositionId);
      if (found) return found;
    }
    return filteredPositions[0] || null;
  }, [activeNeckPositionId, filteredPositions]);

  // Dados teóricos do acorde exibido no cabeçalho pedagógico & mapa do braço
  const activeTheoryContext = useMemo(() => {
    const rootCipher =
      selectedRoot !== 'todos'
        ? selectedRoot
        : activePosition?.root || 'C';
    const famId: GuitarChordFamilyId =
      selectedFamily !== 'todas'
        ? selectedFamily
        : activePosition?.familyId || 'major';

    const rootDef =
      TWELVE_GUITAR_ROOTS.find((r) => r.cipher === rootCipher || r.enharmonic === rootCipher) ||
      TWELVE_GUITAR_ROOTS[0];
    const formula = GUITAR_CHORD_FORMULAS[famId] || GUITAR_CHORD_FORMULAS.major;
    const spelled = spellChordNotes(rootDef, formula);
    const displayRoot =
      rootDef.preferFlat && rootDef.enharmonic ? rootDef.enharmonic : rootDef.cipher;

    return {
      rootDef,
      displayRoot,
      formula,
      spelled,
      symbol: `${displayRoot}${formula.symbolSuffix}`,
    };
  }, [selectedRoot, selectedFamily, activePosition]);

  const advancedCagedMap = useMemo(
    () =>
      buildAdvancedCagedMap(
        activeTheoryContext.rootDef.cipher,
        activeTheoryContext.formula.id,
        tuningId
      ),
    [activeTheoryContext.rootDef.cipher, activeTheoryContext.formula.id, tuningId]
  );

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setVisibleLimit(PAGE_SIZE);
    if (value.trim().length > 0 && selectedRoot !== 'todos') {
      // Permite busca instantânea por qualquer cifra (ex.: F#m7, Bb13) sem ficar preso à tônica anterior
      setSelectedRoot('todos');
      setSelectedFamily('todas');
      setSelectedCategoryGroup('todas');
    }
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedRoot('todos');
    setSelectedCategoryGroup('todas');
    setSelectedFamily('todas');
    setSelectedRegion('todas');
    setSelectedCaged('todas');
    setSelectedVoicing('todos');
    setSelectedStringGroup('todos');
    setSelectedDifficulty('todas');
    setActiveNeckPositionId(null);
    setVisibleLimit(PAGE_SIZE);
  };

  return (
    <div className="space-y-5">
      {showReturnToPractice && onReturnToPractice && (
        <div className="bg-[#F5E8EA] border border-[#E6C7CC] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#7B1E2B]">
            Consultando acorde na Biblioteca Musical a partir da Central de Prática.
          </span>
          <button
            type="button"
            onClick={onReturnToPractice}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7B1E2B] hover:bg-[#641722] text-white text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para a Prática
          </button>
        </div>
      )}

      {/* Control Panel: Search, Tuning, 12 Roots, 33 Families */}
      <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-5">
        {/* Top bar: Search + Tuning + Count */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#666672] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Buscar acorde de guitarra (ex.: Cmaj7, G7(#9), F#m7b5, Bb13, Power Chord...)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-sm font-medium text-[#25252A] placeholder:text-[#7A7A86] focus:outline-none focus:border-[#7B1E2B] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Tuning Selector */}
            <select
              aria-label="Afinação da Guitarra"
              value={tuningId}
              onChange={(e) => {
                setTuningId(e.target.value as GuitarTuningId);
                setActiveNeckPositionId(null);
                setVisibleLimit(PAGE_SIZE);
              }}
              className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A] focus:outline-none focus:border-[#7B1E2B]"
            >
              {Object.values(GUITAR_TUNINGS).map((t) => (
                <option key={t.id} value={t.id}>
                  Afinação: {t.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowWholeNeck((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                showWholeNeck
                  ? 'bg-[#25252A] text-white border-[#25252A]'
                  : 'bg-white text-[#4D4D54] border-[#D9D9D9] hover:border-[#25252A]'
              }`}
            >
              {showWholeNeck ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              Braço 0–17
            </button>

            <button
              type="button"
              onClick={() => setShowCagedPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                showCagedPanel
                  ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                  : 'bg-white text-[#4D4D54] border-[#D9D9D9] hover:border-[#7B1E2B]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              CAGED Avançado
            </button>

            <button
              type="button"
              onClick={resetAllFilters}
              title="Restaurar filtros padrão"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-[#F8F7F4] text-[#4D4D54] border border-[#D9D9D9] hover:text-[#7B1E2B] hover:border-[#7B1E2B] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar
            </button>

            <span className="text-xs font-mono-code font-bold px-3 py-2 rounded-xl bg-[#F5E8EA] text-[#7B1E2B] border border-[#E6C7CC]">
              {filteredPositions.length} de {totalCatalogCount} posições
            </span>
          </div>
        </div>

        {/* 12 Roots Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#666672]">
              1. Nota Fundamental (12 Tonalidades)
            </span>
            <span className="text-[11px] text-[#666672] font-medium">
              Inclui enarmonias (C#/Db, F#/Gb, Bb/A#)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedRoot('todos');
                setVisibleLimit(PAGE_SIZE);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                selectedRoot === 'todos'
                  ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                  : 'bg-[#F8F7F4] text-[#4D4D54] border-[#D9D9D9] hover:border-[#7B1E2B]'
              }`}
            >
              Todas
            </button>
            {TWELVE_GUITAR_ROOTS.map((r) => {
              const display = r.preferFlat && r.enharmonic ? `${r.enharmonic}` : r.cipher;
              const isSelected = selectedRoot === r.cipher || selectedRoot === r.enharmonic;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedRoot(r.cipher);
                    setActiveNeckPositionId(null);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                      : 'bg-white text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
                  }`}
                >
                  {display}
                  {r.enharmonic ? (
                    <span className={`ml-1 text-[10px] ${isSelected ? 'text-white/80' : 'text-[#8E8E98]'}`}>
                      /{r.preferFlat ? r.cipher : r.enharmonic}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Groups & 33 Chord Families */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#666672]">
              2. Categoria e Fórmula Harmônica (35 Famílias)
            </span>
            <div className="flex flex-wrap gap-1">
              {GUITAR_CATEGORY_GROUPS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategoryGroup(cat.id);
                    if (
                      cat.id !== 'todas' &&
                      selectedFamily !== 'todas' &&
                      GUITAR_CHORD_FORMULAS[selectedFamily].categoryGroup !== cat.id
                    ) {
                      setSelectedFamily('todas');
                    }
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedCategoryGroup === cat.id
                      ? 'bg-[#25252A] text-white'
                      : 'bg-[#F8F7F4] text-[#4D4D54] hover:text-[#25252A]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedFamily('todas');
                setVisibleLimit(PAGE_SIZE);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                selectedFamily === 'todas'
                  ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                  : 'bg-[#F8F7F4] text-[#4D4D54] border-[#D9D9D9] hover:border-[#7B1E2B]'
              }`}
            >
              Todas ({visibleFamilies.length})
            </button>
            {visibleFamilies.map((fam) => {
              const isSelected = selectedFamily === fam.id;
              return (
                <button
                  key={fam.id}
                  type="button"
                  title={fam.namePt}
                  onClick={() => {
                    setSelectedFamily(fam.id);
                    setActiveNeckPositionId(null);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                      : 'bg-white text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
                  }`}
                >
                  {fam.symbolSuffix || 'Maior'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Granular Neck, CAGED, Voicing, Triad String Group & Diagram Display Filters */}
        <div className="pt-3 border-t border-[#EFEFF2] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Região do Braço
            </label>
            <select
              value={selectedRegion}
              onChange={(e) => {
                setSelectedRegion(e.target.value as GuitarNeckRegion | 'todas');
                setVisibleLimit(PAGE_SIZE);
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              <option value="todas">Todas (0–17)</option>
              <option value="aberta">Aberta (0–4)</option>
              <option value="media">Média (5–9)</option>
              <option value="aguda">Aguda (10–17)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Sistema CAGED
            </label>
            <select
              value={selectedCaged}
              onChange={(e) => {
                setSelectedCaged(e.target.value as GuitarCagedForm | 'todas');
                setVisibleLimit(PAGE_SIZE);
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              <option value="todas">Todas as Formas</option>
              <option value="C">Forma C</option>
              <option value="A">Forma A</option>
              <option value="G">Forma G</option>
              <option value="E">Forma E</option>
              <option value="D">Forma D</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Tipo de Voicing
            </label>
            <select
              value={selectedVoicing}
              onChange={(e) => {
                setSelectedVoicing(e.target.value as GuitarVoicingType | 'todos');
                setVisibleLimit(PAGE_SIZE);
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              <option value="todos">Todos os Voicings</option>
              <option value="open">Abertos</option>
              <option value="barre">Pestanas</option>
              <option value="caged">CAGED Móveis</option>
              <option value="triad">Tríades</option>
              <option value="power">Power Chords</option>
              <option value="drop2">Drop 2</option>
              <option value="drop3">Drop 3</option>
              <option value="shell">Shell Voicings</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Grupo de Cordas
            </label>
            <select
              value={selectedStringGroup}
              onChange={(e) => {
                setSelectedStringGroup(e.target.value as GuitarStringGroup | 'todos');
                setVisibleLimit(PAGE_SIZE);
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              <option value="todos">Todos os Grupos</option>
              <option value="1-2-3">Cordas 1-2-3 (Agudas)</option>
              <option value="2-3-4">Cordas 2-3-4 (Centrais)</option>
              <option value="3-4-5">Cordas 3-4-5 (Médias)</option>
              <option value="4-5-6">Cordas 4-5-6 (Graves)</option>
              <option value="full">Acordes Cheios (5–6)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Dificuldade
            </label>
            <select
              value={selectedDifficulty}
              onChange={(e) => {
                setSelectedDifficulty(e.target.value as GuitarDifficulty | 'todas');
                setVisibleLimit(PAGE_SIZE);
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
            >
              <option value="todas">Todos os Níveis</option>
              <option value="iniciante">Iniciante</option>
              <option value="intermediario">Intermediário</option>
              <option value="avancado">Avançado</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono-code font-bold uppercase text-[#666672] mb-1">
              Exibir nos Pontos
            </label>
            <div className="grid grid-cols-3 rounded-xl bg-[#F8F7F4] p-0.5 border border-[#D9D9D9]">
              {(
                [
                  { id: 'fingers', label: 'Dedos' },
                  { id: 'notes', label: 'Notas' },
                  { id: 'intervals', label: 'Graus' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setLabelMode(mode.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    labelMode === mode.id
                      ? 'bg-[#25252A] text-white'
                      : 'text-[#4D4D54] hover:text-[#25252A]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Harmonic Construction Explanation Card */}
      <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="p-1.5 rounded-lg bg-[#F5E8EA] text-[#7B1E2B]">
              <Music2 className="w-4 h-4" />
            </span>
            <h3 className="text-base sm:text-lg font-black text-[#25252A]">
              {activeTheoryContext.symbol} — {activeTheoryContext.rootDef.pt}{' '}
              {activeTheoryContext.formula.namePt}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-[#4D4D54] font-medium leading-relaxed">
            {activeTheoryContext.formula.explanation}
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0 bg-[#F8F7F4] px-4 py-3 rounded-xl border border-[#E5E5EA]">
          <div>
            <span className="block text-[10px] font-mono-code font-bold uppercase text-[#666672]">
              Fórmula
            </span>
            <span className="text-sm font-mono-code font-black text-[#7B1E2B]">
              {activeTheoryContext.formula.intervalLabels.join(' - ')}
            </span>
          </div>
          <div className="h-7 w-px bg-[#D9D9D9]" />
          <div>
            <span className="block text-[10px] font-mono-code font-bold uppercase text-[#666672]">
              Notas Reais
            </span>
            <span className="text-sm font-mono-code font-black text-[#25252A]">
              {activeTheoryContext.spelled.notes.join(' · ')}
            </span>
          </div>
        </div>
      </div>

      {/* Whole-Neck View (0..17 frets + Note Explorer) */}
      {showWholeNeck && (
        <GuitarWholeNeckView
          root={activeTheoryContext.rootDef.cipher}
          formula={activeTheoryContext.formula}
          tuningId={tuningId}
          activePosition={activePosition}
          onSelectChordTarget={(targetRoot, targetFamily, targetPosId) => {
            setSearchTerm('');
            setSelectedRoot(targetRoot);
            setSelectedCategoryGroup('todas');
            setSelectedFamily(targetFamily);
            setSelectedRegion('todas');
            setSelectedCaged('todas');
            setSelectedVoicing('todos');
            setSelectedStringGroup('todos');
            setSelectedDifficulty('todas');
            setActiveNeckPositionId(targetPosId || null);
            setVisibleLimit(PAGE_SIZE);
          }}
        />
      )}

      {/* CAGED Avançado Panel (5 Connected Forms across neck) */}
      {showCagedPanel && advancedCagedMap.length > 0 && (
        <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                Sistema CAGED Avançado · Mapeamento em 5 Formas Interligadas
              </span>
              <h4 className="text-base font-black text-[#25252A]">
                Ciclo C → A → G → E → D para {activeTheoryContext.symbol}
              </h4>
            </div>
            <span className="text-xs text-[#666672] font-medium">
              Clique em uma forma para destacar no braço ou aplicar progressão na região
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {advancedCagedMap.map((card) => (
              <div
                key={`caged-card-${card.form}-${card.position.id}`}
                className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#E5E5EA] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="px-2 py-0.5 rounded-md bg-[#7B1E2B] text-white text-xs font-black">
                      Forma {card.form}
                    </span>
                    <span className="text-[11px] font-mono-code font-bold text-[#4D4D54]">
                      {card.fretSpanLabel}
                    </span>
                  </div>
                  <div className="text-xs font-black text-[#25252A]">
                    {card.position.symbol} · {card.regionLabel}
                  </div>
                  <div className="text-[11px] text-[#666672] font-medium">
                    Tônica na {card.rootStrings.join('ª e ')}ª corda · Liga{' '}
                    <strong className="text-[#25252A]">{card.prevForm}</strong> ↔{' '}
                    <strong className="text-[#25252A]">{card.nextForm}</strong>
                  </div>
                  <p className="text-[11px] text-[#4D4D54] leading-snug">
                    {card.connectionExplanation}
                  </p>
                  {card.progressionChords.length >= 2 && (
                    <div className="text-[10px] font-mono-code font-bold text-[#7B1E2B] bg-white px-2 py-1 rounded border border-[#E6C7CC]">
                      Cadência local: {card.progressionChords.map((p) => p.symbol).join(' → ')}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const freqs = card.position.stringNotes.map((s) => s.frequencyHz);
                      audioEngine.playChord(freqs, false, 28, 'guitar');
                    }}
                    className="px-2 py-1 rounded-lg bg-white border border-[#D9D9D9] text-[11px] font-bold text-[#25252A] hover:border-[#7B1E2B] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3 text-[#7B1E2B]" />
                    Ouvir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNeckPositionId(card.position.id);
                      if (!showWholeNeck) setShowWholeNeck(true);
                    }}
                    className="px-2 py-1 rounded-lg bg-[#25252A] text-white text-[11px] font-bold cursor-pointer"
                  >
                    No Braço
                  </button>
                  {onPracticePosition && (
                    <button
                      type="button"
                      onClick={() => onPracticePosition(card.position)}
                      className="flex-1 px-2 py-1 rounded-lg bg-[#7B1E2B] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Target className="w-3 h-3" />
                      Praticar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results Grid */}
      {displayedPositions.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[#666672] font-medium px-1">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#7B1E2B]" />
              Exibindo {displayedPositions.length} de {filteredPositions.length} digitações validadas
            </span>
            <span>Clique em qualquer nota do diagrama para ouvir o timbre isolado</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {displayedPositions.map((pos) => (
              <GuitarChordDiagram
                key={pos.id}
                position={pos}
                labelMode={labelMode}
                isActiveOnNeck={activePosition?.id === pos.id}
                onSelectForNeck={(p) => {
                  setActiveNeckPositionId(p.id);
                  if (!showWholeNeck) setShowWholeNeck(true);
                }}
                onPracticePosition={onPracticePosition}
              />
            ))}
          </div>

          {visibleLimit < filteredPositions.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                className="px-6 py-2.5 rounded-xl bg-white border border-[#D9D9D9] text-sm font-bold text-[#25252A] hover:border-[#7B1E2B] hover:text-[#7B1E2B] transition-colors shadow-xs cursor-pointer"
              >
                Carregar mais posições ({filteredPositions.length - visibleLimit} restantes)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="py-12 text-center bg-white border border-[#D9D9D9] rounded-3xl space-y-2.5">
          <Sparkles className="w-8 h-8 text-[#666672] mx-auto opacity-50" />
          <h4 className="text-base font-bold text-[#25252A]">
            Nenhuma digitação encontrada para essa combinação
          </h4>
          <p className="text-xs text-[#666672] max-w-md mx-auto">
            Algumas combinações (como tríades em grupos de cordas específicos ou formas CAGED específicas) aplicam-se apenas a determinadas famílias.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold hover:bg-[#641722] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Filtros
          </button>
        </div>
      )}
    </div>
  );
};
