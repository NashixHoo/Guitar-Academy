import React, { useState } from 'react';
import { GuitarChordPosition, GuitarStringNote } from '../instruments/guitarra/guitarTypes';
import { GUITAR_TUNINGS } from '../instruments/guitarra/guitarChordEngine';
import { audioEngine } from '../../../audio/audioEngine';
import { Volume2, Play, MapPin, Target } from 'lucide-react';

export type GuitarDiagramLabelMode = 'fingers' | 'notes' | 'intervals';

interface GuitarChordDiagramProps {
  position: GuitarChordPosition;
  labelMode?: GuitarDiagramLabelMode;
  isActiveOnNeck?: boolean;
  hideSymbol?: boolean;
  onSelectForNeck?: (position: GuitarChordPosition) => void;
  onPracticePosition?: (position: GuitarChordPosition) => void;
}

const VOICING_LABELS: Record<string, string> = {
  open: 'Aberta',
  barre: 'Pestana',
  caged: 'CAGED',
  movable: 'Móvel',
  power: 'Power Chord',
  triad: 'Tríade',
  drop2: 'Drop 2',
  drop3: 'Drop 3',
  shell: 'Shell Voicing',
};

const REGION_LABELS: Record<string, string> = {
  aberta: 'Região Aberta',
  media: 'Região Média',
  aguda: 'Região Aguda',
};

const DIFFICULTY_STYLES: Record<string, string> = {
  iniciante: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  intermediario: 'bg-amber-50 text-amber-800 border-amber-200',
  avancado: 'bg-rose-50 text-rose-800 border-rose-200',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
};

