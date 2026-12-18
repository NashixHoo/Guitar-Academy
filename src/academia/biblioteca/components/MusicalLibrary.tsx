import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { InstrumentId, OFFICIAL_INSTRUMENTS_META } from '../types/instrumentTypes';
import { ChordShapeData } from '../types/chordTypes';
import { RhythmPattern } from '../types/rhythmTypes';
import { GuitarChordPosition } from '../instruments/guitarra/guitarTypes';
import type { GuitarLibraryTarget } from './GuitarLibraryView';
import { InstrumentLibrarySelector } from './InstrumentLibrarySelector';
import { ChordDiagram } from './ChordDiagram';
import { RhythmDiagram } from './RhythmDiagram';

import { VIOLAO_CHORDS_LIBRARY } from '../instruments/violao/violaoLibrary';
import {
  BASS_CHORDS_LIBRARY,
  BASS_LINES_LIBRARY,
  BassLibraryLineItem,
} from '../instruments/baixo/bassLibrary';
import {
  buildKeyboardDynamicCatalog,
  KEYBOARD_STUDIES_LIBRARY,
  KeyboardChordData,
  KeyboardStudyUnit,
} from '../instruments/teclado/keyboardLibrary';
import { DRUMS_RHYTHMS_LIBRARY } from '../instruments/bateria/drumsLibrary';

import {
  InteractiveDrumGridCanvas,
  InteractiveFretboardCanvas,
  InteractivePianoCanvas,
} from '../../music-engine/components/MusicEngineVisualizers';
import {
  buildPracticeItemFromDrumUnit,
  buildPracticeItemFromKeyboardVoicing,
  sendItemToPracticeQueue,
  toggleFavoriteItem,
} from '../../music-engine/integration/practiceIntegration';
import {
  playChordForInstrument,
  playNoteSequenceWithTempo,
  stopMusicEnginePlayback,
} from '../../music-engine/audio/musicEngineAudio';
import {
  buildStyleProgressionInKey,
  getStyleDifficultyLevel,
  MUSICAL_STYLES_CATALOG,
} from '../../music-engine/styles/stylesCatalog';
import { VIOLAO_TUNINGS } from '../../music-engine/instruments/violao/violaoEngine';
import { BASS_TUNINGS, BassTuningId } from '../../music-engine/instruments/baixo/baixoEngine';
import {
  KEYBOARD_RANGE_PRESETS,
  KeyboardRangePreset,
} from '../../music-engine/instruments/teclado/tecladoEngine';
import { buildValidatedStringNotes } from '../../music-engine/validation/musicalValidator';
import { getSemitoneIndex, noteToMidi, midiToMusicNote } from '../../music-engine/core/notes/noteTheory';
import {
  MusicChordQualityId,
  SkillLevelId,
  ValidatedFretboardChord,
} from '../../music-engine/types';
import { storageService } from '../../../services/storageService';
import type { UserProgress } from '../../../types';

import {
  BookOpen,
  Check,
  ChevronDown,
  Layers,
  ListPlus,
  Music2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';

const GuitarLibraryView = lazy(() =>
  import('./GuitarLibraryView').then((mod) => ({ default: mod.GuitarLibraryView }))
);

const MusicEngineWorkbench = lazy(() =>
  import('../../music-engine/components/MusicEngineWorkbench').then((mod) => ({
    default: mod.MusicEngineWorkbench,
  }))
);

const PAGE_SIZE = 24;

const TWELVE_ROOT_FILTERS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const VIOLAO_CATEGORY_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'maior', label: 'Maiores' },
  { id: 'menor', label: 'Menores' },
  { id: 'pestana', label: 'Pestanas' },
  { id: 'triade', label: 'Tríades' },
  { id: 'inversao', label: 'Inversões' },
  { id: 'sexta', label: 'Sextas & 6/9' },
  { id: 'setimas', label: 'Sétimas & Maj7' },
  { id: 'sus_alt', label: 'Sus / Dim / Aug' },
  { id: 'extensoes', label: 'Extensões & Drop 2' },
];

const BASS_CHORD_CATEGORIES = [
  { id: 'todos', label: 'Todos' },
  { id: 'maior', label: 'Maiores' },
  { id: 'menor', label: 'Menores' },
  { id: 'power', label: 'Power / Oitavas' },
  { id: 'setimas', label: 'Sétimas & Maj7' },
  { id: 'inversao', label: 'Inversões' },
  { id: 'sus_alt', label: 'Sus / Dim / Aug' },
];

const BASS_LINE_CATEGORIES = [
  { id: 'todos', label: 'Todas as Linhas' },
  { id: 'walking', label: 'Walking Bass' },
  { id: 'slap', label: 'Slap & Pop' },
  { id: 'groove', label: 'Grooves' },
  { id: 'arpejo', label: 'Arpejos' },
  { id: 'passagem', label: 'Passagens & Slides' },
  { id: 'ghost_notes', label: 'Ghost Notes' },
];

const KEYBOARD_CHORD_CATEGORIES = [
  { id: 'todos', label: 'Todos' },
  { id: 'maior', label: 'Maiores' },
  { id: 'menor', label: 'Menores' },
  { id: 'sexta', label: 'Sextas & 6/9' },
  { id: 'setima', label: 'Sétimas & Maj7' },
  { id: 'extensoes', label: 'Extensões (9/11/13)' },
  { id: 'sus_alt', label: 'Sus / Dim / Aug' },
];

const KEYBOARD_STUDY_CATEGORIES = [
  { id: 'todos', label: 'Todos os Estudos' },
  { id: 'escala', label: 'Escalas' },
  { id: 'arpejo', label: 'Arpejos (2 Oitavas)' },
  { id: 'campo_harmonico', label: 'Campos Harmônicos' },
  { id: 'acompanhamento', label: 'Acompanhamentos' },
];

const DRUM_CATEGORY_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'rudimento', label: 'Rudimentos' },
  { id: 'groove', label: 'Grooves' },
  { id: 'virada', label: 'Viradas' },
  { id: 'coordenacao', label: 'Coordenação' },
  { id: 'polirritmia', label: 'Polirritmia & Ímpares' },
  { id: 'solo', label: 'Solos' },
];

const DRUM_METER_FILTERS = ['todos', '4/4', '2/4', '3/4', '6/8', '5/4', '7/8'] as const;

interface MusicalLibraryProps {
  initialInstrument?: InstrumentId;
  initialGuitarTarget?: GuitarLibraryTarget | null;
  onPracticeGuitarPosition?: (position: GuitarChordPosition) => void;
  onReturnToPractice?: () => void;
  showReturnToPractice?: boolean;
  progress?: UserProgress;
  onUpdateProgress?: (next: UserProgress) => void;
  onToggleFavoriteChord?: (chordId: string) => void;
}

