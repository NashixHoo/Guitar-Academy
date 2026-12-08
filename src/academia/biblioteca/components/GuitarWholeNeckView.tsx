import React, { useMemo, useState } from 'react';
import {
  GuitarChordFamilyId,
  GuitarChordFormulaDef,
  GuitarChordPosition,
  GuitarTuningId,
} from '../instruments/guitarra/guitarTypes';
import {
  GUITAR_TUNINGS,
  resolveGuitarNoteAtFret,
  TWELVE_GUITAR_ROOTS,
} from '../instruments/guitarra/guitarChordEngine';
import { analyzeNoteHarmonicApplications } from '../instruments/guitarra/guitarPracticeEngine';
import { audioEngine } from '../../../audio/audioEngine';
import { Compass, Layers, Sparkles, Volume2 } from 'lucide-react';

interface GuitarWholeNeckViewProps {
  root: string;
  formula: GuitarChordFormulaDef;
  tuningId: GuitarTuningId;
  activePosition: GuitarChordPosition | null;
  onSelectChordTarget?: (root: string, familyId: GuitarChordFamilyId, positionId?: string) => void;
}

const SINGLE_INLAYS = new Set([3, 5, 7, 9, 15, 17]);

function getIntervalRoleColor(intervalLabel: string, isRoot: boolean): string {
  if (isRoot || intervalLabel === 'R') return '#7B1E2B'; // Fundamental
  if (['3', 'b3', '2', '4'].includes(intervalLabel)) return '#0F766E'; // Terças & Suspensões
  if (['5', 'b5', '#5'].includes(intervalLabel)) return '#25252A'; // Quintas
  if (['7', 'b7', 'bb7', '6'].includes(intervalLabel)) return '#1D4ED8'; // Sétimas & Sextas
  return '#7C3AED'; // Extensões e Alterações (9, 11, 13, b9, #9, #11, b13)
}