export const GuitarChordDiagram: React.FC<GuitarChordDiagramProps> = ({
  position,
  labelMode = 'fingers',
  isActiveOnNeck = false,
  hideSymbol = false,
  onSelectForNeck,
  onPracticePosition,
}) => {
  const [activeStringIdx, setActiveStringIdx] = useState<number | null>(null);
  const [isPlayingChord, setIsPlayingChord] = useState(false);

  const positiveFrets = position.frets.filter((f) => f > 0);
  const maxFret = positiveFrets.length > 0 ? Math.max(...positiveFrets) : position.baseFret;
  const numFrets = Math.max(4, Math.min(5, maxFret - position.baseFret + 1));

  // SVG coordinate system
  const width = 188;
  const padLeft = 30;
  const padRight = 18;
  const padTop = 30;
  const padBottom = 26;
  const fretGap = 24;
  const gridHeight = numFrets * fretGap;
  const height = padTop + gridHeight + padBottom;
  const stringGap = (width - padLeft - padRight) / 5;

  const stringNoteMap = new Map<number, GuitarStringNote>();
  position.stringNotes.forEach((sn) => stringNoteMap.set(sn.stringIndex, sn));

  const tuningDef = GUITAR_TUNINGS[position.tuningId];
  const openLabels = tuningDef.notes.map((n, i) => {
    const clean = n.replace(/[0-9]/g, '');
    return i === 5 ? clean.toLowerCase() : clean;
  });

  const handlePlaySingleString = (sn: GuitarStringNote) => {
    audioEngine.playNote(sn.frequencyHz, 1.8, 0.78, 'guitar');
    setActiveStringIdx(sn.stringIndex);
    setTimeout(() => setActiveStringIdx((prev) => (prev === sn.stringIndex ? null : prev)), 380);
  };

  const handlePlayChord = (arpeggio: boolean) => {
    const freqs = position.stringNotes.map((sn) => sn.frequencyHz);
    if (freqs.length === 0) return;
    setIsPlayingChord(true);
    audioEngine.playChord(freqs, arpeggio, arpeggio ? 160 : 28, 'guitar');
    setTimeout(() => setIsPlayingChord(false), arpeggio ? freqs.length * 180 + 250 : 480);
  };

  return (
    <div
      className={`bg-white rounded-2xl border transition-all flex flex-col justify-between p-4 shadow-xs ${
        isActiveOnNeck
          ? 'border-[#7B1E2B] ring-2 ring-[#7B1E2B]/15'
          : 'border-[#D9D9D9] hover:border-[#B8B8C2]'
      }`}
    >
      {/* Top Header */}
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="text-lg font-black text-[#25252A] leading-tight">
                {hideSymbol ? 'Acorde Oculto (?)' : position.symbol}
              </h4>
              {!hideSymbol && position.rootEnharmonic && (
                <span className="text-[11px] font-mono-code font-bold text-[#666672]">
                  ({position.rootEnharmonic})
                </span>
              )}
              {!hideSymbol && position.cagedForm && (
                <span className="text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded bg-[#F5E8EA] text-[#7B1E2B] border border-[#E6C7CC]">
                  CAGED {position.cagedForm}
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[#4D4D54] leading-snug">
              {hideSymbol ? 'Identifique este voicing pelo desenho ou som' : position.namePt}
            </p>
          </div>

          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${
              DIFFICULTY_STYLES[position.difficulty] || DIFFICULTY_STYLES.intermediario
            }`}
          >
            {DIFFICULTY_LABELS[position.difficulty] || position.difficulty}
          </span>
        </div>

        {/* Metadata Pills */}
        <div className="flex flex-wrap gap-1 pt-0.5">
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F8F7F4] text-[#4D4D54] border border-[#E5E5EA]">
            {VOICING_LABELS[position.voicingType] || position.voicingType}
          </span>
          {position.stringGroup !== 'full' && position.stringGroup !== 'mixed' && (
            <span className="text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded bg-[#F8F7F4] text-[#25252A] border border-[#E5E5EA]">
              Cordas {position.stringGroup}
            </span>
          )}
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F8F7F4] text-[#666672] border border-[#E5E5EA]">
            {position.inversion}
          </span>
        </div>
      </div>

      {/* SVG Diagram */}
      <div className="my-3 flex flex-col items-center">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="select-none overflow-visible"
          aria-label={`Diagrama de guitarra para ${position.symbol} a partir da casa ${position.baseFret}`}
        >
          {/* Base fret indicator */}
          {position.baseFret > 1 ? (
            <text
              x={padLeft - 8}
              y={padTop + fretGap * 0.65}
              textAnchor="end"
              fontSize="11"
              fontWeight="800"
              fill="#7B1E2B"
              className="font-mono-code"
            >
              {position.baseFret}ª
            </text>
          ) : (
            <rect
              x={padLeft - 1}
              y={padTop - 3}
              width={stringGap * 5 + 2}
              height={4}
              rx={1}
              fill="#25252A"
            />
          )}

          {/* Horizontal Fret Lines */}
          {Array.from({ length: numFrets + 1 }).map((_, fIdx) => {
            const y = padTop + fIdx * fretGap;
            return (
              <line
                key={`fret-${fIdx}`}
                x1={padLeft}
                y1={y}
                x2={padLeft + stringGap * 5}
                y2={y}
                stroke={fIdx === 0 && position.baseFret === 1 ? '#25252A' : '#CFCFD6'}
                strokeWidth={fIdx === 0 ? 1.5 : 1}
              />
            );
          })}

          {/* Vertical String Lines (thicker on bass strings) */}
          {Array.from({ length: 6 }).map((_, sIdx) => {
            const x = padLeft + sIdx * stringGap;
            const strokeW = 1.9 - sIdx * 0.2;
            const isMuted = position.frets[sIdx] === -1;
            return (
              <line
                key={`str-${sIdx}`}
                x1={x}
                y1={padTop}
                x2={x}
                y2={padTop + gridHeight}
                stroke={isMuted ? '#D9D9DF' : '#8E8E98'}
                strokeWidth={strokeW}
              />
            );
          })}

          {/* Barre Bar */}
          {position.barre && (() => {
            const relFret = position.barre.fret - position.baseFret + 1;
            if (relFret < 1 || relFret > numFrets) return null;
            const minIdx = 6 - position.barre.fromString;
            const maxIdx = 6 - position.barre.toString;
            const x1 = padLeft + Math.min(minIdx, maxIdx) * stringGap;
            const x2 = padLeft + Math.max(minIdx, maxIdx) * stringGap;
            const cy = padTop + (relFret - 0.5) * fretGap;
            return (
              <rect
                x={x1 - 7}
                y={cy - 7}
                width={x2 - x1 + 14}
                height={14}
                rx={7}
                fill="#25252A"
                opacity={0.85}
              />
            );
          })()}

          {/* Open / Muted indicators & Fretted Dots */}
          {position.frets.map((fret, sIdx) => {
            const x = padLeft + sIdx * stringGap;
            const sn = stringNoteMap.get(sIdx);
            const isFlashing = activeStringIdx === sIdx;

            if (fret === -1) {
              return (
                <text
                  key={`mute-${sIdx}`}
                  x={x}
                  y={padTop - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#9A9AA6"
                >
                  ✕
                </text>
              );
            }

            if (fret === 0 && sn) {
              return (
                <g
                  key={`open-${sIdx}`}
                  className="cursor-pointer"
                  onClick={() => handlePlaySingleString(sn)}
                >
                  <title>{`Corda solta ${sn.stringNumber}ª: ${sn.note}${sn.octave} (${sn.interval}) — Clique para ouvir`}</title>
                  <circle
                    cx={x}
                    cy={padTop - 13}
                    r={6.5}
                    fill={sn.isRoot ? '#7B1E2B' : '#FFFFFF'}
                    stroke={sn.isRoot ? '#7B1E2B' : '#25252A'}
                    strokeWidth={1.8}
                  />
                  {labelMode === 'intervals' && (
                    <text
                      x={x}
                      y={padTop - 10}
                      textAnchor="middle"
                      fontSize="7"
                      fontWeight="800"
                      fill={sn.isRoot ? '#FFFFFF' : '#25252A'}
                    >
                      {sn.interval}
                    </text>
                  )}
                  {isFlashing && (
                    <circle
                      cx={x}
                      cy={padTop - 13}
                      r={10}
                      fill="none"
                      stroke="#7B1E2B"
                      strokeWidth={2}
                    />
                  )}
                </g>
              );
            }

            if (fret > 0 && sn) {
              const relFret = fret - position.baseFret + 1;
              if (relFret < 1 || relFret > numFrets) return null;
              const cy = padTop + (relFret - 0.5) * fretGap;

              let dotText = '';
              if (labelMode === 'fingers') dotText = sn.finger > 0 ? String(sn.finger) : '';
              else if (labelMode === 'notes') dotText = sn.note;
              else if (labelMode === 'intervals') dotText = sn.interval;

              const dotColor = isFlashing
                ? '#B91C1C'
                : sn.isRoot
                  ? '#7B1E2B'
                  : '#25252A';

              return (
                <g
                  key={`dot-${sIdx}`}
                  className="cursor-pointer"
                  onClick={() => handlePlaySingleString(sn)}
                >
                  <title>{`${sn.stringNumber}ª corda, ${fret}ª casa: ${sn.note}${sn.octave} (${sn.interval}) — Dedo ${sn.finger} — Clique para ouvir`}</title>
                  <circle
                    cx={x}
                    cy={cy}
                    r={9}
                    fill={dotColor}
                    stroke={sn.isRoot ? '#F5D0A9' : '#FFFFFF'}
                    strokeWidth={sn.isRoot ? 1.8 : 1}
                  />
                  <text
                    x={x}
                    y={cy + 3.2}
                    textAnchor="middle"
                    fontSize={dotText.length > 2 ? '7' : '8.5'}
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {dotText}
                  </text>
                </g>
              );
            }

            return null;
          })}

          {/* Bottom Open String Tuning Names + Interactive Strip */}
          {openLabels.map((lbl, sIdx) => {
            const x = padLeft + sIdx * stringGap;
            const sn = stringNoteMap.get(sIdx);
            return (
              <text
                key={`lbl-${sIdx}`}
                x={x}
                y={padTop + gridHeight + 17}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill={sn ? (sn.isRoot ? '#7B1E2B' : '#4D4D54') : '#B0B0BA'}
                className="font-mono-code"
              >
                {sn && labelMode === 'notes' ? sn.note : lbl}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Footer Notes & Audio Actions */}
      <div className="space-y-2.5 pt-2 border-t border-[#EFEFF2]">
        <div className="flex items-center justify-between text-[11px] text-[#4D4D54]">
          <span className="font-mono-code font-bold truncate" title={hideSymbol ? 'Notas ocultas durante o teste' : position.notes.join(' · ')}>
            {hideSymbol ? 'Fórmula e notas ocultas' : `${position.formulaLabels.join(' ')} → ${position.notes.join(' · ')}`}
          </span>
          <span className="text-[10px] text-[#666672] shrink-0 ml-1">
            {REGION_LABELS[position.region]}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handlePlayChord(false)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              isPlayingChord
                ? 'bg-[#7B1E2B] text-white'
                : 'bg-[#F5E8EA] text-[#7B1E2B] hover:bg-[#EBD5D9]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Batida
          </button>

          <button
            type="button"
            onClick={() => handlePlayChord(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#F8F7F4] text-[#25252A] border border-[#D9D9D9] hover:bg-[#EFECE6] transition-colors cursor-pointer"
          >
            <Play className="w-3 h-3" />
            Arpejo
          </button>

          {onSelectForNeck && (
            <button
              type="button"
              onClick={() => onSelectForNeck(position)}
              title="Destacar este voicing no mapa completo do braço (casas 0–17)"
              className={`inline-flex items-center justify-center px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                isActiveOnNeck
                  ? 'bg-[#25252A] text-white border-[#25252A]'
                  : 'bg-white text-[#4D4D54] border-[#D9D9D9] hover:border-[#7B1E2B] hover:text-[#7B1E2B]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {onPracticePosition && (
          <button
            type="button"
            onClick={() => onPracticePosition(position)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#7B1E2B] text-white hover:bg-[#641722] transition-colors shadow-xs cursor-pointer"
          >
            <Target className="w-3.5 h-3.5" />
            Praticar esta posição
          </button>
        )}
      </div>
    </div>
  );
};
