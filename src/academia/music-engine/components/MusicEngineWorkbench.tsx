import React, { useEffect, useMemo, useState } from 'react';
import {
  BassLinePattern,
  DrumExerciseUnit,
  FretboardPositionNote,
  KeyboardChordVoicingV1,
  MusicChordQualityId,
  MusicEnginePracticeItem,
  MusicInstrumentId,
  SkillLevelId,
  ValidatedFretboardChord,
} from '../types';
import { UserProgress } from '../../../types';
import {
  buildPracticeItemFromArpeggio,
  buildPracticeItemFromDrumUnit,
  buildPracticeItemFromFretboardChord,
  buildPracticeItemFromKeyboardVoicing,
  buildPracticeItemFromPhraseOrSolo,
  buildPracticeItemFromScale,
  clearPracticeQueue,
  recordPracticeModuleSession,
  removeItemFromPracticeQueue,
  sendItemToPracticeQueue,
  toggleFavoriteItem,
} from '../integration/practiceIntegration';
import { storageService } from '../../../services/storageService';
import {
  CHROMATIC_SHARPS,
  parseChordSymbolToCalculated,
  getIntervalBySemitones,
  getSemitoneIndex,
  identifyChordsFromNotes,
  MUSIC_INTERVALS,
  MUSIC_CHORD_FORMULAS,
  noteToMidi,
  noteOctaveToFrequencyHz,
  MUSIC_SCALES_CATALOG,
  generateHarmonicField,
  buildChordArpeggio,
  generateScale,
  transposeNoteName,
} from '../core/music-theory';
import {
  generateViolaoChordsFor,
  getViolaoFretboardNotes,
  getViolaoScaleBoxPositions,
  VIOLAO_FINGERPICKING_PATTERNS,
  VIOLAO_TUNINGS,
  ViolaoTuningId,
} from '../instruments/violao/violaoEngine';
import {
  getGuitarFullNeckNotes,
  getGuitarScalePositions,
  getGuitarTechniqueLibraryRiffs,
  queryGuitarDynamicChords,
} from '../instruments/guitarra/guitarraEngine';
import { GUITAR_TUNINGS, GuitarTuningId } from '../../biblioteca/instruments/guitarra/guitarTypes';
import {
  BASS_TUNINGS,
  BassTuningId,
  buildBassLineForProgression,
  generateBassChordVoicings,
  getBassFretboardNotes,
  getBassScalePositions,
} from '../instruments/baixo/baixoEngine';
import {
  generateKeyboardChordVoicings,
  getKeyboardScaleKeys,
  KEYBOARD_RANGE_PRESETS,
  KeyboardRangePreset,
} from '../instruments/teclado/tecladoEngine';
import { getDrumExercisesByCategory, getValidatedDrumCatalog } from '../instruments/bateria/bateriaEngine';
import { MUSICAL_STYLES_CATALOG, buildStyleProgressionInKey } from '../styles/stylesCatalog';
import { generateMusicalSoloOrPhrase } from '../composition/solo-generator/soloGenerator';
import { buildImprovisationRoadmap } from '../composition/improvisation/improvisationEngine';
import {
  playChordForInstrument,
  playDrumExercisePattern,
  playGeneratedSolo,
  playNoteSequenceWithTempo,
  playSingleNoteForInstrument,
  stopMusicEnginePlayback,
} from '../audio/musicEngineAudio';
import {
  InteractiveDrumGridCanvas,
  InteractiveFretboardCanvas,
  InteractivePianoCanvas,
} from './MusicEngineVisualizers';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Compass,
  Drum,
  Guitar,
  Layers,
  ListMusic,
  Music,
  Piano,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';

type WorkbenchMode =
  | 'notas_intervalos'
  | 'escalas_campo'
  | 'acordes_voicings'
  | 'solos_improvisacao'
  | 'estilos';

interface MusicEngineWorkbenchProps {
  initialInstrument?: MusicInstrumentId;
  progress?: UserProgress;
  onUpdateProgress?: (updated: UserProgress) => void;
  onOpenMetronomeAtBpm?: (bpm: number) => void;
}

const INSTRUMENT_TABS: { id: MusicInstrumentId; label: string }[] = [
  { id: 'violao', label: 'Violão' },
  { id: 'guitarra', label: 'Guitarra' },
  { id: 'baixo', label: 'Contrabaixo' },
  { id: 'teclado', label: 'Teclado / Piano' },
  { id: 'bateria', label: 'Bateria' },
];

const MODE_TABS: { id: WorkbenchMode; label: string }[] = [
  { id: 'notas_intervalos', label: 'Notas & Intervalos' },
  { id: 'escalas_campo', label: 'Escalas & Campo Harmônico' },
  { id: 'acordes_voicings', label: 'Acordes & Voicings' },
  { id: 'solos_improvisacao', label: 'Solos, Frases & Improvisação' },
  { id: 'estilos', label: 'Estilos Musicais (20)' },
];

const CHORD_QUALITY_LIST: MusicChordQualityId[] = Object.keys(MUSIC_CHORD_FORMULAS) as MusicChordQualityId[];