function toBassTuningStrings(tuningId?: string): string[] {
  const key = (tuningId as BassTuningId) || 'standard-4';
  return BASS_TUNINGS[key]?.strings || BASS_TUNINGS['standard-4'].strings;
}

function buildValidatedChordForBassCard(chord: ChordShapeData): ValidatedFretboardChord {
  const tuningId = (chord.tuningId as BassTuningId) || (chord.frets.length === 5 ? 'standard-5' : 'standard-4');
  const tuningStrings = toBassTuningStrings(tuningId);
  const qualityId = (chord.harmonicFamily as MusicChordQualityId) || 'major';
  const stringNotes = buildValidatedStringNotes(chord.frets, chord.fingers, tuningStrings, chord.root);
  return {
    id: chord.id,
    instrument: 'baixo',
    symbol: chord.symbol,
    namePt: chord.namePt,
    root: chord.root,
    qualityId,
    tuningId,
    frets: chord.frets,
    fingers: chord.fingers,
    baseFret: chord.baseFret ?? 1,
    voicingTag: (chord.voicingTag as ValidatedFretboardChord['voicingTag']) || 'triade',
    region: chord.region || 'aberta',
    inversion: chord.inversionLabel || 'Fundamental',
    bassNote: chord.bassNote || chord.root,
    notesTheoretical: chord.notes,
    notesPlayed: stringNotes.map((s) => s.note),
    stringNotes,
    isValid: true,
    validationErrors: [],
    tips: chord.tips || '',
  };
}

function buildBassLineHighlightedNotes(
  item: BassLibraryLineItem
): { notes: ReturnType<typeof buildValidatedStringNotes>; tuningStrings: string[] } {
  const tuningStrings = toBassTuningStrings(item.pattern.tuningId);
  const preferFlats = item.key.includes('b') || item.key === 'F';
  const rootSemi = getSemitoneIndex(item.key);
  const mapped = item.pattern.notes.map((st) => {
    const tuningIdx = tuningStrings.length - st.stringNumber;
    const openMidi = noteToMidi(tuningStrings[tuningIdx] || tuningStrings[0]);
    const midi = openMidi + st.fret;
    const resolved = midiToMusicNote(midi, preferFlats);
    return {
      stringIndex: tuningIdx,
      stringNumber: st.stringNumber,
      fret: st.fret,
      note: st.note,
      notePt: resolved.namePt,
      octave: resolved.octave ?? 2,
      midi,
      frequencyHz: st.frequencyHz,
      isRoot: getSemitoneIndex(st.note) === rootSemi,
      intervalFromRoot: st.articulation !== 'normal' ? st.articulation : undefined,
    };
  });
  return { notes: mapped, tuningStrings };
}

