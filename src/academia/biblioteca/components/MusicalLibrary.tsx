import React, { Suspense, lazy, useEffect, useState } from 'react';
import { InstrumentId, OFFICIAL_INSTRUMENTS_META } from '../types/instrumentTypes';
import { GuitarChordPosition } from '../instruments/guitarra/guitarTypes';
import type { GuitarLibraryTarget } from './GuitarLibraryView';
import { InstrumentLibrarySelector } from './InstrumentLibrarySelector';
import { ChordSearch } from './ChordSearch';
import { ChordDiagram } from './ChordDiagram';
import { KeyboardDiagram } from './KeyboardDiagram';
import { RhythmDiagram } from './RhythmDiagram';

import { VIOLAO_CHORDS_LIBRARY } from '../instruments/violao/violaoLibrary';
import { BASS_CHORDS_LIBRARY } from '../instruments/baixo/bassLibrary';
import { KEYBOARD_CHORDS_LIBRARY } from '../instruments/teclado/keyboardLibrary';
import { DRUMS_RHYTHMS_LIBRARY } from '../instruments/bateria/drumsLibrary';
import { Sparkles, BookOpen, Layers } from 'lucide-react';

const GuitarLibraryView = lazy(() =>
  import('./GuitarLibraryView').then((mod) => ({ default: mod.GuitarLibraryView }))
);

const MusicEngineWorkbench = lazy(() =>
  import('../../music-engine/components/MusicEngineWorkbench').then((mod) => ({
    default: mod.MusicEngineWorkbench,
  }))
);

interface MusicalLibraryProps {
  initialInstrument?: InstrumentId;
  initialGuitarTarget?: GuitarLibraryTarget | null;
  onPracticeGuitarPosition?: (position: GuitarChordPosition) => void;
  onReturnToPractice?: () => void;
  showReturnToPractice?: boolean;
}

export const MusicalLibrary: React.FC<MusicalLibraryProps> = ({
  initialInstrument = 'violao',
  initialGuitarTarget = null,
  onPracticeGuitarPosition,
  onReturnToPractice,
  showReturnToPractice = false,
}) => {
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentId>(
    initialGuitarTarget ? 'guitarra' : initialInstrument
  );
  const [libraryViewMode, setLibraryViewMode] = useState<'catalog' | 'motor'>('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('todos');

  useEffect(() => {
    if (initialGuitarTarget) {
      setSelectedInstrument('guitarra');
    } else if (initialInstrument) {
      setSelectedInstrument(initialInstrument);
    }
  }, [initialInstrument, initialGuitarTarget]);

  const categories = [
    { id: 'todos', label: 'Todos os Itens' },
    { id: 'maior', label: 'Maiores' },
    { id: 'menor', label: 'Menores' },
    { id: 'pestana', label: 'Pestanas' },
    { id: 'setima', label: 'Sétimas' },
    { id: 'power', label: 'Power Chords' },
    { id: 'extensoes', label: 'Extensões & Drop 2' },
  ];

  // Filter items based on selected instrument (non-guitar instruments)
  let itemsToDisplay: any[] = [];
  if (selectedInstrument === 'violao') itemsToDisplay = VIOLAO_CHORDS_LIBRARY;
  else if (selectedInstrument === 'baixo') itemsToDisplay = BASS_CHORDS_LIBRARY;
  else if (selectedInstrument === 'teclado') itemsToDisplay = KEYBOARD_CHORDS_LIBRARY;
  else if (selectedInstrument === 'bateria') itemsToDisplay = DRUMS_RHYTHMS_LIBRARY;

  const filteredItems = itemsToDisplay.filter((item) => {
    const symbol = item.symbol || item.name || '';
    const namePt = item.namePt || '';
    const matchesSearch =
      symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
      namePt.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategory === 'todos' || item.category === selectedCategory || item.genre === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const meta = OFFICIAL_INSTRUMENTS_META[selectedInstrument];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#D9D9D9] rounded-3xl p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-2xl bg-[#F5E8EA] text-[#7B1E2B]">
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#4D4D54] max-w-2xl font-medium leading-relaxed">
            Explore bibliotecas especializadas para Violão, Guitarra, Contrabaixo, Teclado/Piano e Bateria com dados musicais precisos, digitações, inversões e áudio interativo.
          </p>
          <div className="flex items-center gap-1.5 bg-[#F8F7F4] p-1 rounded-xl border border-[#D9D9D9]">
            <button
              type="button"
              onClick={() => setLibraryViewMode('catalog')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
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
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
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

        {/* Instrument Selector */}
        {libraryViewMode === 'catalog' && (
          <div className="pt-2">
            <InstrumentLibrarySelector
              selectedInstrument={selectedInstrument}
              onSelectInstrument={(inst) => {
                setSelectedInstrument(inst);
                setSearchTerm('');
                setSelectedCategory('todos');
              }}
            />
          </div>
        )}
      </div>

      {libraryViewMode === 'motor' ? (
        <Suspense
          fallback={
            <div className="bg-white border border-[#D9D9D9] rounded-2xl p-8 text-center text-sm font-semibold text-[#666672]">
              Carregando Motor Musical Multinstrumentista...
            </div>
          }
        >
          <MusicEngineWorkbench initialInstrument={selectedInstrument} />
        </Suspense>
      ) : selectedInstrument === 'guitarra' ? (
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
      ) : (
        <>
          {/* Search & Filters */}
          <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-[#25252A]">
                  Acervo de {meta.namePlural}
                </h3>
                <p className="text-xs text-[#666672] font-medium">{meta.description}</p>
              </div>
              <span className="text-xs font-mono-code font-bold px-3 py-1.5 rounded-xl bg-[#F8F7F4] text-[#7B1E2B] border border-[#D9D9D9] w-fit">
                {filteredItems.length} itens encontrados
              </span>
            </div>

            {selectedInstrument !== 'bateria' && selectedInstrument !== 'teclado' && (
              <ChordSearch
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                categories={categories}
              />
            )}
          </div>

          {/* Grid of Items */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredItems.map((item, idx) => {
              if (selectedInstrument === 'teclado') {
                return (
                  <div key={`kb-${item.id}-${idx}`} className="space-y-4">
                    {item.inversions.map((inv: any, iIdx: number) => (
                      <div key={`inv-${iIdx}`} className="space-y-2">
                        <KeyboardDiagram
                          notes={inv.notes}
                          bassNote={inv.bassNote}
                          inversionName={`${item.symbol} - ${inv.name}`}
                        />
                        <p className="text-xs text-[#666672] font-medium px-2">{inv.description}</p>
                      </div>
                    ))}
                  </div>
                );
              }

              if (selectedInstrument === 'bateria') {
                return <RhythmDiagram key={`drum-${item.id}-${idx}`} rhythm={item} />;
              }

              return <ChordDiagram key={`chord-${item.id}-${idx}`} chord={item} size="md" />;
            })}

            {filteredItems.length === 0 && (
              <div className="col-span-full py-12 text-center bg-white border border-[#D9D9D9] rounded-3xl space-y-2">
                <Sparkles className="w-8 h-8 text-[#666672] mx-auto opacity-50" />
                <h4 className="text-base font-bold text-[#25252A]">Nenhum item encontrado</h4>
                <p className="text-xs text-[#666672]">Tente ajustar sua pesquisa ou categoria selecionada.</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