export const MusicEngineWorkbench: React.FC<MusicEngineWorkbenchProps> = ({
  initialInstrument = 'violao',
  progress: externalProgress,
  onUpdateProgress,
  onOpenMetronomeAtBpm,
}) => {
  const [internalProgress, setInternalProgress] = useState<UserProgress>(() =>
    externalProgress || storageService.loadProgress()
  );
  const progress = externalProgress || internalProgress;

  const commitProgress = (next: UserProgress) => {
    setInternalProgress(next);
    onUpdateProgress?.(next);
  };

  // Core musical parameters
  const [instrument, setInstrument] = useState<MusicInstrumentId>(initialInstrument);
  const [mode, setMode] = useState<WorkbenchMode>('acordes_voicings');
  const [rootKey, setRootKey] = useState<string>('C');
  const [showPtLabels, setShowPtLabels] = useState<boolean>(false);
  const [bpm, setBpm] = useState<number>(96);
  const [slowMode, setSlowMode] = useState<boolean>(false);
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Instrument-specific configurations
  const [violaoTuning, setViolaoTuning] = useState<ViolaoTuningId>('standard');
  const [guitarTuning, setGuitarTuning] = useState<GuitarTuningId>('standard');
  const [bassTuning, setBassTuning] = useState<BassTuningId>('standard-4');
  const [bassLineStyle, setBassLineStyle] = useState<BassLinePattern['technique']>('walking_bass');
  const [keyboardRange, setKeyboardRange] = useState<KeyboardRangePreset>('61');

  // Module selections
  const [selectedNoteIdx, setSelectedNoteIdx] = useState<number>(0); // 0 = C
  const [selectedIntervalSemis, setSelectedIntervalSemis] = useState<number>(4); // 3M
  const [selectedScaleId, setSelectedScaleId] = useState<string>('major');
  const [harmonicMode, setHarmonicMode] = useState<'maior' | 'menor_natural' | 'menor_harmonica' | 'menor_melodica'>('maior');
  const [harmonicDepth, setHarmonicDepth] = useState<'triades' | 'tetrades'>('tetrades');

  // Chords & Reverse Finder
  const [selectedQuality, setSelectedQuality] = useState<MusicChordQualityId>('maj7');
  const [slashBass, setSlashBass] = useState<string>('');
  const [selectedShapeIndex, setSelectedShapeIndex] = useState<number>(0);
  const [reverseInput, setReverseInput] = useState<string>('C E G B');

  // Solo / Improvisation / Style
  const [selectedStyleId, setSelectedStyleId] = useState<string>('bossa_nova');
  const [soloLevel, setSoloLevel] = useState<SkillLevelId>('intermediario');
  const [soloRegion, setSoloRegion] = useState<'aberta' | 'media' | 'aguda'>('media');
  const [soloTechnique, setSoloTechnique] = useState<'normal' | 'bend' | 'vibrato' | 'slide' | 'hammer' | 'pull' | 'slap' | 'pop' | 'legato'>('normal');
  const [transposeSemitones, setTransposeSemitones] = useState<number>(0);
  const [styleCategoryFilter, setStyleCategoryFilter] = useState<string>('todos');

  // Drums selection
  const validatedDrums = useMemo(() => getValidatedDrumCatalog(), []);
  const [selectedDrumId, setSelectedDrumId] = useState<string>(validatedDrums[0]?.id || '');

  // Playback visual cursor
  const [activePlayNote, setActivePlayNote] = useState<{ stringNumber?: number; fret?: number } | null>(null);
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [activeDrumStep, setActiveDrumStep] = useState<number | null>(null);

  useEffect(() => {
    setInstrument(initialInstrument);
  }, [initialInstrument]);

  useEffect(() => {
    stopMusicEnginePlayback();
    setActivePlayNote(null);
    setActiveMidi(null);
    setActiveDrumStep(null);
  }, [instrument, mode]);

  useEffect(() => {
    return () => {
      stopMusicEnginePlayback();
    };
  }, []);

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 3200);
  };

  const handleStopAudio = () => {
    stopMusicEnginePlayback();
    setActivePlayNote(null);
    setActiveMidi(null);
    setActiveDrumStep(null);
  };

  // Tuning strings for fretboard instruments
  const activeTuningStrings = useMemo(() => {
    if (instrument === 'violao') return (VIOLAO_TUNINGS[violaoTuning] || VIOLAO_TUNINGS.standard).strings;
    if (instrument === 'guitarra') return (GUITAR_TUNINGS[guitarTuning] || GUITAR_TUNINGS.standard).notes;
    if (instrument === 'baixo') return (BASS_TUNINGS[bassTuning] || BASS_TUNINGS['standard-4']).strings;
    return ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
  }, [instrument, violaoTuning, guitarTuning, bassTuning]);

  // 1. Notes & Intervals Data
  const fullNeckNotes = useMemo<FretboardPositionNote[]>(() => {
    if (instrument === 'violao') return getViolaoFretboardNotes(violaoTuning, 17);
    if (instrument === 'guitarra') return getGuitarFullNeckNotes(guitarTuning, 17);
    if (instrument === 'baixo') return getBassFretboardNotes(bassTuning, 17);
    return [];
  }, [instrument, violaoTuning, guitarTuning, bassTuning]);

  const highlightedSingleNoteNeck = useMemo(() => {
    const targetName = CHROMATIC_SHARPS[selectedNoteIdx];
    const targetSemi = getSemitoneIndex(targetName);
    return fullNeckNotes
      .filter((n) => getSemitoneIndex(n.note) === targetSemi)
      .map((n) => ({ ...n, isRoot: true }));
  }, [fullNeckNotes, selectedNoteIdx]);

  // 2. Scales & Harmonic Field Data
  const activeScale = useMemo(() => generateScale(rootKey, selectedScaleId), [rootKey, selectedScaleId]);

  const scaleNeckNotes = useMemo(() => {
    if (instrument === 'violao') return getViolaoScaleBoxPositions(rootKey, selectedScaleId, violaoTuning, [0, 15]);
    if (instrument === 'guitarra') return getGuitarScalePositions(rootKey, selectedScaleId, guitarTuning, [0, 17]);
    if (instrument === 'baixo') return getBassScalePositions(rootKey, selectedScaleId, bassTuning, [0, 15]);
    return [];
  }, [instrument, rootKey, selectedScaleId, violaoTuning, guitarTuning, bassTuning]);

  const keyboardScaleEntries = useMemo(
    () => getKeyboardScaleKeys(rootKey, selectedScaleId, 4, keyboardRange),
    [rootKey, selectedScaleId, keyboardRange]
  );

  const harmonicField = useMemo(
    () => generateHarmonicField(rootKey, harmonicMode, harmonicDepth),
    [rootKey, harmonicMode, harmonicDepth]
  );

  // 3. Chords & Voicings Data
  const chordInputSymbol = `${rootKey}${MUSIC_CHORD_FORMULAS[selectedQuality]?.symbolSuffix || ''}${slashBass ? `/${slashBass}` : ''}`;
  const calculatedChord = useMemo(() => parseChordSymbolToCalculated(chordInputSymbol, 3), [chordInputSymbol]);

  const fretboardShapes = useMemo<ValidatedFretboardChord[]>(() => {
    let list: ValidatedFretboardChord[] = [];
    if (instrument === 'violao') list = generateViolaoChordsFor(rootKey, selectedQuality, violaoTuning);
    else if (instrument === 'baixo') list = generateBassChordVoicings(rootKey, selectedQuality, bassTuning);
    else if (instrument === 'guitarra') {
      const positions = queryGuitarDynamicChords(rootKey, selectedQuality, guitarTuning);
      list = positions.map((pos) => ({
        id: pos.id,
        instrument: 'guitarra',
        symbol: pos.symbol,
        namePt: pos.namePt,
        root: pos.root,
        qualityId: selectedQuality,
        tuningId: pos.tuningId,
        frets: pos.frets,
        fingers: pos.fingers,
        baseFret: pos.baseFret,
        barre: pos.barre,
        cagedForm: pos.cagedForm,
        voicingTag:
          pos.voicingType === 'power'
            ? 'power'
            : pos.voicingType === 'open'
            ? 'aberto'
            : pos.voicingType === 'barre'
            ? 'pestana'
            : pos.voicingType === 'drop2'
            ? 'drop2'
            : pos.voicingType === 'drop3'
            ? 'drop3'
            : pos.voicingType === 'shell'
            ? 'shell'
            : pos.voicingType === 'triad'
            ? 'triade'
            : 'movel',
        region: pos.region,
        inversion: pos.inversion,
        bassNote: pos.bassNote,
        notesTheoretical: pos.notes,
        notesPlayed: pos.notesPlayed,
        stringNotes: pos.stringNotes.map((sn) => ({
          stringIndex: sn.stringIndex,
          stringNumber: sn.stringNumber,
          fret: sn.fret,
          note: sn.note,
          notePt: sn.notePt,
          octave: sn.octave,
          midi: sn.midi,
          frequencyHz: sn.frequencyHz,
          isRoot: getSemitoneIndex(sn.note) === getSemitoneIndex(pos.root),
        })),
        isValid: true,
        validationErrors: [],
        tips: pos.tips || pos.harmonicExplanation || `${pos.namePt} • Região ${pos.region}.`,
      }));
    }

    if (slashBass && list.length > 1) {
      const targetBassSemi = getSemitoneIndex(slashBass);
      return [...list].sort((a, b) => {
        const aMatch = getSemitoneIndex(a.bassNote) === targetBassSemi ? 0 : 1;
        const bMatch = getSemitoneIndex(b.bassNote) === targetBassSemi ? 0 : 1;
        return aMatch - bMatch;
      });
    }
    return list;
  }, [instrument, rootKey, selectedQuality, slashBass, violaoTuning, bassTuning, guitarTuning]);

  const keyboardVoicings = useMemo<KeyboardChordVoicingV1[]>(() => {
    if (instrument !== 'teclado') return [];
    return generateKeyboardChordVoicings(rootKey, selectedQuality, keyboardRange, slashBass || undefined);
  }, [instrument, rootKey, selectedQuality, keyboardRange, slashBass]);

  useEffect(() => {
    setSelectedShapeIndex(0);
  }, [instrument, rootKey, selectedQuality, slashBass, violaoTuning, guitarTuning, bassTuning, keyboardRange]);

  const activeFretShape = fretboardShapes[selectedShapeIndex] || fretboardShapes[0] || null;
  const activeKbVoicing = keyboardVoicings[selectedShapeIndex] || keyboardVoicings[0] || null;

  const reverseIdentified = useMemo(() => {
    const tokens = reverseInput
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length < 2) return [];
    return identifyChordsFromNotes(tokens).slice(0, 6);
  }, [reverseInput]);

  // 4. Bassline & Solo/Improvisation Data
  const styleProgression = useMemo(
    () => buildStyleProgressionInKey(selectedStyleId, rootKey),
    [selectedStyleId, rootKey]
  );

  const generatedSolo = useMemo(
    () =>
      generateMusicalSoloOrPhrase({
        instrument,
        key: rootKey,
        styleId: selectedStyleId,
        level: soloLevel,
        preferredScaleId: selectedScaleId,
        region: soloRegion,
        technique: soloTechnique,
        bpm,
        transposeSemitones,
        tuningId:
          instrument === 'violao'
            ? violaoTuning
            : instrument === 'baixo'
            ? bassTuning
            : guitarTuning,
      }),
    [instrument, rootKey, selectedStyleId, soloLevel, selectedScaleId, soloRegion, soloTechnique, bpm, transposeSemitones, violaoTuning, bassTuning, guitarTuning]
  );

  const improvRoadmap = useMemo(
    () => buildImprovisationRoadmap(generatedSolo.progression, generatedSolo.key, instrument, selectedStyleId, soloLevel),
    [generatedSolo.progression, generatedSolo.key, instrument, selectedStyleId, soloLevel]
  );

  const bassLinePreview = useMemo(() => {
    if (instrument !== 'baixo') return null;
    return buildBassLineForProgression(styleProgression, bassLineStyle, bassTuning, bpm);
  }, [instrument, styleProgression, bassLineStyle, bassTuning, bpm]);

  const activeDrumUnit = useMemo<DrumExerciseUnit>(
    () => validatedDrums.find((d) => d.id === selectedDrumId) || validatedDrums[0],
    [validatedDrums, selectedDrumId]
  );

  // Favorites & Practice Queue helpers
  const favorites = progress.musicEnginePractice?.favorites || [];
  const sequenceQueue = progress.musicEnginePractice?.sequenceQueue || [];

  const handleQueueItem = (item: MusicEnginePracticeItem) => {
    const updated = sendItemToPracticeQueue(item);
    commitProgress(updated);
    notify(`Adicionado à Sequência de Prática: ${item.title}`);
  };

  const handleToggleFavorite = (
    id: string,
    kind: 'chord' | 'scale' | 'arpeggio' | 'notes_drill' | 'phrase_solo' | 'groove_rudiment' | 'style',
    title: string,
    summary: string
  ) => {
    const updated = toggleFavoriteItem({
      id,
      kind,
      instrument,
      title,
      key: instrument === 'bateria' ? 'Rítmico' : rootKey,
      summary,
      createdAt: new Date().toISOString(),
    });
    commitProgress(updated);
    notify(favorites.some((f) => f.id === id) ? 'Removido dos favoritos.' : `Favoritado: ${title}`);
  };

  const handleLogSession = (title: string) => {
    const moduleKindMap: Record<WorkbenchMode, 'notes_intervals' | 'scales_harmony' | 'chords_voicings' | 'solos_improv' | 'styles'> = {
      notas_intervalos: 'notes_intervals',
      escalas_campo: 'scales_harmony',
      acordes_voicings: 'chords_voicings',
      solos_improvisacao: 'solos_improv',
      estilos: 'styles',
    };
    const updated = recordPracticeModuleSession({
      instrument,
      moduleKind: moduleKindMap[mode],
      title,
      key: instrument === 'bateria' ? 'Rítmico' : rootKey,
      bpm,
      durationSeconds: 30,
    });
    commitProgress(updated);
    notify(`Sessão registrada no histórico pedagógico (${instrument.toUpperCase()})!`);
  };

  const playScaleAudio = () => {
    const baseOct = instrument === 'baixo' ? 2 : 4;
    const baseMidi = noteToMidi(`${activeScale.root}${baseOct}`);
    const freqs = [...activeScale.intervals.map((i) => baseMidi + i), baseMidi + 12].map((m) =>
      440 * Math.pow(2, (m - 69) / 12)
    );
    playNoteSequenceWithTempo(freqs, instrument === 'bateria' ? 'teclado' : instrument, bpm, slowMode ? 0.65 : 1, loopEnabled, (idx) => {
      if (instrument === 'teclado') {
        setActiveMidi(keyboardScaleEntries[idx]?.key.midi ?? null);
      }
    }, () => setActiveMidi(null));
  };

  const playSoloAudio = () => {
    playGeneratedSolo(
      generatedSolo,
      bpm,
      slowMode ? 0.65 : 1,
      loopEnabled,
      (idx) => {
        if (instrument === 'bateria') {
          setActiveDrumStep(idx);
        } else {
          const st = generatedSolo.steps[idx];
          if (st) {
            setActivePlayNote({ stringNumber: st.stringNumber, fret: st.fret });
            setActiveMidi(st.midi);
          }
        }
      },
      () => {
        setActivePlayNote(null);
        setActiveMidi(null);
        setActiveDrumStep(null);
      }
    );
  };

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 bg-[#25252A] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg border border-white/15 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* TOP WORKBENCH BAR */}
      <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#7B1E2B]">
              Motor Musical Multinstrumentista • V1.0
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-[#25252A]">
              Laboratório Harmônico, Técnico e Rítmico
            </h2>
          </div>

          {/* Tempo, Slow Mode, Loop, Stop */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-[#25252A]">
              <button
                type="button"
                onClick={() => setBpm((b) => Math.max(40, b - 5))}
                className="px-1.5 py-0.5 rounded hover:bg-white cursor-pointer"
                aria-label="Diminuir BPM"
              >
                -
              </button>
              <span>{bpm} BPM</span>
              <button
                type="button"
                onClick={() => setBpm((b) => Math.min(220, b + 5))}
                className="px-1.5 py-0.5 rounded hover:bg-white cursor-pointer"
                aria-label="Aumentar BPM"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                slowMode
                  ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                  : 'bg-[#F8F7F4] text-[#4D4D54] border-[#D9D9D9] hover:text-[#25252A]'
              }`}
              title="Estudo lento a 65% do andamento"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Lento (0.65x)</span>
            </button>

            <button
              type="button"
              onClick={() => setLoopEnabled((l) => !l)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                loopEnabled
                  ? 'bg-[#25252A] text-white border-[#25252A]'
                  : 'bg-[#F8F7F4] text-[#4D4D54] border-[#D9D9D9] hover:text-[#25252A]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Loop</span>
            </button>

            <button
              type="button"
              onClick={handleStopAudio}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#D9D9D9] bg-white hover:bg-[#F5E8EA] text-[#7B1E2B] transition cursor-pointer flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Parar Áudio</span>
            </button>
          </div>
        </div>

        {/* Instrument Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {INSTRUMENT_TABS.map((inst) => (
            <button
              key={inst.id}
              type="button"
              onClick={() => {
                handleStopAudio();
                setInstrument(inst.id);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-2 cursor-pointer ${
                instrument === inst.id
                  ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-xs'
                  : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9] hover:bg-[#F5E8EA]'
              }`}
            >
              {inst.id === 'teclado' ? (
                <Piano className="w-3.5 h-3.5" />
              ) : inst.id === 'bateria' ? (
                <Drum className="w-3.5 h-3.5" />
              ) : (
                <Guitar className="w-3.5 h-3.5" />
              )}
              <span>{inst.label}</span>
            </button>
          ))}
        </div>

        {/* Context Bar: Key / Tuning / Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ECE8E1]">
          <div className="flex flex-wrap items-center gap-2">
            {instrument !== 'bateria' && (
              <>
                <label className="text-xs font-bold text-[#666672]">
                  Tonalidade:
                  <select
                    value={rootKey}
                    onChange={(e) => setRootKey(e.target.value)}
                    className="ml-1.5 bg-[#F8F7F4] border border-[#D9D9D9] rounded-lg px-2 py-1 text-xs font-bold text-[#25252A]"
                  >
                    {CHROMATIC_SHARPS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setShowPtLabels((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#4D4D54] hover:text-[#25252A] cursor-pointer"
                >
                  Notação: {showPtLabels ? 'Português (Dó-Ré-Mi)' : 'Cifras (C-D-E)'}
                </button>
              </>
            )}

            {instrument === 'violao' && (
              <select
                value={violaoTuning}
                onChange={(e) => setViolaoTuning(e.target.value as ViolaoTuningId)}
                className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-lg px-2.5 py-1 text-xs font-bold text-[#25252A]"
              >
                {Object.values(VIOLAO_TUNINGS).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.namePt}
                  </option>
                ))}
              </select>
            )}

            {instrument === 'guitarra' && (
              <select
                value={guitarTuning}
                onChange={(e) => setGuitarTuning(e.target.value as GuitarTuningId)}
                className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-lg px-2.5 py-1 text-xs font-bold text-[#25252A]"
              >
                {Object.values(GUITAR_TUNINGS).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            {instrument === 'baixo' && (
              <select
                value={bassTuning}
                onChange={(e) => setBassTuning(e.target.value as BassTuningId)}
                className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-lg px-2.5 py-1 text-xs font-bold text-[#25252A]"
              >
                {Object.values(BASS_TUNINGS).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.namePt}
                  </option>
                ))}
              </select>
            )}

            {instrument === 'teclado' && (
              <select
                value={keyboardRange}
                onChange={(e) => setKeyboardRange(e.target.value as KeyboardRangePreset)}
                className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-lg px-2.5 py-1 text-xs font-bold text-[#25252A]"
              >
                {Object.values(KEYBOARD_RANGE_PRESETS).map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.namePt}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {MODE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  mode === tab.id
                    ? 'bg-[#25252A] text-white'
                    : 'bg-[#F8F7F4] text-[#4D4D54] hover:bg-[#F5E8EA] hover:text-[#25252A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN MODE WORKSPACE */}
      {mode === 'notas_intervalos' && (
        <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
          {instrument === 'bateria' ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-black text-[#25252A]">
                  Métrica, Subdivisões & Polirritmia (Bateria)
                </h3>
                <p className="text-xs text-[#666672] mt-1">
                  A bateria opera por pulso, subdivisões (colcheia, tercina, semicolcheia, sextina), coordenação de 4 membros e polirritmia — sem acordes harmônicos.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {getDrumExercisesByCategory('polirritmia')
                  .concat(getDrumExercisesByCategory('rudimento'))
                  .map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDrumId(d.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        activeDrumUnit.id === d.id
                          ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                          : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9]'
                      }`}
                    >
                      {d.title}
                    </button>
                  ))}
              </div>
              <InteractiveDrumGridCanvas unit={activeDrumUnit} activeStepIndex={activeDrumStep} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    playDrumExercisePattern(
                      activeDrumUnit,
                      bpm,
                      slowMode ? 0.65 : 1,
                      loopEnabled,
                      setActiveDrumStep,
                      () => setActiveDrumStep(null)
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold hover:bg-[#5E1621] flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Ouvir Padrão Rítmico</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQueueItem(buildPracticeItemFromDrumUnit(activeDrumUnit, bpm))}
                  className="px-4 py-2 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] hover:bg-[#F5E8EA] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Enviar para Sequência</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* 12-Note Selector */}
                <div className="space-y-3">
                  <h3 className="text-base font-black text-[#25252A]">
                    12 Notas Cromáticas & Localização no Instrumento
                  </h3>
                  <div className="grid grid-cols-6 gap-1.5">
                    {CHROMATIC_SHARPS.map((noteName, idx) => {
                      const freq = noteOctaveToFrequencyHz(noteName, 4);
                      return (
                        <button
                          key={noteName}
                          type="button"
                          onClick={() => {
                            setSelectedNoteIdx(idx);
                            setRootKey(noteName);
                            playSingleNoteForInstrument(freq, instrument, 1.3);
                          }}
                          className={`py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            selectedNoteIdx === idx
                              ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                              : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9] hover:bg-[#F5E8EA]'
                          }`}
                        >
                          {noteName}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[#666672]">
                    Nota ativa: <strong className="text-[#25252A]">{CHROMATIC_SHARPS[selectedNoteIdx]}4</strong> •{' '}
                    Frequência exata (A4=440Hz):{' '}
                    <strong className="font-mono text-[#7B1E2B]">
                      {noteOctaveToFrequencyHz(CHROMATIC_SHARPS[selectedNoteIdx], 4).toFixed(2)} Hz
                    </strong>
                  </p>
                </div>

                {/* Interval Matrix (Simples + Compostos) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-[#25252A]">
                      Intervalos Simples e Compostos a partir de {rootKey}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const baseMidi = noteToMidi(`${rootKey}4`);
                        const targetMidi = baseMidi + selectedIntervalSemis;
                        playNoteSequenceWithTempo(
                          [
                            440 * Math.pow(2, (baseMidi - 69) / 12),
                            440 * Math.pow(2, (targetMidi - 69) / 12),
                          ],
                          instrument,
                          bpm,
                          slowMode ? 0.65 : 1,
                          false
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#7B1E2B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Ouvir Intervalo</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {MUSIC_INTERVALS.map((iv) => {
                      const targetNote = transposeNoteName(rootKey, iv.semitones);
                      return (
                        <button
                          key={iv.id}
                          type="button"
                          onClick={() => setSelectedIntervalSemis(iv.semitones)}
                          className={`p-2 rounded-lg border text-left text-[11px] transition cursor-pointer ${
                            selectedIntervalSemis === iv.semitones
                              ? 'bg-[#25252A] text-white border-[#25252A]'
                              : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9]'
                          }`}
                        >
                          <div className="font-mono font-bold">{iv.shortLabel}</div>
                          <div className="opacity-80">{targetNote}</div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[#4D4D54]">
                    {getIntervalBySemitones(selectedIntervalSemis).namePt} ({selectedIntervalSemis} semitons) →{' '}
                    <strong>{transposeNoteName(rootKey, selectedIntervalSemis)}</strong>
                  </p>
                </div>
              </div>

              {/* Instrument Visualizer */}
              {instrument === 'teclado' ? (
                <InteractivePianoCanvas
                  rangePreset={keyboardRange}
                  activeMidi={activeMidi}
                  highlightedMidis={[
                    { midi: noteToMidi(`${rootKey}4`), label: 'R', hand: 'LH' },
                    {
                      midi: noteToMidi(`${rootKey}4`) + selectedIntervalSemis,
                      label: getIntervalBySemitones(selectedIntervalSemis).shortLabel,
                      hand: 'RH',
                    },
                  ]}
                />
              ) : (
                <InteractiveFretboardCanvas
                  instrument={instrument}
                  tuningStrings={activeTuningStrings}
                  highlightedNotes={highlightedSingleNoteNeck}
                  showPtLabels={showPtLabels}
                />
              )}
            </>
          )}
        </div>
      )}

      {mode === 'escalas_campo' && (
        <div className="space-y-5">
          {instrument === 'bateria' ? (
            <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-[#25252A]">
                    Rudimentos, Sticking & Coordenação dos 4 Membros
                  </h3>
                  <p className="text-xs text-[#666672]">
                    Substitui escalas melódicas pelo equivalente técnico da bateria: rudimentos com sticking, dinâmica e independência.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleLogSession(`Bateria — ${activeDrumUnit.title}`)}
                  className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#7B1E2B] cursor-pointer"
                >
                  Registrar Estudo
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {getDrumExercisesByCategory('rudimento')
                  .concat(getDrumExercisesByCategory('coordenacao'))
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setSelectedDrumId(u.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        activeDrumUnit.id === u.id
                          ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                          : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9]'
                      }`}
                    >
                      {u.title}
                    </button>
                  ))}
              </div>
              <InteractiveDrumGridCanvas unit={activeDrumUnit} activeStepIndex={activeDrumStep} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    playDrumExercisePattern(
                      activeDrumUnit,
                      bpm,
                      slowMode ? 0.65 : 1,
                      loopEnabled,
                      setActiveDrumStep,
                      () => setActiveDrumStep(null)
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Executar Rudimento</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQueueItem(buildPracticeItemFromDrumUnit(activeDrumUnit, bpm))}
                  className="px-4 py-2 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Enviar para Prática</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Scale Explorer */}
              <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-[#25252A]">
                      {activeScale.namePt} em {activeScale.root}
                    </h3>
                    <p className="text-xs text-[#666672]">{activeScale.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedScaleId}
                      onChange={(e) => setSelectedScaleId(e.target.value)}
                      className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-3 py-1.5 text-xs font-bold text-[#25252A]"
                    >
                      {MUSIC_SCALES_CATALOG.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.namePt}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={playScaleAudio}
                      className="px-3.5 py-1.5 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Ouvir Escala</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const baseMidi = noteToMidi(`${activeScale.root}4`);
                        const freqs = activeScale.intervals.map((i) => 440 * Math.pow(2, (baseMidi + i - 69) / 12));
                        handleQueueItem(buildPracticeItemFromScale(activeScale, instrument, freqs, bpm));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Praticar</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {activeScale.notes.map((n, i) => (
                    <div
                      key={`${n}-${i}`}
                      className="px-3 py-1.5 rounded-lg bg-[#F8F7F4] border border-[#D9D9D9] font-mono font-bold text-[#25252A]"
                    >
                      <span className="text-[#7B1E2B] mr-1">{activeScale.degrees[i]}:</span>
                      {showPtLabels ? activeScale.notesPt[i] : n}
                    </div>
                  ))}
                </div>

                {instrument === 'teclado' ? (
                  <InteractivePianoCanvas
                    rangePreset={keyboardRange}
                    activeMidi={activeMidi}
                    highlightedMidis={keyboardScaleEntries.map((entry) => ({
                      midi: entry.key.midi,
                      label: `${entry.degree}(d${entry.fingerRh})`,
                      hand: 'RH',
                    }))}
                  />
                ) : (
                  <InteractiveFretboardCanvas
                    instrument={instrument}
                    tuningStrings={activeTuningStrings}
                    highlightedNotes={scaleNeckNotes}
                    showPtLabels={showPtLabels}
                  />
                )}
              </div>

              {/* Harmonic Field Engine */}
              <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-[#25252A]">
                      Campo Harmônico Completo de {rootKey}
                    </h3>
                    <p className="text-xs text-[#666672]">
                      Graus, funções tonais, modos gregos compatíveis, dominantes secundários e empréstimo modal.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={harmonicMode}
                      onChange={(e) => setHarmonicMode(e.target.value as typeof harmonicMode)}
                      className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
                    >
                      <option value="maior">Maior</option>
                      <option value="menor_natural">Menor Natural</option>
                      <option value="menor_harmonica">Menor Harmônica</option>
                      <option value="menor_melodica">Menor Melódica</option>
                    </select>
                    <select
                      value={harmonicDepth}
                      onChange={(e) => setHarmonicDepth(e.target.value as typeof harmonicDepth)}
                      className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
                    >
                      <option value="triades">Tríades</option>
                      <option value="tetrades">Tétrades (7ª)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  {harmonicField.degrees.map((deg) => (
                    <button
                      key={`${deg.degreeIndex}-${deg.chordSymbol}`}
                      type="button"
                      onClick={() => {
                        const calc = parseChordSymbolToCalculated(deg.chordSymbol, 3);
                        playChordForInstrument(calc.frequenciesHz, instrument, false);
                      }}
                      className="p-3 rounded-2xl bg-[#F8F7F4] hover:bg-[#F5E8EA] border border-[#D9D9D9] text-left transition cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#7B1E2B]">
                        <span>{deg.roman}</span>
                        <span className="uppercase">{deg.tonalFunction.slice(0, 4)}</span>
                      </div>
                      <div className="text-base font-black text-[#25252A]">{deg.chordSymbol}</div>
                      <div className="text-[10px] text-[#666672]">{deg.modeSuggestion}</div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] space-y-1.5">
                    <div className="font-bold text-[#7B1E2B]">Dominantes Secundários & Cadências</div>
                    {harmonicField.secondaryDominants.slice(0, 4).map((sd) => (
                      <div key={sd.dominantSymbol} className="text-[#4D4D54]">
                        <strong>{sd.dominantSymbol}</strong> ({sd.targetRoman}) → resolve em <strong>{sd.resolvesTo}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] space-y-1.5">
                    <div className="font-bold text-[#7B1E2B]">Empréstimo Modal & Substituições</div>
                    {harmonicField.modalBorrowing.slice(0, 3).map((mb) => (
                      <div key={mb.symbol} className="text-[#4D4D54]">
                        <strong>{mb.symbol}</strong> ({mb.roman}, {mb.sourceMode}) — nota cor: {mb.colorNote}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {mode === 'acordes_voicings' && (
        <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
          {instrument === 'bateria' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F5E8EA] border border-[#E8D3D6] text-xs text-[#5E1621]">
                <strong>Nota Pedagógica (Bateria):</strong> A bateria é um instrumento puramente rítmico e percussivo — não possui acordes harmônicos. Utilize esta área para explorar <strong>Grooves, Viradas, Polirritmias e Solos de Bateria</strong> reais.
              </div>
              <div className="flex flex-wrap gap-2">
                {validatedDrums.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedDrumId(u.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      activeDrumUnit.id === u.id
                        ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                        : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9]'
                    }`}
                  >
                    {u.title}
                  </button>
                ))}
              </div>
              <InteractiveDrumGridCanvas unit={activeDrumUnit} activeStepIndex={activeDrumStep} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    playDrumExercisePattern(
                      activeDrumUnit,
                      bpm,
                      slowMode ? 0.65 : 1,
                      loopEnabled,
                      setActiveDrumStep,
                      () => setActiveDrumStep(null)
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Ouvir Groove / Virada</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQueueItem(buildPracticeItemFromDrumUnit(activeDrumUnit, bpm))}
                  className="px-4 py-2 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Enviar para Prática</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleToggleFavorite(
                      `fav-${activeDrumUnit.id}`,
                      'groove_rudiment',
                      activeDrumUnit.title,
                      activeDrumUnit.description
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#7B1E2B] flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Favoritar</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xl font-black text-[#25252A]">
                        {calculatedChord.symbol} — {calculatedChord.namePt}
                      </h3>
                      <p className="text-xs text-[#666672] mt-0.5">
                        Notas: <strong>{calculatedChord.notes.join(' – ')}</strong> ({calculatedChord.degrees.join(' - ')})
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          playChordForInstrument(
                            instrument === 'teclado' && activeKbVoicing
                              ? activeKbVoicing.frequenciesHz
                              : activeFretShape
                              ? activeFretShape.stringNotes.map((n) => n.frequencyHz)
                              : calculatedChord.frequenciesHz,
                            instrument,
                            false
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const arp = buildChordArpeggio(rootKey, selectedQuality, { direction: 'asc_desc', octavesSpan: 1 });
                          handleQueueItem(buildPracticeItemFromArpeggio(arp, instrument, bpm));
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] cursor-pointer"
                      >
                        + Arpejo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (instrument === 'teclado' && activeKbVoicing) {
                            handleQueueItem(buildPracticeItemFromKeyboardVoicing(activeKbVoicing, bpm));
                          } else if (activeFretShape) {
                            handleQueueItem(buildPracticeItemFromFretboardChord(activeFretShape, bpm));
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Praticar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleFavorite(
                            `fav-chord-${instrument}-${calculatedChord.symbol}`,
                            'chord',
                            calculatedChord.symbol,
                            `${calculatedChord.namePt} (${calculatedChord.notes.join('-')})`
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#7B1E2B] cursor-pointer"
                      >
                        Favoritar
                      </button>
                    </div>
                  </div>

                  {/* Quality & Slash Bass Pickers */}
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 bg-[#F8F7F4] rounded-2xl border border-[#D9D9D9]">
                    {CHORD_QUALITY_LIST.map((qId) => (
                      <button
                        key={qId}
                        type="button"
                        onClick={() => setSelectedQuality(qId)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                          selectedQuality === qId
                            ? 'bg-[#7B1E2B] text-white'
                            : 'bg-white text-[#25252A] border border-[#D9D9D9]'
                        }`}
                      >
                        {MUSIC_CHORD_FORMULAS[qId].symbolSuffix || 'M'}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#666672]">Baixo / Inversão (Slash):</span>
                    <select
                      value={slashBass}
                      onChange={(e) => setSlashBass(e.target.value)}
                      className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-lg px-2 py-1 text-xs font-bold text-[#25252A]"
                    >
                      <option value="">Fundamental ({rootKey})</option>
                      {CHROMATIC_SHARPS.map((n) => (
                        <option key={`slash-${n}`} value={n}>
                          /{n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Reverse Chord Identifier */}
                <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] space-y-2">
                  <label className="text-xs font-bold text-[#7B1E2B] block">
                    Identificador Reverso de Acordes (Notas → Cifra)
                  </label>
                  <input
                    type="text"
                    value={reverseInput}
                    onChange={(e) => setReverseInput(e.target.value)}
                    placeholder="Ex: C E G B"
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#D9D9D9] text-xs font-mono font-bold text-[#25252A]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {reverseIdentified.map((res) => (
                      <button
                        key={res.symbol}
                        type="button"
                        onClick={() => {
                          setRootKey(res.root);
                          setSelectedQuality(res.qualityId);
                        }}
                        className="px-2 py-1 rounded-md bg-white border border-[#D9D9D9] text-[11px] font-bold text-[#25252A] hover:border-[#7B1E2B] cursor-pointer"
                      >
                        {res.symbol}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Voicing / Shape Selector */}
              {instrument === 'teclado' ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {keyboardVoicings.map((v, i) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedShapeIndex(i)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          selectedShapeIndex === i
                            ? 'bg-[#25252A] text-white border-[#25252A]'
                            : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9]'
                        }`}
                      >
                        {v.inversionName}
                      </button>
                    ))}
                  </div>
                  <InteractivePianoCanvas
                    rangePreset={keyboardRange}
                    activeVoicing={activeKbVoicing}
                    activeMidi={activeMidi}
                  />
                </>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {fretboardShapes.map((shape, idx) => (
                      <button
                        key={shape.id}
                        type="button"
                        onClick={() => setSelectedShapeIndex(idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          selectedShapeIndex === idx
                            ? 'bg-[#25252A] text-white border-[#25252A]'
                            : 'bg-[#F8F7F4] text-[#25252A] border-[#D9D9D9]'
                        }`}
                      >
                        Pos {idx + 1} • {shape.cagedForm ? `CAGED ${shape.cagedForm}` : shape.voicingTag} (c.{shape.baseFret})
                      </button>
                    ))}
                    {fretboardShapes.length === 0 && (
                      <span className="text-xs text-[#666672]">
                        Nenhuma abertura física fechada disponível nesta afinação/extensão — experimente outra qualidade ou região.
                      </span>
                    )}
                  </div>
                  <InteractiveFretboardCanvas
                    instrument={instrument}
                    tuningStrings={activeTuningStrings}
                    activeChord={activeFretShape}
                    showPtLabels={showPtLabels}
                  />
                  {activeFretShape && (
                    <p className="text-xs text-[#4D4D54]">
                      <strong>Dica Técnica:</strong> {activeFretShape.tips}
                    </p>
                  )}

                  {instrument === 'violao' && (
                    <div className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs space-y-1">
                      <div className="font-bold text-[#7B1E2B]">Padrões P-I-M-A para Violão</div>
                      {VIOLAO_FINGERPICKING_PATTERNS.map((pat) => (
                        <div key={pat.id} className="text-[#4D4D54]">
                          <strong>{pat.namePt}</strong> ({pat.timeSignature}): <code className="font-mono">{pat.pimaSequence.join(' ')}</code>
                        </div>
                      ))}
                    </div>
                  )}

                  {instrument === 'baixo' && bassLinePreview && (
                    <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#7B1E2B]">
                          Gerador de Linha de Contrabaixo ({bassTuning})
                        </span>
                        <select
                          value={bassLineStyle}
                          onChange={(e) => setBassLineStyle(e.target.value as BassLinePattern['technique'])}
                          className="bg-white border border-[#D9D9D9] rounded-lg px-2 py-1 text-xs font-bold"
                        >
                          <option value="walking_bass">Walking Bass</option>
                          <option value="groove">Groove / Pocket</option>
                          <option value="slap_pop">Slap & Pop</option>
                          <option value="ghost_notes">Ghost Notes</option>
                          <option value="slides">Slides</option>
                        </select>
                      </div>
                      <pre className="p-3 rounded-xl bg-[#1A1A20] text-[#F8F7F4] text-xs font-mono overflow-x-auto">
                        {bassLinePreview.tablatureText}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {mode === 'solos_improvisacao' && (
        <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black text-[#25252A]">{generatedSolo.title}</h3>
              <p className="text-xs text-[#666672]">{generatedSolo.notationSummary}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={playSoloAudio}
                className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Tocar Solo / Frase</span>
              </button>
              <button
                type="button"
                onClick={() => handleQueueItem(buildPracticeItemFromPhraseOrSolo(generatedSolo))}
                className="px-3.5 py-2 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#25252A] flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enviar para Prática</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleToggleFavorite(
                    `fav-solo-${instrument}-${selectedStyleId}-${rootKey}`,
                    'phrase_solo',
                    generatedSolo.title,
                    generatedSolo.notationSummary
                  )
                }
                className="px-3 py-2 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#7B1E2B] cursor-pointer"
              >
                Favoritar
              </button>
            </div>
          </div>

          {/* Solo Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            <label className="font-bold text-[#666672]">
              Estilo
              <select
                value={selectedStyleId}
                onChange={(e) => setSelectedStyleId(e.target.value)}
                className="mt-1 w-full bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
              >
                {MUSICAL_STYLES_CATALOG.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.namePt}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-bold text-[#666672]">
              Nível
              <select
                value={soloLevel}
                onChange={(e) => setSoloLevel(e.target.value as SkillLevelId)}
                className="mt-1 w-full bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
              >
                <option value="iniciante">Iniciante</option>
                <option value="intermediario">Intermediário</option>
                <option value="avancado">Avançado</option>
              </select>
            </label>
            <label className="font-bold text-[#666672]">
              Região
              <select
                value={soloRegion}
                onChange={(e) => setSoloRegion(e.target.value as typeof soloRegion)}
                className="mt-1 w-full bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
              >
                <option value="aberta">Aberta (0–5)</option>
                <option value="media">Média (5–10)</option>
                <option value="aguda">Aguda (10–17)</option>
              </select>
            </label>
            <label className="font-bold text-[#666672]">
              Técnica
              <select
                value={soloTechnique}
                onChange={(e) => setSoloTechnique(e.target.value as typeof soloTechnique)}
                className="mt-1 w-full bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
              >
                <option value="normal">Palhetada / Normal</option>
                <option value="bend">Bend</option>
                <option value="vibrato">Vibrato</option>
                <option value="slide">Slide</option>
                <option value="hammer">Hammer-On</option>
                <option value="pull">Pull-Off</option>
                <option value="legato">Legato</option>
                <option value="slap">Slap</option>
                <option value="pop">Pop</option>
              </select>
            </label>
            <label className="font-bold text-[#666672]">
              Transposição
              <select
                value={transposeSemitones}
                onChange={(e) => setTransposeSemitones(Number(e.target.value))}
                className="mt-1 w-full bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#25252A]"
              >
                {[-5, -3, -2, -1, 0, 1, 2, 3, 5, 7].map((st) => (
                  <option key={st} value={st}>
                    {st === 0 ? 'Original (0)' : `${st > 0 ? '+' : ''}${st} semitons`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Measure-by-measure Harmonia + Escala + Notas-alvo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {improvRoadmap.measurePlan.map((m) => (
              <div key={m.measureNumber} className="p-3 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs space-y-1">
                <div className="flex items-center justify-between font-mono font-bold text-[#7B1E2B]">
                  <span>Compasso {m.measureNumber}</span>
                  <span>{m.romanNumeral}</span>
                </div>
                <div className="text-base font-black text-[#25252A]">{m.chordSymbol}</div>
                <div className="text-[#4D4D54]">Escala: <strong>{m.primaryScale}</strong></div>
                <div className="text-[#4D4D54]">Alvos (3ª/7ª): <strong>{m.targetNotes.join(', ')}</strong></div>
                {m.voiceLeadingHint && <div className="text-[11px] text-[#666672]">{m.voiceLeadingHint}</div>}
              </div>
            ))}
          </div>

          {/* Instrument Output */}
          {instrument === 'bateria' && generatedSolo.drumCompanion ? (
            <InteractiveDrumGridCanvas unit={generatedSolo.drumCompanion} activeStepIndex={activeDrumStep} />
          ) : instrument === 'teclado' ? (
            <InteractivePianoCanvas
              rangePreset={keyboardRange}
              activeMidi={activeMidi}
              highlightedMidis={generatedSolo.steps.map((s) => ({
                midi: s.midi,
                label: s.note,
                hand: s.hand || 'RH',
              }))}
            />
          ) : (instrument === 'violao' || instrument === 'guitarra' || instrument === 'baixo') ? (
            <>
              <InteractiveFretboardCanvas
                instrument={instrument}
                tuningStrings={activeTuningStrings}
                highlightedNotes={generatedSolo.steps
                  .filter((s) => s.stringNumber !== undefined && s.fret !== undefined)
                  .map((s) => ({
                    stringIndex: activeTuningStrings.length - (s.stringNumber || 1),
                    stringNumber: s.stringNumber || 1,
                    fret: s.fret || 0,
                    note: s.note,
                    notePt: s.note,
                    octave: s.octave,
                    midi: s.midi,
                    frequencyHz: s.frequencyHz,
                    isRoot: s.isChordTarget,
                  }))}
                activePlayNote={activePlayNote}
                showPtLabels={showPtLabels}
              />
              {generatedSolo.tablatureText && (
                <pre className="p-4 rounded-2xl bg-[#1A1A20] text-[#F8F7F4] text-xs font-mono overflow-x-auto">
                  {generatedSolo.tablatureText}
                </pre>
              )}
            </>
          ) : null}

          {instrument === 'guitarra' && (
            <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] space-y-2">
              <div className="text-xs font-bold text-[#7B1E2B]">
                Riffs Técnicos de Guitarra (Bend, Legato, Sweep, Tapping, Drop D)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {getGuitarTechniqueLibraryRiffs().map((riff) => (
                  <div key={riff.id} className="p-3 bg-white rounded-xl border border-[#D9D9D9] text-xs space-y-1">
                    <div className="font-bold text-[#25252A]">{riff.title}</div>
                    <div className="text-[#666672]">{riff.description}</div>
                    <pre className="p-2 bg-[#1A1A20] text-[#F8F7F4] rounded-lg font-mono text-[10px] overflow-x-auto">
                      {riff.tablatureText}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'estilos' && (
        <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black text-[#25252A]">
                Catálogo de 20 Estilos Musicais Aplicados aos 5 Instrumentos
              </h3>
              <p className="text-xs text-[#666672]">
                Cada estilo adapta progressão, escalas, BPM típico e foco técnico específico para {INSTRUMENT_TABS.find((i) => i.id === instrument)?.label}.
              </p>
            </div>
            <select
              value={styleCategoryFilter}
              onChange={(e) => setStyleCategoryFilter(e.target.value)}
              className="bg-[#F8F7F4] border border-[#D9D9D9] rounded-xl px-3 py-1.5 text-xs font-bold text-[#25252A]"
            >
              <option value="todos">Todas as Categorias (20)</option>
              <option value="brasileiro">Música Brasileira</option>
              <option value="jazz_blues_soul">Jazz, Blues, Soul & Funk</option>
              <option value="rock_metal">Rock & Metal</option>
              <option value="pop_worship_country">Pop, Gospel, Worship & Country</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {MUSICAL_STYLES_CATALOG.filter(
              (st) => styleCategoryFilter === 'todos' || st.category === styleCategoryFilter
            ).map((style) => {
              const app = style.instrumentApplications[instrument];
              const prog = buildStyleProgressionInKey(style.id, rootKey);
              return (
                <div
                  key={style.id}
                  className={`p-4 rounded-2xl border transition space-y-2 ${
                    selectedStyleId === style.id
                      ? 'bg-[#FAF1F2] border-[#7B1E2B]'
                      : 'bg-[#F8F7F4] border-[#D9D9D9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm font-black text-[#25252A]">{style.namePt}</strong>
                    <span className="text-[11px] font-mono font-bold text-[#7B1E2B]">
                      {style.typicalBpmRange[0]}–{style.typicalBpmRange[1]} BPM • {style.typicalTimeSignatures.join('/')}
                    </span>
                  </div>
                  <p className="text-xs text-[#4D4D54]">{style.rhythmicFeel}</p>
                  <div className="text-xs font-mono font-bold text-[#25252A]">
                    Progressão em {rootKey}: {prog.join(' → ')}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#E5E2DC] text-xs space-y-1">
                    <div className="font-bold text-[#7B1E2B]">Aplicação ({instrument}): {app.focus}</div>
                    <div className="text-[#666672]">{app.voicingOrGrooveHint}</div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStyleId(style.id);
                        setBpm(Math.round((style.typicalBpmRange[0] + style.typicalBpmRange[1]) / 2));
                        setMode('solos_improvisacao');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#7B1E2B] text-white text-xs font-bold cursor-pointer"
                    >
                      Gerar Solo / Groove no Estilo
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleFavorite(`fav-style-${style.id}`, 'style', style.namePt, app.focus)
                      }
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#D9D9D9] text-xs font-bold text-[#25252A] cursor-pointer"
                    >
                      Favoritar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SEQUÊNCIA DE PRÁTICA & FAVORITOS */}
      <div className="bg-white border border-[#D9D9D9] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-[#7B1E2B]" />
            <div>
              <h3 className="text-base font-black text-[#25252A]">
                Sequência de Prática & Favoritos ({sequenceQueue.length} na fila • {favorites.length} favoritos)
              </h3>
              <p className="text-xs text-[#666672]">
                Itens salvos com andamento, instrumento e tablatura/notação integrados ao seu progresso.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleLogSession(`Estudo Livre (${instrument})`)}
              className="px-3 py-1.5 rounded-xl bg-[#25252A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Concluir & Registrar Estudo</span>
            </button>
            {sequenceQueue.length > 0 && (
              <button
                type="button"
                onClick={() => commitProgress(clearPracticeQueue())}
                className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs font-bold text-[#7B1E2B] cursor-pointer"
              >
                Limpar Fila
              </button>
            )}
          </div>
        </div>

        {sequenceQueue.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sequenceQueue.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#D9D9D9] text-xs space-y-2 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between font-mono font-bold text-[#7B1E2B]">
                    <span>{item.instrument.toUpperCase()} • {item.kind}</span>
                    <span>{item.bpm} BPM</span>
                  </div>
                  <div className="font-bold text-sm text-[#25252A] mt-0.5">{item.title}</div>
                  <div className="text-[#666672] mt-0.5 line-clamp-2">{item.payloadSummary}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E5E2DC]">
                  {item.instrument === 'bateria' ? (
                    <button
                      type="button"
                      onClick={() => {
                        const rawId = item.id.replace(/^me-drum-/, '');
                        const drumUnit = getValidatedDrumCatalog().find((u) => u.id === rawId);
                        if (drumUnit) {
                          playDrumExercisePattern(drumUnit, item.bpm, slowMode ? 0.65 : 1, false);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#7B1E2B] text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Tocar Groove</span>
                    </button>
                  ) : item.frequenciesHz && item.frequenciesHz.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        playNoteSequenceWithTempo(item.frequenciesHz || [], item.instrument, item.bpm, slowMode ? 0.65 : 1, false)
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#7B1E2B] text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Tocar</span>
                    </button>
                  ) : null}
                  {onOpenMetronomeAtBpm && (
                    <button
                      type="button"
                      onClick={() => onOpenMetronomeAtBpm(item.bpm)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#D9D9D9] font-bold text-[#25252A] flex items-center gap-1 cursor-pointer"
                    >
                      <Compass className="w-3 h-3" />
                      <span>Metrônomo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => commitProgress(removeItemFromPracticeQueue(item.id))}
                    className="ml-auto p-1.5 rounded-lg text-[#666672] hover:text-[#7B1E2B] cursor-pointer"
                    aria-label="Remover item da fila"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-dashed border-[#D9D9D9] text-xs text-[#666672] text-center">
            Nenhum item na fila ainda. Clique em <strong>+ Praticar / Enviar para Prática</strong> em qualquer acorde, escala, arpejo, solo ou groove acima.
          </div>
        )}

        {favorites.length > 0 && (
          <div className="pt-2 border-t border-[#ECE8E1]">
            <div className="text-xs font-bold text-[#666672] mb-2">Favoritos Salvos ({favorites.length})</div>
            <div className="flex flex-wrap gap-2">
              {favorites.slice(0, 12).map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => {
                    setInstrument(fav.instrument);
                    if (fav.key !== 'Rítmico') setRootKey(fav.key);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF1F2] border border-[#E8D3D6] text-xs font-bold text-[#7B1E2B] flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3 h-3" />
                  <span>{fav.title} ({fav.instrument})</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
