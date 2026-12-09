import React from 'react';
import {
  DrumExerciseUnit,
  DrumLimb,
  FretboardPositionNote,
  KeyboardChordVoicingV1,
  KeyboardKeySpec,
  ValidatedFretboardChord,
} from '../types';
import { buildKeyboardLayout, KeyboardRangePreset } from '../instruments/teclado/tecladoEngine';
import { playChordForInstrument, playSingleNoteForInstrument } from '../audio/musicEngineAudio';
import { noteToMidi, midiToMusicNote } from '../core/notes/noteTheory';

// =========================================================================
// 1. BRAÇO INTERATIVO MULTINSTRUMENTO (VIOLÃO, GUITARRA, CONTRABAIXO 4/5)
// =========================================================================
interface InteractiveFretboardCanvasProps {
  instrument: 'violao' | 'guitarra' | 'baixo';
  tuningStrings: string[]; // lowest pitch first (e.g., E2..E4 or B0..G2)
  maxFret?: number;
  highlightedNotes?: FretboardPositionNote[];
  activeChord?: ValidatedFretboardChord | null;
  activePlayNote?: { stringNumber?: number; fret?: number } | null;
  onSelectNote?: (note: FretboardPositionNote) => void;
  showPtLabels?: boolean;
}

export const InteractiveFretboardCanvas: React.FC<InteractiveFretboardCanvasProps> = ({
  instrument,
  tuningStrings,
  maxFret = 17,
  highlightedNotes = [],
  activeChord = null,
  activePlayNote = null,
  onSelectNote,
  showPtLabels = false,
}) => {
  const stringCount = tuningStrings.length;
  const fretCount = Math.max(12, maxFret);
  const leftPad = 48;
  const topPad = 24;
  const fretWidth = 48;
  const stringSpacing = stringCount <= 4 ? 30 : 25;
  const width = leftPad + (fretCount + 1) * fretWidth + 16;
  const height = topPad + (stringCount - 1) * stringSpacing + 36;

  // Map stringNumber (1 = highest, stringCount = lowest) for display top->bottom
  const getStringY = (stringNumber: number) => topPad + (stringNumber - 1) * stringSpacing;
  const getFretX = (fret: number) => (fret === 0 ? leftPad - 18 : leftPad + (fret - 0.5) * fretWidth);

  const highlightMap = new Map<string, FretboardPositionNote>();
  highlightedNotes.forEach((n) => {
    highlightMap.set(`${n.stringNumber}:${n.fret}`, n);
  });

  const chordFretMap = new Map<number, { fret: number; finger: number; note?: FretboardPositionNote }>();
  if (activeChord) {
    activeChord.frets.forEach((f, sIdx) => {
      const strNum = activeChord.frets.length - sIdx;
      const sn = activeChord.stringNotes.find((x) => x.stringNumber === strNum);
      chordFretMap.set(strNum, { fret: f, finger: activeChord.fingers[sIdx] || 0, note: sn });
    });
  }

  const markerFrets = [3, 5, 7, 9, 12, 15, 17];

  return (
    <div className="w-full overflow-x-auto bg-[#FCFAF7] border border-[#D9D9D9] rounded-2xl p-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[740px] h-auto select-none"
        role="img"
        aria-label={`Braço interativo de ${instrument}`}
      >
        {/* Nut */}
        <rect x={leftPad - 4} y={topPad - 3} width={6} height={(stringCount - 1) * stringSpacing + 6} fill="#25252A" rx={2} />

        {/* Fret lines & markers */}
        {Array.from({ length: fretCount }, (_, i) => i + 1).map((fret) => {
          const x = leftPad + fret * fretWidth;
          return (
            <g key={`fret-${fret}`}>
              <line
                x1={x}
                y1={topPad}
                x2={x}
                y2={topPad + (stringCount - 1) * stringSpacing}
                stroke="#C8C4BC"
                strokeWidth={1.5}
              />
              {markerFrets.includes(fret) && (
                <circle
                  cx={x - fretWidth / 2}
                  cy={topPad + ((stringCount - 1) * stringSpacing) / 2}
                  r={fret === 12 ? 5.5 : 4}
                  fill="#E4DFD6"
                />
              )}
              <text
                x={x - fretWidth / 2}
                y={height - 8}
                textAnchor="middle"
                className="text-[10px] font-mono fill-[#666672] font-bold"
              >
                {fret}
              </text>
            </g>
          );
        })}

        {/* Strings from 1 (top, highest) to stringCount (bottom, lowest) */}
        {Array.from({ length: stringCount }, (_, idx) => {
          const strNum = idx + 1;
          const tuningIdx = stringCount - strNum;
          const openLabel = tuningStrings[tuningIdx] || 'E';
          const y = getStringY(strNum);
          const strokeW = 1.1 + (strNum - 1) * (instrument === 'baixo' ? 0.65 : 0.35);

          return (
            <g key={`str-${strNum}`}>
              <text
                x={12}
                y={y + 4}
                className="text-[10px] font-mono font-bold fill-[#4D4D54]"
              >
                {openLabel.replace(/\d+/, '')}
              </text>
              <line
                x1={leftPad}
                y1={y}
                x2={leftPad + fretCount * fretWidth}
                y2={y}
                stroke="#5A5854"
                strokeWidth={strokeW}
              />
            </g>
          );
        })}

        {/* Clickable all-neck note grid (subtle on hover or highlighted) */}
        {Array.from({ length: stringCount }, (_, idx) => {
          const strNum = idx + 1;
          const tuningIdx = stringCount - strNum;
          const openMidi = noteToMidi(tuningStrings[tuningIdx] || 'E2');

          return Array.from({ length: fretCount + 1 }, (_f, fret) => {
            const hl = highlightMap.get(`${strNum}:${fret}`);
            const chordEntry = chordFretMap.get(strNum);
            const isChordDot = chordEntry && chordEntry.fret === fret;
            const isMutedChordString = chordEntry && chordEntry.fret === -1 && fret === 0;
            const isPlaying =
              activePlayNote && activePlayNote.stringNumber === strNum && activePlayNote.fret === fret;

            const cx = getFretX(fret);
            const cy = getStringY(strNum);
            const midi = openMidi + fret;
            const resolved = midiToMusicNote(midi, false);

            const noteObj: FretboardPositionNote = hl || {
              stringIndex: tuningIdx,
              stringNumber: strNum,
              fret,
              note: resolved.name,
              notePt: resolved.namePt,
              octave: resolved.octave ?? 3,
              midi,
              frequencyHz: resolved.frequencyHz ?? 110,
            };

            if (isMutedChordString) {
              return (
                <text
                  key={`mute-${strNum}`}
                  x={cx}
                  y={cy + 4}
                  textAnchor="middle"
                  className="text-[12px] font-bold fill-[#B52A3A]"
                >
                  ×
                </text>
              );
            }

            const showMarker = Boolean(hl || isChordDot || isPlaying);
            const fill = isPlaying
              ? '#059669'
              : isChordDot
              ? '#7B1E2B'
              : hl?.isRoot
              ? '#7B1E2B'
              : '#25252A';

            return (
              <g
                key={`cell-${strNum}-${fret}`}
                className="cursor-pointer group"
                onClick={() => {
                  playSingleNoteForInstrument(noteObj.frequencyHz, instrument, 1.4);
                  onSelectNote?.(noteObj);
                }}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={showMarker ? 10 : 8}
                  fill={showMarker ? fill : 'transparent'}
                  stroke={isPlaying ? '#A7F3D0' : showMarker ? '#FFFFFF' : 'transparent'}
                  strokeWidth={isPlaying ? 2.5 : 1.2}
                  className={showMarker ? '' : 'group-hover:fill-[#7B1E2B]/20 transition-colors'}
                />
                {showMarker && (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    className="text-[9px] font-bold fill-white pointer-events-none"
                  >
                    {isChordDot && chordEntry.finger > 0
                      ? chordEntry.finger
                      : showPtLabels
                      ? noteObj.notePt
                      : noteObj.note}
                  </text>
                )}
              </g>
            );
          });
        })}
      </svg>
    </div>
  );
};