export const MusicalLibrary: React.FC<MusicalLibraryProps> = ({
  initialInstrument = 'violao',
  initialGuitarTarget = null,
  onPracticeGuitarPosition,
  onReturnToPractice,
  showReturnToPractice = false,
  progress: externalProgress,
  onUpdateProgress,
  onToggleFavoriteChord,
}) => {
  const [internalProgress, setInternalProgress] = useState<UserProgress>(() =>
    externalProgress || storageService.loadProgress()
  );
  const activeProgress = externalProgress || internalProgress;

  const commitProgress = (next: UserProgress) => {
    setInternalProgress(next);
    onUpdateProgress?.(next);
  };

  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentId>(
    initialGuitarTarget ? 'guitarra' : initialInstrument
  );
  const [libraryViewMode, setLibraryViewMode] = useState<'catalog' | 'motor'>('catalog');

  // Shared filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRoot, setSelectedRoot] = useState<string>('todos');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedStyleId, setSelectedStyleId] = useState<string>('todos');
  const [selectedLevel, setSelectedLevel] = useState<'todos' | SkillLevelId>('todos');
  const [selectedRegion, setSelectedRegion] = useState<'todas' | 'aberta' | 'media' | 'aguda'>('todas');
  const [bassSubTab, setBassSubTab] = useState<'chords' | 'lines'>('chords');
  const [bassTuningFilter, setBassTuningFilter] = useState<'todos' | BassTuningId>('todos');
  const [kbSubTab, setKbSubTab] = useState<'chords' | 'studies'>('chords');
  const [kbRange, setKbRange] = useState<KeyboardRangePreset>('61');
  const [drumMeterFilter, setDrumMeterFilter] = useState<string>('todos');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Per-card interactive selections
  const [selectedKbVoicingIndex, setSelectedKbVoicingIndex] = useState<Record<string, number>>({});
  const [expandedDrumGridId, setExpandedDrumGridId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialGuitarTarget) {
      setSelectedInstrument('guitarra');
    } else if (initialInstrument) {
      setSelectedInstrument(initialInstrument);
    }
  }, [initialInstrument, initialGuitarTarget]);

  useEffect(() => {
    stopMusicEnginePlayback();
  }, [selectedInstrument, libraryViewMode, bassSubTab, kbSubTab]);

  useEffect(() => {
    return () => {
      stopMusicEnginePlayback();
    };
  }, []);

  const showFeedback = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedRoot('todos');
    setSelectedCategory('todos');
    setSelectedStyleId('todos');
    setSelectedLevel('todos');
    setSelectedRegion('todas');
    setBassTuningFilter('todos');
    setDrumMeterFilter('todos');
    setVisibleCount(PAGE_SIZE);
  };

  // Dynamic keyboard chords computed for chosen key range preset (37/49/61/76/88)
  const keyboardChordsForRange = useMemo(
    () => buildKeyboardDynamicCatalog(kbRange),
    [kbRange]
  );

  // Favorite & Queue lookups
  const favoriteSet = useMemo(() => {
    const ids = new Set<string>(activeProgress.favoriteChords || []);
    (activeProgress.musicEnginePractice?.favorites || []).forEach((f) => ids.add(f.id));
    return ids;
  }, [activeProgress]);

  const queueIds = useMemo(
    () => new Set((activeProgress.musicEnginePractice?.sequenceQueue || []).map((s) => s.id)),
    [activeProgress]
  );

  const selectedStyleObj = useMemo(
    () => MUSICAL_STYLES_CATALOG.find((s) => s.id === selectedStyleId) || null,
    [selectedStyleId]
  );

  const activeStyleRoot = selectedRoot === 'todos' ? 'C' : selectedRoot;
  const activeStyleProgression = useMemo(() => {
    if (!selectedStyleObj) return [];
    return buildStyleProgressionInKey(selectedStyleObj.id, activeStyleRoot);
  }, [selectedStyleObj, activeStyleRoot]);

  // Compute filtered list + total catalog count for current instrument & sub-tab
  const { totalCatalogCount, filteredItems } = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    if (selectedInstrument === 'violao') {
      const filtered = VIOLAO_CHORDS_LIBRARY.filter((chord) => {
        if (selectedRoot !== 'todos' && getSemitoneIndex(chord.root) !== getSemitoneIndex(selectedRoot)) {
          return false;
        }
        if (selectedRegion !== 'todas' && chord.region !== selectedRegion) return false;
        if (selectedLevel !== 'todos' && chord.level !== selectedLevel) return false;
        if (selectedStyleId !== 'todos' && !(chord.styles || []).includes(selectedStyleId)) return false;

        if (selectedCategory !== 'todos') {
          if (selectedCategory === 'setimas') {
            if (!['setima', 'maj7', 'm7', 'm7b5'].includes(chord.category)) return false;
          } else if (selectedCategory === 'sus_alt') {
            if (!['sus', 'dim', 'aug'].includes(chord.category)) return false;
          } else if (selectedCategory === 'extensoes') {
            if (!['extensoes', 'add9'].includes(chord.category) && chord.voicingTag !== 'drop2') return false;
          } else if (chord.category !== selectedCategory) {
            return false;
          }
        }

        if (q) {
          const hay = `${chord.symbol} ${chord.namePt} ${chord.notes.join(' ')} ${chord.cagedForm || ''} ${chord.inversionLabel || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return { totalCatalogCount: VIOLAO_CHORDS_LIBRARY.length, filteredItems: filtered };
    }

    if (selectedInstrument === 'baixo') {
      if (bassSubTab === 'chords') {
        const filtered = BASS_CHORDS_LIBRARY.filter((chord) => {
          if (selectedRoot !== 'todos' && getSemitoneIndex(chord.root) !== getSemitoneIndex(selectedRoot)) {
            return false;
          }
          if (bassTuningFilter !== 'todos' && chord.tuningId !== bassTuningFilter) return false;
          if (selectedLevel !== 'todos' && chord.level !== selectedLevel) return false;
          if (selectedStyleId !== 'todos' && !(chord.styles || []).includes(selectedStyleId)) return false;
          if (selectedCategory !== 'todos') {
            if (selectedCategory === 'setimas') {
              if (!['setima', 'maj7', 'm7', 'm7b5'].includes(chord.category)) return false;
            } else if (selectedCategory === 'sus_alt') {
              if (!['sus', 'dim', 'aug'].includes(chord.category)) return false;
            } else if (chord.category !== selectedCategory) {
              return false;
            }
          }
          if (q) {
            const hay = `${chord.symbol} ${chord.namePt} ${chord.notes.join(' ')} ${chord.tuningId || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { totalCatalogCount: BASS_CHORDS_LIBRARY.length, filteredItems: filtered };
      }

      const filteredLines = BASS_LINES_LIBRARY.filter((line) => {
        if (selectedRoot !== 'todos' && getSemitoneIndex(line.key) !== getSemitoneIndex(selectedRoot)) {
          return false;
        }
        if (bassTuningFilter !== 'todos' && line.pattern.tuningId !== bassTuningFilter) return false;
        if (selectedLevel !== 'todos' && line.level !== selectedLevel) return false;
        if (selectedStyleId !== 'todos' && line.styleId !== selectedStyleId) return false;
        if (selectedCategory !== 'todos' && line.category !== selectedCategory) return false;
        if (q) {
          const hay = `${line.pattern.title} ${line.styleName} ${line.pattern.chordProgression.join(' ')} ${line.tips}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return { totalCatalogCount: BASS_LINES_LIBRARY.length, filteredItems: filteredLines };
    }

    if (selectedInstrument === 'teclado') {
      if (kbSubTab === 'chords') {
        const filtered = keyboardChordsForRange.filter((item) => {
          if (selectedRoot !== 'todos' && getSemitoneIndex(item.root) !== getSemitoneIndex(selectedRoot)) {
            return false;
          }
          if (selectedLevel !== 'todos' && item.level !== selectedLevel) return false;
          if (selectedStyleId !== 'todos' && !(item.styles || []).includes(selectedStyleId)) return false;
          if (selectedCategory !== 'todos') {
            if (selectedCategory === 'sus_alt') {
              if (!['sus', 'dim', 'aug'].includes(item.category)) return false;
            } else if (item.category !== selectedCategory) {
              return false;
            }
          }
          if (q) {
            const hay = `${item.symbol} ${item.namePt} ${item.notes.join(' ')}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { totalCatalogCount: keyboardChordsForRange.length, filteredItems: filtered };
      }

      const filteredStudies = KEYBOARD_STUDIES_LIBRARY.filter((st) => {
        if (selectedRoot !== 'todos' && getSemitoneIndex(st.key) !== getSemitoneIndex(selectedRoot)) {
          return false;
        }
        if (selectedLevel !== 'todos' && st.level !== selectedLevel) return false;
        if (selectedStyleId !== 'todos' && st.styleId && st.styleId !== selectedStyleId) return false;
        if (selectedStyleId !== 'todos' && !st.styleId && st.kind === 'acompanhamento') return false;
        if (selectedCategory !== 'todos' && st.kind !== selectedCategory) return false;
        if (q) {
          const hay = `${st.title} ${st.summary} ${st.notesWithOctave.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return { totalCatalogCount: KEYBOARD_STUDIES_LIBRARY.length, filteredItems: filteredStudies };
    }

    if (selectedInstrument === 'bateria') {
      const filteredDrums = DRUMS_RHYTHMS_LIBRARY.filter((r) => {
        if (selectedCategory !== 'todos' && r.category !== selectedCategory) return false;
        if (drumMeterFilter !== 'todos' && r.timeSignature !== drumMeterFilter) return false;
        if (selectedLevel !== 'todos' && r.level !== selectedLevel) return false;
        if (selectedStyleId !== 'todos' && r.styleId !== selectedStyleId) return false;
        if (q) {
          const hay = `${r.name} ${r.genre} ${r.timeSignature} ${r.description} ${(r.rudimentSticking || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return { totalCatalogCount: DRUMS_RHYTHMS_LIBRARY.length, filteredItems: filteredDrums };
    }

    return { totalCatalogCount: 0, filteredItems: [] };
  }, [
    selectedInstrument,
    searchTerm,
    selectedRoot,
    selectedRegion,
    selectedLevel,
    selectedStyleId,
    selectedCategory,
    bassSubTab,
    bassTuningFilter,
    kbSubTab,
    keyboardChordsForRange,
    drumMeterFilter,
  ]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  // Action handlers for Practice Queue & Favorites
  const handleAddViolaoChordToPractice = (chord: ChordShapeData) => {
    const stringNotes = buildValidatedStringNotes(
      chord.frets,
      chord.fingers,
      VIOLAO_TUNINGS.standard.strings,
      chord.root
    );
    const next = sendItemToPracticeQueue({
      id: `me-chord-violao-${chord.id}`,
      kind: 'chord',
      instrument: 'violao',
      title: `${chord.symbol} — ${chord.namePt}`,
      key: chord.root,
      bpm: 84,
      payloadSummary: `${chord.inversionLabel || 'Fundamental'} · Região ${chord.region || 'aberta'} · Notas: ${chord.notes.join(' - ')}`,
      tablatureOrNotation: chord.frets.map((f, i) => `${6 - i}ª:${f === -1 ? 'x' : f}`).join(' '),
      frequenciesHz: stringNotes.map((n) => n.frequencyHz),
      createdAt: new Date().toISOString(),
    });
    commitProgress(next);
    showFeedback(`${chord.symbol} adicionado à Fila de Prática.`);
  };

  const handleToggleFav = (
    id: string,
    title: string,
    instrument: InstrumentId,
    key: string,
    subKind: 'chord' | 'scale' | 'phrase_solo' | 'groove_rudiment' | 'style',
    summary?: string
  ) => {
    if (subKind === 'chord' && onToggleFavoriteChord) {
      onToggleFavoriteChord(id);
    }
    const next = toggleFavoriteItem({
      id,
      instrument,
      kind: subKind,
      title,
      key,
      summary: summary || `${title} (${instrument})`,
      createdAt: new Date().toISOString(),
    });
    commitProgress(next);
    showFeedback(favoriteSet.has(id) ? `${title} removido dos favoritos.` : `${title} salvo nos favoritos.`);
  };

  const meta = OFFICIAL_INSTRUMENTS_META[selectedInstrument];
  const practiceQueueCount = (activeProgress.musicEnginePractice?.sequenceQueue || []).length;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#F5E8EA] text-[#7B1E2B] shrink-0">
              <BookOpen className="w-6 h-6" />
            </span>
            <div>
              <span className="text-xs font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B] block">
                Biblioteca Musical Multinstrumentista
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-[#25252A]">
                Acervos Oficiais do Conservatório
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono-code font-bold text-[#4D4D54] tabular-nums px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9]">
              Fila de Prática: {practiceQueueCount}
            </span>
            <div className="flex items-center gap-1 bg-[#F8F7F4] p-1 rounded-xl border border-[#D9D9D9]">
              <button
                type="button"
                onClick={() => setLibraryViewMode('catalog')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  libraryViewMode === 'catalog'
                    ? 'bg-[#25252A] text-white'
                    : 'text-[#4D4D54] hover:text-[#25252A]'
                }`}
              >
                Acervos por Instrumento
              </button>
              <button
                type="button"
                onClick={() => setLibraryViewMode('motor')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  libraryViewMode === 'motor'
                    ? 'bg-[#7B1E2B] text-white'
                    : 'text-[#4D4D54] hover:text-[#25252A]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Motor Musical Completo</span>
              </button>
            </div>
          </div>
        </div>

        <p className="text-sm text-[#4D4D54] max-w-3xl font-medium leading-relaxed">
          Catálogos completos integrados aos motores musicais: Violão (12 tonalidades, CAGED, tríades por cordas, inversões e Drop 2), Guitarra (braço completo 0–17), Contrabaixo (4 e 5 cordas, arpejos, walking e slap), Teclado/Piano (extensões 37–88, inversões, Shell, Drop 2 e estudos) e Bateria (rudimentos, grooves, viradas, coordenação e polirritmia).
        </p>

        {/* Instrument Selector */}
        {libraryViewMode === 'catalog' && (
          <div className="pt-1">
            <InstrumentLibrarySelector
              selectedInstrument={selectedInstrument}
              onSelectInstrument={(inst) => {
                setSelectedInstrument(inst);
                resetFilters();
              }}
            />
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {toastMsg && (
        <div className="bg-[#25252A] text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setLibraryViewMode('motor')}
            className="text-xs underline hover:text-emerald-300 whitespace-nowrap cursor-pointer"
          >
            Abrir Fila de Prática
          </button>
        </div>
      )}

      {libraryViewMode === 'motor' ? (
        <Suspense
          fallback={
            <div className="bg-white border border-[#D9D9D9] rounded-2xl p-8 text-center text-sm font-semibold text-[#666672]">
              Carregando Motor Musical Multinstrumentista...
            </div>
          }
        >
          <MusicEngineWorkbench
            initialInstrument={selectedInstrument}
            progress={activeProgress}
            onUpdateProgress={commitProgress}
          />
        </Suspense>
      ) : selectedInstrument === 'guitarra' ? (
        <div className="space-y-5">
          {/* Quick 20-Style Harmony Strip for Guitarra without altering GuitarLibraryView */}
          <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-[#25252A]">
                  Guia Rápido de Estilos Musicais na Guitarra (20 Estilos)
                </h3>
                <p className="text-xs text-[#666672]">
                  Selecione um estilo para visualizar progressões transpostas e orientações de voicing antes ou durante sua exploração do braço.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedStyleId}
                  onChange={(e) => setSelectedStyleId(e.target.value)}
                  aria-label="Estilo musical na guitarra"
                  className="px-3 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
                >
                  <option value="todos">Todos os 20 Estilos</option>
                  {MUSICAL_STYLES_CATALOG.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.namePt} ({st.typicalBpmRange[0]}–{st.typicalBpmRange[1]} BPM)
                    </option>
                  ))}
                </select>
                <select
                  value={selectedRoot === 'todos' ? 'C' : selectedRoot}
                  onChange={(e) => setSelectedRoot(e.target.value)}
                  aria-label="Tonalidade da progressão"
                  className="px-2.5 py-2 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
                >
                  {TWELVE_ROOT_FILTERS.map((r) => (
                    <option key={r} value={r}>Tom: {r}</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedStyleObj && (
              <div className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl p-3.5 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#25252A]">
                  <span>
                    {selectedStyleObj.namePt} · {selectedStyleObj.typicalTimeSignatures.join('/')} · {selectedStyleObj.typicalBpmRange[0]}–{selectedStyleObj.typicalBpmRange[1]} BPM · Nível {getStyleDifficultyLevel(selectedStyleObj)}
                  </span>
                  <span className="font-mono-code text-[#7B1E2B]">
                    Progressão em {activeStyleRoot}: {activeStyleProgression.join(' → ')}
                  </span>
                </div>
                <p className="text-[#4D4D54]">
                  <strong>Foco Guitarra:</strong> {selectedStyleObj.instrumentApplications.guitarra.focus} — {selectedStyleObj.instrumentApplications.guitarra.voicingOrGrooveHint}
                </p>
              </div>
            )}
          </div>

          <Suspense
            fallback={
              <div className="bg-white border border-[#D9D9D9] rounded-2xl p-8 text-center text-sm font-semibold text-[#666672]">
                Carregando motor harmônico de guitarra (0–17 casas)...
              </div>
            }
          >
            <GuitarLibraryView
              initialTarget={initialGuitarTarget}
              onPracticePosition={onPracticeGuitarPosition}
              onReturnToPractice={onReturnToPractice}
              showReturnToPractice={showReturnToPractice}
            />
          </Suspense>
        </div>
      ) : (
        <>
          {/* Instrument Header & Filters Bar */}
          <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#25252A]">
                  Acervo de {meta.namePlural}
                </h2>
                <p className="text-xs text-[#666672] font-medium">{meta.description}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono-code font-bold tabular-nums px-3 py-1.5 rounded-xl bg-[#F8F7F4] text-[#7B1E2B] border border-[#D9D9D9]">
                  Exibindo {visibleItems.length} de {filteredItems.length} (Acervo: {totalCatalogCount})
                </span>
                {(searchTerm || selectedRoot !== 'todos' || selectedCategory !== 'todos' || selectedStyleId !== 'todos' || selectedLevel !== 'todos' || selectedRegion !== 'todas' || bassTuningFilter !== 'todos' || drumMeterFilter !== 'todos') && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-3 py-1.5 rounded-xl border border-[#D9D9D9] bg-white hover:bg-[#F8F7F4] text-xs font-bold text-[#4D4D54] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Limpar Filtros</span>
                  </button>
                )}
              </div>
            </div>

            {/* Sub-Tabs for Contrabaixo & Teclado */}
            {selectedInstrument === 'baixo' && (
              <div className="flex flex-wrap items-center gap-2 border-b border-[#ECEAE4] pb-3">
                <button
                  type="button"
                  onClick={() => {
                    setBassSubTab('chords');
                    setSelectedCategory('todos');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    bassSubTab === 'chords'
                      ? 'bg-[#7B1E2B] text-white'
                      : 'bg-[#F8F7F4] text-[#4D4D54] hover:text-[#25252A]'
                  }`}
                >
                  Acordes & Arpejos ({BASS_CHORDS_LIBRARY.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBassSubTab('lines');
                    setSelectedCategory('todos');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    bassSubTab === 'lines'
                      ? 'bg-[#7B1E2B] text-white'
                      : 'bg-[#F8F7F4] text-[#4D4D54] hover:text-[#25252A]'
                  }`}
                >
                  Linhas, Walking, Slap & 20 Estilos ({BASS_LINES_LIBRARY.length})
                </button>
              </div>
            )}

            {selectedInstrument === 'teclado' && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKbSubTab('chords');
                      setSelectedCategory('todos');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                      kbSubTab === 'chords'
                        ? 'bg-[#7B1E2B] text-white'
                        : 'bg-[#F8F7F4] text-[#4D4D54] hover:text-[#25252A]'
                    }`}
                  >
                    Acordes, Inversões, Shell & Drop 2 ({keyboardChordsForRange.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKbSubTab('studies');
                      setSelectedCategory('todos');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                      kbSubTab === 'studies'
                        ? 'bg-[#7B1E2B] text-white'
                        : 'bg-[#F8F7F4] text-[#4D4D54] hover:text-[#25252A]'
                    }`}
                  >
                    Escalas, Arpejos, Campos & Estilos ({KEYBOARD_STUDIES_LIBRARY.length})
                  </button>
                </div>

                {/* Keyboard Range Presets (37, 49, 61, 76, 88) */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#666672] whitespace-nowrap">Extensão:</span>
                  {(['37', '49', '61', '76', '88'] as KeyboardRangePreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setKbRange(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono-code font-bold tabular-nums transition whitespace-nowrap cursor-pointer ${
                        kbRange === preset
                          ? 'bg-[#25252A] text-white'
                          : 'bg-[#F8F7F4] border border-[#D9D9D9] text-[#4D4D54]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Primary Filter Row: Search + Style + Level + Instrument-Specific Select */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#666672] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder={
                    selectedInstrument === 'bateria'
                      ? 'Buscar rudimento, groove, 5/4...'
                      : 'Buscar cifra, nota, inversão ou estilo...'
                  }
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-medium text-[#25252A] focus:outline-none focus:border-[#7B1E2B]"
                />
              </div>

              <select
                value={selectedStyleId}
                onChange={(e) => {
                  setSelectedStyleId(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="Filtrar por estilo musical"
                className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
              >
                <option value="todos">Todos os 20 Estilos Musicais</option>
                {MUSICAL_STYLES_CATALOG.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.namePt}
                  </option>
                ))}
              </select>

              <select
                value={selectedLevel}
                onChange={(e) => {
                  setSelectedLevel(e.target.value as 'todos' | SkillLevelId);
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="Filtrar por nível"
                className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
              >
                <option value="todos">Todos os Níveis</option>
                <option value="iniciante">Iniciante</option>
                <option value="intermediario">Intermediário</option>
                <option value="avancado">Avançado</option>
              </select>

              {selectedInstrument === 'violao' && (
                <select
                  value={selectedRegion}
                  onChange={(e) => {
                    setSelectedRegion(e.target.value as 'todas' | 'aberta' | 'media' | 'aguda');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="Filtrar por região do braço"
                  className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
                >
                  <option value="todas">Todas as Regiões do Braço</option>
                  <option value="aberta">Região Aberta (Casas 0–4)</option>
                  <option value="media">Região Média (Casas 5–8)</option>
                  <option value="aguda">Região Aguda (Casas 9+)</option>
                </select>
              )}

              {selectedInstrument === 'baixo' && (
                <select
                  value={bassTuningFilter}
                  onChange={(e) => {
                    setBassTuningFilter(e.target.value as 'todos' | BassTuningId);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="Filtrar por número de cordas ou afinação"
                  className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
                >
                  <option value="todos">4 e 5 Cordas (Todas Afinações)</option>
                  <option value="standard-4">Baixo 4 Cordas (E-A-D-G)</option>
                  <option value="standard-5">Baixo 5 Cordas (B-E-A-D-G)</option>
                  <option value="drop-d-4">Baixo 4 Cordas (Drop D)</option>
                </select>
              )}

              {selectedInstrument === 'bateria' && (
                <select
                  value={drumMeterFilter}
                  onChange={(e) => {
                    setDrumMeterFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="Filtrar por fórmula de compasso"
                  className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-bold text-[#25252A]"
                >
                  {DRUM_METER_FILTERS.map((m) => (
                    <option key={m} value={m}>
                      {m === 'todos' ? 'Todos os Compassos (4/4, 2/4, 5/4, 7/8...)' : `Compasso ${m}`}
                    </option>
                  ))}
                </select>
              )}

              {selectedInstrument === 'teclado' && (
                <div className="px-3 py-2.5 rounded-xl border border-[#D9D9D9] bg-[#F8F7F4] text-xs font-semibold text-[#4D4D54] flex items-center">
                  Layout ativo: {KEYBOARD_RANGE_PRESETS[kbRange].namePt}
                </div>
              )}
            </div>

            {/* 12 Root Notes Filter Strip (Harmonic Instruments) */}
            {selectedInstrument !== 'bateria' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#666672] mr-1">Tônica:</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRoot('todos');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                    selectedRoot === 'todos'
                      ? 'bg-[#25252A] text-white'
                      : 'bg-[#F8F7F4] border border-[#D9D9D9] text-[#4D4D54]'
                  }`}
                >
                  Todas (12)
                </button>
                {TWELVE_ROOT_FILTERS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setSelectedRoot(r);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono-code font-bold whitespace-nowrap cursor-pointer transition ${
                      selectedRoot === r
                        ? 'bg-[#7B1E2B] text-white'
                        : 'bg-[#F8F7F4] border border-[#D9D9D9] text-[#4D4D54] hover:border-[#7B1E2B]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {/* Category Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(selectedInstrument === 'violao'
                ? VIOLAO_CATEGORY_FILTERS
                : selectedInstrument === 'baixo'
                ? bassSubTab === 'chords'
                  ? BASS_CHORD_CATEGORIES
                  : BASS_LINE_CATEGORIES
                : selectedInstrument === 'teclado'
                ? kbSubTab === 'chords'
                  ? KEYBOARD_CHORD_CATEGORIES
                  : KEYBOARD_STUDY_CATEGORIES
                : DRUM_CATEGORY_FILTERS
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                    selectedCategory === cat.id
                      ? 'bg-[#25252A] text-white'
                      : 'bg-[#F8F7F4] border border-[#D9D9D9] text-[#4D4D54] hover:border-[#7B1E2B]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Active Musical Style Context Banner */}
            {selectedStyleObj && (
              <div className="bg-[#FCFAF7] border border-[#D9D9D9] rounded-xl p-3.5 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black text-[#25252A]">
                    Estilo: {selectedStyleObj.namePt} · {selectedStyleObj.typicalTimeSignatures.join('/')} · {selectedStyleObj.typicalBpmRange[0]}–{selectedStyleObj.typicalBpmRange[1]} BPM · {selectedStyleObj.rhythmicFeel}
                  </span>
                  {selectedInstrument !== 'bateria' && (
                    <span className="font-mono-code font-bold text-[#7B1E2B]">
                      Progressão em {activeStyleRoot}: {activeStyleProgression.join(' → ')}
                    </span>
                  )}
                </div>
                <p className="text-[#4D4D54]">
                  <strong>Aplicação em {meta.name}:</strong> {selectedStyleObj.instrumentApplications[selectedInstrument].focus} — {selectedStyleObj.instrumentApplications[selectedInstrument].voicingOrGrooveHint}
                </p>
              </div>
            )}
          </div>

          {/* =================================================================== */}
          {/* ITEMS GRID BY INSTRUMENT                                            */}
          {/* =================================================================== */}
          {selectedInstrument === 'violao' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {(visibleItems as ChordShapeData[]).map((chord) => {
                const practiceId = `me-chord-violao-${chord.id}`;
                const isFav = favoriteSet.has(chord.id);
                const inQueue = queueIds.has(practiceId);
                const stringNotes = buildValidatedStringNotes(
                  chord.frets,
                  chord.fingers,
                  VIOLAO_TUNINGS.standard.strings,
                  chord.root
                );
                const freqs = stringNotes.map((n) => n.frequencyHz);

                return (
                  <div
                    key={chord.id}
                    className="bg-white border border-[#D9D9D9] rounded-2xl p-3 shadow-xs flex flex-col justify-between gap-2.5"
                  >
                    <ChordDiagram chord={chord} size="md" />

                    <div className="px-1 space-y-2">
                      <div className="text-[11px] text-[#666672] font-medium">
                        {chord.inversionLabel || 'Fundamental'} · Região {chord.region || 'aberta'}
                        {chord.cagedForm ? ` · Forma ${chord.cagedForm}` : ''}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#ECEAE4]">
                        <button
                          type="button"
                          onClick={() => playChordForInstrument(freqs, 'violao', true)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] hover:bg-[#ECEAE4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#7B1E2B]" />
                          <span>Nylon</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFav(chord.id, `${chord.symbol} (Violão)`, 'violao', chord.root, 'chord')
                          }
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            isFav
                              ? 'bg-amber-50 border-amber-300 text-amber-600'
                              : 'bg-white border-[#D9D9D9] text-[#666672] hover:text-amber-600'
                          }`}
                          aria-label={`Favoritar ${chord.symbol}`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddViolaoChordToPractice(chord)}
                          className={`ml-auto px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                            inQueue
                              ? 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                              : 'bg-[#7B1E2B] hover:bg-[#5E1621] text-white'
                          }`}
                        >
                          <ListPlus className="w-3.5 h-3.5" />
                          <span>{inQueue ? 'Na Fila' : '+ Praticar'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedInstrument === 'baixo' && bassSubTab === 'chords' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(visibleItems as ChordShapeData[]).map((chord) => {
                const validated = buildValidatedChordForBassCard(chord);
                const tuningStrings = toBassTuningStrings(chord.tuningId);
                const freqs = validated.stringNotes.map((n) => n.frequencyHz);
                const practiceId = `me-chord-baixo-${chord.id}`;
                const isFav = favoriteSet.has(chord.id);
                const inQueue = queueIds.has(practiceId);

                return (
                  <div
                    key={chord.id}
                    className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B] block">
                          {tuningStrings.length} Cordas · Região {chord.region || 'aberta'} · Casa base {chord.baseFret}
                        </span>
                        <h4 className="text-base font-black text-[#25252A]">
                          {chord.symbol} — {chord.namePt}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleFav(chord.id, chord.symbol, 'baixo', chord.root, 'chord')
                        }
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          isFav
                            ? 'bg-amber-50 border-amber-300 text-amber-600'
                            : 'bg-white border-[#D9D9D9] text-[#666672]'
                        }`}
                        aria-label={`Favoritar ${chord.symbol}`}
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <InteractiveFretboardCanvas
                      instrument="baixo"
                      tuningStrings={tuningStrings}
                      maxFret={Math.max(12, ...chord.frets.filter((f) => f > 0)) + 1}
                      activeChord={validated}
                    />

                    <div className="text-xs text-[#4D4D54] space-y-1">
                      <div>
                        <strong>Notas reais:</strong> {validated.notesPlayed.join(' - ')} · <strong>Fórmula:</strong> {chord.formula.join(' - ')}
                      </div>
                      <p className="text-[#666672]">{chord.tips}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECEAE4]">
                      <button
                        type="button"
                        onClick={() => playChordForInstrument(freqs, 'baixo', false)}
                        className="px-3 py-1.5 rounded-xl bg-[#25252A] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Ouvir Acorde</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => playChordForInstrument(freqs, 'baixo', true)}
                        className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-[#7B1E2B]" />
                        <span>Arpejar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = sendItemToPracticeQueue({
                            id: practiceId,
                            kind: 'chord',
                            instrument: 'baixo',
                            title: `${chord.symbol} — ${chord.namePt}`,
                            key: chord.root,
                            bpm: 84,
                            payloadSummary: `${chord.inversionLabel || 'Fundamental'} · ${tuningStrings.length} cordas · Notas: ${validated.notesPlayed.join(' - ')}`,
                            tablatureOrNotation: chord.frets.map((f, i) => `${tuningStrings.length - i}ª:${f === -1 ? 'x' : f}`).join(' '),
                            frequenciesHz: freqs,
                            createdAt: new Date().toISOString(),
                          });
                          commitProgress(next);
                          showFeedback(`${chord.symbol} adicionado à Fila de Prática.`);
                        }}
                        className={`ml-auto px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          inQueue
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                            : 'bg-[#7B1E2B] hover:bg-[#5E1621] text-white'
                        }`}
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>{inQueue ? 'Na Fila' : '+ Praticar'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedInstrument === 'baixo' && bassSubTab === 'lines' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(visibleItems as BassLibraryLineItem[]).map((line) => {
                const { notes, tuningStrings } = buildBassLineHighlightedNotes(line);
                const freqs = line.pattern.notes.map((s) => s.frequencyHz);
                const practiceId = `me-bassline-${line.id}`;
                const isFav = favoriteSet.has(line.id);
                const inQueue = queueIds.has(practiceId);

                return (
                  <div
                    key={line.id}
                    className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B] block">
                          {line.styleName} · {tuningStrings.length} Cordas · {line.pattern.bpm} BPM · Tom {line.key}
                        </span>
                        <h4 className="text-base font-black text-[#25252A]">{line.pattern.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleFav(line.id, line.pattern.title, 'baixo', line.key, 'phrase_solo', line.styleName)
                        }
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          isFav
                            ? 'bg-amber-50 border-amber-300 text-amber-600'
                            : 'bg-white border-[#D9D9D9] text-[#666672]'
                        }`}
                        aria-label={`Favoritar ${line.pattern.title}`}
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <InteractiveFretboardCanvas
                      instrument="baixo"
                      tuningStrings={tuningStrings}
                      maxFret={12}
                      highlightedNotes={notes}
                    />

                    <pre className="bg-[#1A1A20] text-[#F8F7F4] p-3 rounded-xl text-[11px] font-mono-code overflow-x-auto leading-relaxed">
                      {line.pattern.tablatureText}
                    </pre>

                    <p className="text-xs text-[#4D4D54]">
                      <strong>Dica técnica:</strong> {line.tips}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECEAE4]">
                      <button
                        type="button"
                        onClick={() =>
                          playNoteSequenceWithTempo(freqs, 'baixo', line.pattern.bpm, 1, false)
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#25252A] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Ouvir Linha ({line.pattern.bpm} BPM)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          playNoteSequenceWithTempo(freqs, 'baixo', line.pattern.bpm, 0.65, false)
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] whitespace-nowrap cursor-pointer"
                      >
                        Estudo Lento (65%)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = sendItemToPracticeQueue({
                            id: practiceId,
                            kind: 'phrase_solo',
                            instrument: 'baixo',
                            title: line.pattern.title,
                            key: line.key,
                            bpm: line.pattern.bpm,
                            styleId: line.styleId,
                            payloadSummary: `${line.styleName} · Progressão: ${line.pattern.chordProgression.join(' → ')}`,
                            tablatureOrNotation: line.pattern.tablatureText,
                            frequenciesHz: freqs,
                            createdAt: new Date().toISOString(),
                          });
                          commitProgress(next);
                          showFeedback(`${line.pattern.title} adicionado à Fila de Prática.`);
                        }}
                        className={`ml-auto px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          inQueue
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                            : 'bg-[#7B1E2B] hover:bg-[#5E1621] text-white'
                        }`}
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>{inQueue ? 'Na Fila' : '+ Praticar'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedInstrument === 'teclado' && kbSubTab === 'chords' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(visibleItems as KeyboardChordData[]).map((item) => {
                const voicings = item.voicingsV1 || [];
                const activeIdx = Math.min(selectedKbVoicingIndex[item.id] ?? 0, Math.max(0, voicings.length - 1));
                const activeVoicing = voicings[activeIdx] || null;
                const practiceId = activeVoicing ? `me-kb-${activeVoicing.id}` : `me-kb-${item.id}`;
                const isFav = favoriteSet.has(item.id);
                const inQueue = queueIds.has(practiceId);

                return (
                  <div
                    key={item.id}
                    className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B] block">
                          {kbRange} Teclas · Notas: {item.notes.join(' - ')}
                        </span>
                        <h4 className="text-base font-black text-[#25252A]">
                          {item.symbol} — {item.namePt}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleFav(item.id, `${item.symbol} (Teclado)`, 'teclado', item.root, 'chord')
                        }
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          isFav
                            ? 'bg-amber-50 border-amber-300 text-amber-600'
                            : 'bg-white border-[#D9D9D9] text-[#666672]'
                        }`}
                        aria-label={`Favoritar ${item.symbol}`}
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {/* Interactive Voicing Switcher (Fundamental, Inversions, Open Spread, Shell, Drop 2) */}
                    {voicings.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {voicings.map((v, vIdx) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              setSelectedKbVoicingIndex((prev) => ({ ...prev, [item.id]: vIdx }))
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                              vIdx === activeIdx
                                ? 'bg-[#7B1E2B] text-white'
                                : 'bg-[#F8F7F4] border border-[#D9D9D9] text-[#4D4D54] hover:border-[#7B1E2B]'
                            }`}
                          >
                            {v.inversionName}
                          </button>
                        ))}
                      </div>
                    )}

                    <InteractivePianoCanvas
                      rangePreset={kbRange}
                      activeVoicing={activeVoicing}
                    />

                    {activeVoicing && (
                      <p className="text-xs text-[#4D4D54]">{activeVoicing.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECEAE4]">
                      {activeVoicing && (
                        <>
                          <button
                            type="button"
                            onClick={() => playChordForInstrument(activeVoicing.frequenciesHz, 'teclado', false)}
                            className="px-3 py-1.5 rounded-xl bg-[#25252A] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Ouvir Acorde</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => playChordForInstrument(activeVoicing.frequenciesHz, 'teclado', true)}
                            className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 text-[#7B1E2B]" />
                            <span>Arpejar Voicing</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = sendItemToPracticeQueue(
                                buildPracticeItemFromKeyboardVoicing(activeVoicing, 84)
                              );
                              commitProgress(next);
                              showFeedback(`${item.symbol} (${activeVoicing.inversionName}) adicionado à Fila de Prática.`);
                            }}
                            className={`ml-auto px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                              inQueue
                                ? 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                                : 'bg-[#7B1E2B] hover:bg-[#5E1621] text-white'
                            }`}
                          >
                            <ListPlus className="w-3.5 h-3.5" />
                            <span>{inQueue ? 'Na Fila' : '+ Praticar'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedInstrument === 'teclado' && kbSubTab === 'studies' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(visibleItems as KeyboardStudyUnit[]).map((study) => {
                const highlightedMidis =
                  study.arpeggio
                    ? study.arpeggio.sequence.map((s) => ({
                        midi: s.midi,
                        label: s.note,
                        hand: 'RH' as const,
                      }))
                    : study.notesWithOctave
                        .map((label, idx) => {
                          try {
                            const midi = noteToMidi(label);
                            return { midi, label, hand: idx < 4 ? ('LH' as const) : ('RH' as const) };
                          } catch {
                            return null;
                          }
                        })
                        .filter((x): x is { midi: number; label: string; hand: 'LH' | 'RH' } => x !== null);

                const practiceId = `me-kb-study-${study.id}`;
                const isFav = favoriteSet.has(study.id);
                const inQueue = queueIds.has(practiceId);

                return (
                  <div
                    key={study.id}
                    className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B] block">
                          {study.kind.replace('_', ' ')} · Tom {study.key} · Nível {study.level}
                        </span>
                        <h4 className="text-base font-black text-[#25252A]">{study.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleFav(study.id, study.title, 'teclado', study.key, 'scale')
                        }
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          isFav
                            ? 'bg-amber-50 border-amber-300 text-amber-600'
                            : 'bg-white border-[#D9D9D9] text-[#666672]'
                        }`}
                        aria-label={`Favoritar ${study.title}`}
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <InteractivePianoCanvas
                      rangePreset={kbRange}
                      highlightedMidis={highlightedMidis}
                    />

                    <p className="text-xs text-[#4D4D54] font-medium">{study.summary}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECEAE4]">
                      <button
                        type="button"
                        onClick={() =>
                          playNoteSequenceWithTempo(study.frequenciesHz, 'teclado', 92, 1, false)
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#25252A] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Music2 className="w-3.5 h-3.5" />
                        <span>Ouvir Estudo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = sendItemToPracticeQueue({
                            id: practiceId,
                            kind: study.kind === 'arpejo' ? 'arpeggio' : 'scale',
                            instrument: 'teclado',
                            title: study.title,
                            key: study.key,
                            bpm: 92,
                            payloadSummary: study.summary,
                            tablatureOrNotation: study.notesWithOctave.join(' → '),
                            frequenciesHz: study.frequenciesHz,
                            createdAt: new Date().toISOString(),
                          });
                          commitProgress(next);
                          showFeedback(`${study.title} adicionado à Fila de Prática.`);
                        }}
                        className={`ml-auto px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          inQueue
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                            : 'bg-[#7B1E2B] hover:bg-[#5E1621] text-white'
                        }`}
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>{inQueue ? 'Na Fila' : '+ Praticar'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedInstrument === 'bateria' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(visibleItems as RhythmPattern[]).map((rhythm) => {
                const unit = rhythm.unit;
                const practiceId = unit ? `me-drum-${unit.id}` : `me-drum-${rhythm.id}`;
                const isFav = favoriteSet.has(rhythm.id);
                const inQueue = queueIds.has(practiceId);
                const isExpanded = expandedDrumGridId === rhythm.id;

                return (
                  <div key={rhythm.id} className="space-y-2.5">
                    <RhythmDiagram rhythm={rhythm} />
                    <div className="bg-white border border-[#D9D9D9] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      {unit && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDrumGridId(isExpanded ? null : rhythm.id)
                          }
                          className="text-xs font-bold text-[#25252A] hover:text-[#7B1E2B] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          />
                          <span>{isExpanded ? 'Ocultar Grade dos 4 Membros' : 'Ver Grade Rítmica (4 Membros)'}</span>
                        </button>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFav(rhythm.id, rhythm.name, 'bateria', 'Rítmico', 'groove_rudiment', `${rhythm.genre} · ${rhythm.timeSignature}`)
                          }
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            isFav
                              ? 'bg-amber-50 border-amber-300 text-amber-600'
                              : 'bg-white border-[#D9D9D9] text-[#666672]'
                          }`}
                          aria-label={`Favoritar ${rhythm.name}`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        {unit && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = sendItemToPracticeQueue(buildPracticeItemFromDrumUnit(unit));
                              commitProgress(next);
                              showFeedback(`${rhythm.name} adicionado à Fila de Prática.`);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                              inQueue
                                ? 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                                : 'bg-[#7B1E2B] hover:bg-[#5E1621] text-white'
                            }`}
                          >
                            <ListPlus className="w-3.5 h-3.5" />
                            <span>{inQueue ? 'Na Fila' : '+ Praticar'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {isExpanded && unit && (
                      <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4">
                        <InteractiveDrumGridCanvas unit={unit} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Empty State */}
          {filteredItems.length === 0 && (
            <div className="py-12 text-center bg-white border border-[#D9D9D9] rounded-3xl space-y-2">
              <Sparkles className="w-8 h-8 text-[#666672] mx-auto opacity-50" />
              <h4 className="text-base font-bold text-[#25252A]">Nenhum item encontrado</h4>
              <p className="text-xs text-[#666672]">
                Ajuste sua busca, tonalidade, categoria ou estilo musical selecionado.
              </p>
            </div>
          )}

          {/* Load More Pagination */}
          {visibleCount < filteredItems.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-5 py-2.5 rounded-xl bg-white border border-[#D9D9D9] hover:border-[#7B1E2B] text-xs font-bold text-[#25252A] shadow-xs whitespace-nowrap cursor-pointer"
              >
                Carregar mais itens ({filteredItems.length - visibleCount} restantes)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