export const GuitarWholeNeckView: React.FC<GuitarWholeNeckViewProps> = ({
  root,
  formula,
  tuningId,
  activePosition,
  onSelectChordTarget,
}) => {
  const [neckViewMode, setNeckViewMode] = useState<'chord' | 'note_explorer'>('chord');
  const [neckLabelMode, setNeckLabelMode] = useState<'notes' | 'intervals'>('intervals');
  const [explorerNote, setExplorerNote] = useState<string>(root || 'C');
  const [lastClickedCell, setLastClickedCell] = useState<string | null>(null);

  const rootDef =
    TWELVE_GUITAR_ROOTS.find((r) => r.cipher === root || r.enharmonic === root) ||
    TWELVE_GUITAR_ROOTS[0];

  const tuning = GUITAR_TUNINGS[tuningId];

  const noteAnalysis = useMemo(
    () => analyzeNoteHarmonicApplications(explorerNote, tuningId),
    [explorerNote, tuningId]
  );

  // Mapa de semitons do acorde -> label do intervalo
  const chordToneMap = new Map<number, string>();
  formula.intervals.forEach((iv, idx) => {
    const semi = (rootDef.semitone + iv) % 12;
    chordToneMap.set(semi, formula.intervalLabels[idx] || '?');
  });

  // Conjunto de posições [stringIndex, fret] pertencentes ao voicing selecionado
  const activeCells = new Map<string, { finger: number; isRoot: boolean }>();
  if (activePosition) {
    activePosition.stringNotes.forEach((sn) => {
      activeCells.set(`${sn.stringIndex}:${sn.fret}`, {
        finger: sn.finger,
        isRoot: sn.isRoot,
      });
    });
  }

  // Ordem visual horizontal padrão: 1ª corda (índice 5) em cima até 6ª corda (índice 0) embaixo
  const visualStringOrder = [5, 4, 3, 2, 1, 0];

  const width = 1040;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 34;
  const stringGap = 28;
  const nutWidth = 44;
  const fretWidth = (width - padLeft - padRight - nutWidth) / 17;
  const boardHeight = stringGap * 5;
  const height = padTop + boardHeight + padBottom;

  const getFretCenterX = (fret: number) => {
    if (fret === 0) return padLeft + nutWidth * 0.45;
    return padLeft + nutWidth + (fret - 0.5) * fretWidth;
  };

  return (
    <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm sm:text-base font-black text-[#25252A]">
              {neckViewMode === 'chord'
                ? `Braço Completo (Casas 0–17) — ${rootDef.preferFlat && rootDef.enharmonic ? rootDef.enharmonic : rootDef.cipher}${formula.symbolSuffix}`
                : `Explorador Harmônico de Nota (Casas 0–17) — Nota ${noteAnalysis.note} (${noteAnalysis.notePt})`}
            </h4>
            <span className="text-[11px] font-mono-code font-bold px-2 py-0.5 rounded bg-[#F5E8EA] text-[#7B1E2B]">
              {tuning.name}
            </span>
          </div>
          <p className="text-xs text-[#666672] font-medium mt-0.5">
            {neckViewMode === 'chord'
              ? 'Cores diferenciadas por função intervalar (R, 3ª, 5ª, 7ª e Extensões). Clique em qualquer nota para ouvir.'
              : 'Selecione uma nota ou clique em qualquer casa do braço para ver todas as ocorrências e onde ela se aplica harmonicamente.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switch between Chord Neck Map & Note Explorer */}
          <div className="inline-flex rounded-xl bg-[#F8F7F4] p-1 border border-[#D9D9D9]">
            <button
              type="button"
              onClick={() => setNeckViewMode('chord')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                neckViewMode === 'chord'
                  ? 'bg-[#7B1E2B] text-white'
                  : 'text-[#4D4D54] hover:text-[#25252A]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Acorde
            </button>
            <button
              type="button"
              onClick={() => setNeckViewMode('note_explorer')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                neckViewMode === 'note_explorer'
                  ? 'bg-[#7B1E2B] text-white'
                  : 'text-[#4D4D54] hover:text-[#25252A]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Explorar Nota
            </button>
          </div>

          {neckViewMode === 'chord' && (
            <div className="inline-flex rounded-xl bg-[#F8F7F4] p-1 border border-[#D9D9D9]">
              <button
                type="button"
                onClick={() => setNeckLabelMode('intervals')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  neckLabelMode === 'intervals'
                    ? 'bg-[#25252A] text-white'
                    : 'text-[#4D4D54] hover:text-[#25252A]'
                }`}
              >
                Intervalos
              </button>
              <button
                type="button"
                onClick={() => setNeckLabelMode('notes')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  neckLabelMode === 'notes'
                    ? 'bg-[#25252A] text-white'
                    : 'text-[#4D4D54] hover:text-[#25252A]'
                }`}
              >
                Notas
              </button>
            </div>
          )}

          {activePosition && neckViewMode === 'chord' && (
            <button
              type="button"
              onClick={() => {
                const freqs = activePosition.stringNotes.map((s) => s.frequencyHz);
                audioEngine.playChord(freqs, false, 28, 'guitar');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#7B1E2B] text-white hover:bg-[#641722] transition-colors cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Ouvir Posição
            </button>
          )}
        </div>
      </div>

      {/* 12-Note Picker Bar in Note Explorer Mode */}
      {neckViewMode === 'note_explorer' && (
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F8F7F4] p-2.5 rounded-xl border border-[#E5E5EA]">
          <span className="text-[11px] font-mono-code font-bold uppercase text-[#666672] mr-1">
            Nota Alvo:
          </span>
          {TWELVE_GUITAR_ROOTS.map((r) => {
            const label = r.preferFlat && r.enharmonic ? `${r.enharmonic}` : r.cipher;
            const active = noteAnalysis.semitone === r.semitone;
            return (
              <button
                key={`exp-${r.id}`}
                type="button"
                onClick={() => setExplorerNote(r.cipher)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                    : 'bg-white text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
                }`}
              >
                {label}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] font-mono-code font-bold text-[#7B1E2B]">
            {noteAnalysis.occurrences.length} ocorrências nas casas 0–17
          </span>
        </div>
      )}

      {/* Scrollable Horizontal Neck SVG */}
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[780px] select-none"
          aria-label={`Mapa completo do braço da guitarra casas 0 a 17 para ${root}${formula.symbolSuffix}`}
        >
          {/* Fretboard background */}
          <rect
            x={padLeft + nutWidth}
            y={padTop - 10}
            width={17 * fretWidth}
            height={boardHeight + 20}
            rx={6}
            fill="#F9F7F3"
            stroke="#D9D9DF"
            strokeWidth={1}
          />

          {/* Active Position Region Highlight */}
          {neckViewMode === 'chord' &&
            activePosition &&
            (() => {
              const posFrets = activePosition.frets.filter((f) => f >= 0);
              if (posFrets.length === 0) return null;
              const minF = Math.min(...posFrets);
              const maxF = Math.max(...posFrets);
              const xStart = minF === 0 ? padLeft : padLeft + nutWidth + (minF - 1) * fretWidth;
              const xEnd =
                maxF === 0 ? padLeft + nutWidth : padLeft + nutWidth + maxF * fretWidth;
              return (
                <rect
                  x={xStart}
                  y={padTop - 10}
                  width={Math.max(fretWidth, xEnd - xStart)}
                  height={boardHeight + 20}
                  rx={4}
                  fill="#7B1E2B"
                  fillOpacity={0.07}
                  stroke="#7B1E2B"
                  strokeOpacity={0.28}
                  strokeDasharray="4 3"
                />
              );
            })()}

          {/* Nut (Pestana física do instrumento entre casa 0 e 1) */}
          <rect
            x={padLeft + nutWidth - 4}
            y={padTop - 10}
            width={6}
            height={boardHeight + 20}
            rx={2}
            fill="#25252A"
          />

          {/* Fret Wires + Numbers + Inlays */}
          {Array.from({ length: 18 }).map((_, fret) => {
            const xWire = padLeft + nutWidth + fret * fretWidth;
            const xCenter = getFretCenterX(fret);
            return (
              <g key={`fret-col-${fret}`}>
                {fret > 0 && (
                  <line
                    x1={xWire}
                    y1={padTop - 10}
                    x2={xWire}
                    y2={padTop + boardHeight + 10}
                    stroke="#CFCFD6"
                    strokeWidth={1.5}
                  />
                )}

                {/* Inlay dots */}
                {SINGLE_INLAYS.has(fret) && (
                  <circle
                    cx={xCenter}
                    cy={padTop + boardHeight / 2}
                    r={4.5}
                    fill="#DFDFE6"
                  />
                )}
                {fret === 12 && (
                  <>
                    <circle
                      cx={xCenter}
                      cy={padTop + stringGap * 1.5}
                      r={4.5}
                      fill="#DFDFE6"
                    />
                    <circle
                      cx={xCenter}
                      cy={padTop + stringGap * 3.5}
                      r={4.5}
                      fill="#DFDFE6"
                    />
                  </>
                )}

                {/* Fret Number at Bottom */}
                <text
                  x={xCenter}
                  y={padTop + boardHeight + 26}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={
                    fret === 0 || fret === 12 || SINGLE_INLAYS.has(fret) ? '800' : '600'
                  }
                  fill={fret === 12 ? '#7B1E2B' : '#666672'}
                  className="font-mono-code"
                >
                  {fret === 0 ? 'Solta' : fret}
                </text>
              </g>
            );
          })}

          {/* Horizontal Strings + Interactive Cells */}
          {visualStringOrder.map((stringIdx, rowIdx) => {
            const y = padTop + rowIdx * stringGap;
            const openLabel = tuning.notes[stringIdx].replace(/[0-9]/g, '');
            const stringNumber = 6 - stringIdx;
            const thickness = 1.1 + (5 - stringIdx) * 0.28;

            return (
              <g key={`neck-str-${stringIdx}`}>
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="800"
                  fill="#4D4D54"
                  className="font-mono-code"
                >
                  {stringNumber}ª {openLabel}
                </text>

                <line
                  x1={padLeft + nutWidth}
                  y1={y}
                  x2={padLeft + nutWidth + 17 * fretWidth}
                  y2={y}
                  stroke="#9C9CA8"
                  strokeWidth={thickness}
                />

                {Array.from({ length: 18 }).map((_, fret) => {
                  const resolved = resolveGuitarNoteAtFret(
                    stringIdx,
                    fret,
                    tuningId,
                    neckViewMode === 'note_explorer' ? false : rootDef.preferFlat
                  );
                  const cellKey = `${stringIdx}:${fret}`;
                  const cx = getFretCenterX(fret);
                  const isClicked = lastClickedCell === cellKey;

                  if (neckViewMode === 'note_explorer') {
                    const isTarget = resolved.semitone === noteAnalysis.semitone;
                    return (
                      <g
                        key={cellKey}
                        className="cursor-pointer"
                        onClick={() => {
                          audioEngine.playNote(resolved.frequencyHz, 1.8, 0.78, 'guitar');
                          setExplorerNote(resolved.note);
                          setLastClickedCell(cellKey);
                          setTimeout(
                            () => setLastClickedCell((prev) => (prev === cellKey ? null : prev)),
                            360
                          );
                        }}
                      >
                        <title>{`${stringNumber}ª corda, casa ${fret}: ${resolved.note}${resolved.octave} — clique para explorar e ouvir`}</title>
                        {/* Hit area for clicking any cell on neck */}
                        <rect
                          x={cx - fretWidth * 0.44}
                          y={y - stringGap * 0.44}
                          width={fretWidth * 0.88}
                          height={stringGap * 0.88}
                          fill="transparent"
                        />
                        {isTarget ? (
                          <>
                            <circle
                              cx={cx}
                              cy={y}
                              r={11.5}
                              fill={isClicked ? '#B91C1C' : '#7B1E2B'}
                              stroke="#F5D0A9"
                              strokeWidth={2}
                            />
                            <text
                              x={cx}
                              y={y + 3.4}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="800"
                              fill="#FFFFFF"
                            >
                              {resolved.note}
                            </text>
                          </>
                        ) : (
                          <circle
                            cx={cx}
                            cy={y}
                            r={3.2}
                            fill="#D4D4DC"
                            opacity={0.45}
                          />
                        )}
                      </g>
                    );
                  }

                  // Chord mode
                  const intervalLabel = chordToneMap.get(resolved.semitone);
                  if (!intervalLabel) return null;

                  const isRoot = resolved.semitone === rootDef.semitone;
                  const activeInfo = activeCells.get(cellKey);
                  const isInActiveVoicing = Boolean(activeInfo);

                  const opacity = activePosition ? (isInActiveVoicing ? 1 : 0.45) : 0.95;
                  const fill = isClicked
                    ? '#B91C1C'
                    : getIntervalRoleColor(intervalLabel, isRoot);

                  const displayText =
                    neckLabelMode === 'notes' ? resolved.note : intervalLabel;

                  return (
                    <g
                      key={cellKey}
                      className="cursor-pointer"
                      style={{ opacity }}
                      onClick={() => {
                        audioEngine.playNote(resolved.frequencyHz, 1.8, 0.78, 'guitar');
                        setLastClickedCell(cellKey);
                        setTimeout(
                          () => setLastClickedCell((prev) => (prev === cellKey ? null : prev)),
                          360
                        );
                      }}
                    >
                      <title>{`${stringNumber}ª corda, casa ${fret}: ${resolved.note}${resolved.octave} (${intervalLabel}) — ${resolved.frequencyHz} Hz`}</title>

                      {isInActiveVoicing && (
                        <circle
                          cx={cx}
                          cy={y}
                          r={13.5}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth={2.4}
                        />
                      )}

                      <circle
                        cx={cx}
                        cy={y}
                        r={10.5}
                        fill={fill}
                        stroke={isRoot ? '#F5D0A9' : '#FFFFFF'}
                        strokeWidth={isRoot ? 1.8 : 1}
                      />

                      <text
                        x={cx}
                        y={y + 3.4}
                        textAnchor="middle"
                        fontSize={displayText.length > 2 ? '7.5' : '9'}
                        fontWeight="800"
                        fill="#FFFFFF"
                      >
                        {displayText}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chord Role Legend OR Note Harmonic Applications */}
      {neckViewMode === 'chord' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4D4D54] pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-[#7B1E2B] inline-block border border-[#F5D0A9]" />
              Fundamental (R)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-[#0F766E] inline-block" />
              Terça (3/b3)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-[#25252A] inline-block" />
              Quinta (5)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-[#1D4ED8] inline-block" />
              Sétima/6ª
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-[#7C3AED] inline-block" />
              Extensões (9/11/13)
            </span>
            {activePosition && (
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-3.5 h-3.5 rounded-full border-2 border-[#F59E0B] inline-block" />
                Voicing Atual ({activePosition.symbol})
              </span>
            )}
          </div>

          {activePosition && (
            <span className="font-mono-code font-bold text-[#25252A]">
              {activePosition.tips}
            </span>
          )}
        </div>
      ) : (
        <div className="pt-2 border-t border-[#EFEFF2] space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold text-[#25252A] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#7B1E2B]" />
              Aplicações Harmônicas da Nota {noteAnalysis.note} ({noteAnalysis.notePt})
            </span>
            <span className="text-[11px] text-[#666672]">
              Veja onde a mesma nota assume funções distintas em acordes reais
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {noteAnalysis.applications.map((app) => (
              <div
                key={`${app.roleLabel}-${app.chordSymbol}`}
                className="p-3 rounded-xl bg-[#F8F7F4] border border-[#E5E5EA] flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-code font-bold uppercase text-[#7B1E2B]">
                      {app.roleLabel}
                    </span>
                    <span className="text-xs font-black text-[#25252A]">
                      {app.chordSymbol}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4D4D54] mt-1 leading-snug">
                    {app.explanation}
                  </p>
                </div>

                {app.samplePosition && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const freqs = app.samplePosition!.stringNotes.map((s) => s.frequencyHz);
                        audioEngine.playChord(freqs, false, 28, 'guitar');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#D9D9D9] text-[11px] font-bold text-[#25252A] hover:border-[#7B1E2B] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3 text-[#7B1E2B]" />
                      Ouvir
                    </button>
                    {onSelectChordTarget && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectChordTarget(
                            app.chordRoot,
                            app.familyId,
                            app.samplePosition?.id
                          )
                        }
                        className="flex-1 px-2.5 py-1 rounded-lg bg-[#7B1E2B] text-white text-[11px] font-bold hover:bg-[#641722] cursor-pointer"
                      >
                        Abrir {app.chordSymbol}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