// =========================================================================
// 2. TECLADO / PIANO INTERATIVO (37 / 49 / 61 / 76 / 88 TECLAS)
// =========================================================================
interface InteractivePianoCanvasProps {
  rangePreset: KeyboardRangePreset;
  activeVoicing?: KeyboardChordVoicingV1 | null;
  highlightedMidis?: { midi: number; label?: string; hand?: 'LH' | 'RH' }[];
  activeMidi?: number | null;
  onSelectKey?: (keySpec: KeyboardKeySpec) => void;
}

export const InteractivePianoCanvas: React.FC<InteractivePianoCanvasProps> = ({
  rangePreset,
  activeVoicing = null,
  highlightedMidis = [],
  activeMidi = null,
  onSelectKey,
}) => {
  const keys = React.useMemo(() => buildKeyboardLayout(rangePreset), [rangePreset]);
  const whiteKeys = React.useMemo(() => keys.filter((k) => !k.isBlack), [keys]);
  const whiteWidth = whiteKeys.length > 42 ? 19 : whiteKeys.length > 26 ? 24 : 30;
  const whiteHeight = 112;
  const blackWidth = Math.round(whiteWidth * 0.62);
  const blackHeight = 68;
  const totalWidth = whiteKeys.length * whiteWidth + 8;

  const lhMap = new Map<number, { finger: number; note: string }>();
  const rhMap = new Map<number, { finger: number; note: string }>();
  if (activeVoicing) {
    activeVoicing.leftHandNotes.forEach((n) => lhMap.set(n.midi, { finger: n.finger, note: n.note }));
    activeVoicing.rightHandNotes.forEach((n) => rhMap.set(n.midi, { finger: n.finger, note: n.note }));
  }
  const extraMap = new Map<number, { label?: string; hand?: 'LH' | 'RH' }>();
  highlightedMidis.forEach((h) => extraMap.set(h.midi, h));

  // Precompute x position of each white key
  const whiteXByMidi = new Map<number, number>();
  whiteKeys.forEach((wk, i) => whiteXByMidi.set(wk.midi, 4 + i * whiteWidth));

  return (
    <div className="w-full space-y-2">
      <div className="w-full overflow-x-auto bg-[#F8F7F4] border border-[#D9D9D9] rounded-2xl p-3">
        <svg
          viewBox={`0 0 ${totalWidth} ${whiteHeight + 18}`}
          className="w-full min-w-[680px] h-auto select-none"
          role="img"
          aria-label={`Teclado interativo de ${keys.length} teclas`}
        >
          {/* White keys */}
          {whiteKeys.map((wk, idx) => {
            const x = 4 + idx * whiteWidth;
            const lh = lhMap.get(wk.midi);
            const rh = rhMap.get(wk.midi);
            const extra = extraMap.get(wk.midi);
            const isActive = activeMidi === wk.midi;
            const fill = isActive
              ? '#10B981'
              : rh || extra?.hand === 'RH'
              ? '#F3D4D8'
              : lh || extra?.hand === 'LH'
              ? '#DBEAFE'
              : extra
              ? '#F5E8EA'
              : '#FFFFFF';

            return (
              <g
                key={`wk-${wk.midi}`}
                className="cursor-pointer"
                onClick={() => {
                  playSingleNoteForInstrument(wk.frequencyHz, 'teclado', 1.4);
                  onSelectKey?.(wk);
                }}
              >
                <rect
                  x={x}
                  y={4}
                  width={whiteWidth - 1}
                  height={whiteHeight}
                  rx={3}
                  fill={fill}
                  stroke="#B8B4AC"
                  strokeWidth={1}
                />
                {(wk.note === 'C' || lh || rh || extra || isActive) && (
                  <text
                    x={x + whiteWidth / 2}
                    y={whiteHeight - 10}
                    textAnchor="middle"
                    className={`text-[8px] font-bold pointer-events-none ${
                      rh ? 'fill-[#7B1E2B]' : lh ? 'fill-[#1E40AF]' : 'fill-[#4D4D54]'
                    }`}
                  >
                    {rh ? `${rh.finger}` : lh ? `${lh.finger}` : extra?.label || `${wk.note}${wk.octave}`}
                  </text>
                )}
              </g>
            );
          })}

          {/* Black keys rendered on top */}
          {keys
            .filter((k) => k.isBlack)
            .map((bk) => {
              const prevWhiteX = whiteXByMidi.get(bk.midi - 1);
              if (prevWhiteX === undefined) return null;
              const x = prevWhiteX + whiteWidth - blackWidth / 2;
              const lh = lhMap.get(bk.midi);
              const rh = rhMap.get(bk.midi);
              const extra = extraMap.get(bk.midi);
              const isActive = activeMidi === bk.midi;
              const fill = isActive
                ? '#10B981'
                : rh || extra?.hand === 'RH'
                ? '#7B1E2B'
                : lh || extra?.hand === 'LH'
                ? '#1D4ED8'
                : extra
                ? '#9D2839'
                : '#25252A';

              return (
                <g
                  key={`bk-${bk.midi}`}
                  className="cursor-pointer"
                  onClick={() => {
                    playSingleNoteForInstrument(bk.frequencyHz, 'teclado', 1.4);
                    onSelectKey?.(bk);
                  }}
                >
                  <rect
                    x={x}
                    y={4}
                    width={blackWidth}
                    height={blackHeight}
                    rx={2.5}
                    fill={fill}
                    stroke="#111115"
                    strokeWidth={1}
                  />
                  {(lh || rh || extra || isActive) && (
                    <text
                      x={x + blackWidth / 2}
                      y={blackHeight - 8}
                      textAnchor="middle"
                      className="text-[7.5px] font-bold fill-white pointer-events-none"
                    >
                      {rh ? rh.finger : lh ? lh.finger : extra?.label || bk.note}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>
      </div>

      {activeVoicing && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D4D54]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-xs bg-[#DBEAFE] border border-[#1E40AF] inline-block" />
              Mão Esquerda: {activeVoicing.leftHandNotes.map((n) => `${n.note}${n.octave} (d${n.finger})`).join(', ')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-xs bg-[#F3D4D8] border border-[#7B1E2B] inline-block" />
              Mão Direita: {activeVoicing.rightHandNotes.map((n) => `${n.note}${n.octave} (d${n.finger})`).join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => playChordForInstrument(activeVoicing.frequenciesHz, 'teclado', false)}
            className="px-3 py-1.5 rounded-lg bg-[#7B1E2B] text-white font-bold hover:bg-[#5E1621] transition cursor-pointer"
          >
            Ouvir Voicing Completo
          </button>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// 3. GRADE RÍTMICA & NOTAÇÃO DE BATERIA (4 MEMBROS + STICKING + DINÂMICA)
// =========================================================================
interface InteractiveDrumGridCanvasProps {
  unit: DrumExerciseUnit;
  activeStepIndex?: number | null;
}

const LIMB_ROWS: { limb: DrumLimb; label: string; pieceHint: string }[] = [
  { limb: 'RH', label: 'Mão Dir. (RH)', pieceHint: 'Condução / Prato / Caixa' },
  { limb: 'LH', label: 'Mão Esq. (LH)', pieceHint: 'Caixa / Ghosts / Tons' },
  { limb: 'RF', label: 'Pé Dir. (RF)', pieceHint: 'Bumbo' },
  { limb: 'LF', label: 'Pé Esq. (LF)', pieceHint: 'Chimbal (Pé)' },
];

export const InteractiveDrumGridCanvas: React.FC<InteractiveDrumGridCanvasProps> = ({
  unit,
  activeStepIndex = null,
}) => {
  const steps = Array.from({ length: unit.stepsPerBar }, (_, i) => i);

  return (
    <div className="bg-[#FCFAF7] border border-[#D9D9D9] rounded-2xl p-4 space-y-3 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D4D54]">
        <div>
          <strong className="text-[#25252A]">{unit.title}</strong>
          <span className="ml-2 font-mono text-[#7B1E2B]">
            {unit.timeSignature} • {unit.subdivision} ({unit.recommendedBpmRange[0]}–{unit.recommendedBpmRange[1]} BPM)
          </span>
        </div>
        {unit.polyrhythmRatio && (
          <span className="font-mono font-bold text-[#7B1E2B]">
            Polirritmia {unit.polyrhythmRatio}
          </span>
        )}
      </div>

      <table className="w-full min-w-[600px] border-collapse text-xs">
        <thead>
          <tr>
            <th className="text-left py-1.5 pr-3 text-[#666672] font-bold w-40">Membro / Peça</th>
            {steps.map((s) => (
              <th
                key={`h-${s}`}
                className={`text-center py-1 font-mono text-[10px] border-b border-[#D9D9D9] ${
                  activeStepIndex === s ? 'bg-[#7B1E2B] text-white rounded-t' : 'text-[#666672]'
                }`}
              >
                {s + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LIMB_ROWS.map((row) => (
            <tr key={row.limb} className="border-b border-[#ECE8E1] last:border-b-0">
              <td className="py-2 pr-3">
                <div className="font-bold text-[#25252A]">{row.label}</div>
                <div className="text-[10px] text-[#666672]">{row.pieceHint}</div>
              </td>
              {steps.map((s) => {
                const hit = unit.hits.find((h) => h.stepIndex === s && h.limb === row.limb);
                const isColActive = activeStepIndex === s;
                const pieceCode = hit
                  ? hit.piece === 'kick'
                    ? 'BD'
                    : hit.piece === 'snare'
                    ? 'SD'
                    : hit.piece === 'hihat_closed'
                    ? 'HH'
                    : hit.piece === 'hihat_open'
                    ? 'OH'
                    : hit.piece === 'ride'
                    ? 'RD'
                    : hit.piece === 'crash'
                    ? 'CR'
                    : hit.piece === 'tom_high'
                    ? 'T1'
                    : hit.piece === 'tom_mid'
                    ? 'T2'
                    : 'FT'
                  : '';

                return (
                  <td
                    key={`${row.limb}-${s}`}
                    className={`text-center py-1.5 px-0.5 font-mono transition ${
                      isColActive ? 'bg-[#F5E8EA]' : ''
                    }`}
                  >
                    {hit ? (
                      <div
                        className={`inline-flex flex-col items-center justify-center w-8 h-8 rounded-md text-[10px] font-bold border ${
                          hit.accent
                            ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                            : hit.ghost
                            ? 'bg-white text-[#666672] border-dashed border-[#B0ACA4]'
                            : 'bg-[#25252A] text-white border-[#25252A]'
                        }`}
                        title={`${hit.piece} (${hit.dynamic}) ${hit.flam ? 'Flam' : ''} ${hit.drag ? 'Drag' : ''}`}
                      >
                        <span>{hit.ghost ? `(${pieceCode})` : pieceCode}</span>
                        <span className="text-[8px] opacity-80">
                          {hit.flam ? 'f' : hit.drag ? 'd' : hit.sticking || hit.dynamic}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#D0CCC4]">·</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
