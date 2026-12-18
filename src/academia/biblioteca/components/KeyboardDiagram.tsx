import React from 'react';
import { getSemitoneIndex } from '../../music-engine/core/notes/noteTheory';

interface KeyboardDiagramProps {
  notes: string[];
  bassNote?: string;
  inversionName?: string;
}

export const KeyboardDiagram: React.FC<KeyboardDiagramProps> = ({ notes, bassNote, inversionName }) => {
  const noteSemitones = new Set(notes.map((n) => getSemitoneIndex(n)));
  const bassSemitone = bassNote ? getSemitoneIndex(bassNote) : null;
  // 2 oitavas de teclas brancas e pretas para representação realista
  const whiteKeys = [
    { note: 'C', octave: 4 },
    { note: 'D', octave: 4 },
    { note: 'E', octave: 4 },
    { note: 'F', octave: 4 },
    { note: 'G', octave: 4 },
    { note: 'A', octave: 4 },
    { note: 'B', octave: 4 },
    { note: 'C', octave: 5 },
    { note: 'D', octave: 5 },
    { note: 'E', octave: 5 },
    { note: 'F', octave: 5 },
    { note: 'G', octave: 5 },
    { note: 'A', octave: 5 },
    { note: 'B', octave: 5 },
  ];

  const blackKeys = [
    { note: 'C#', xOffset: 28 },
    { note: 'D#', xOffset: 73 },
    { note: 'F#', xOffset: 163 },
    { note: 'G#', xOffset: 208 },
    { note: 'A#', xOffset: 253 },
    { note: 'C#', xOffset: 343 },
    { note: 'D#', xOffset: 388 },
  ];

  return (
    <div className="bg-[#1A1A20] text-white rounded-2xl p-4 sm:p-5 border border-[#33333E] space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono-code font-bold uppercase tracking-wider text-[#FF6B81] block">
            Representação Realista de Teclado & Inversão
          </span>
          <h5 className="text-sm font-black text-white">{inversionName || 'Posição do Acorde'}</h5>
        </div>
        {bassNote && (
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono-code text-xs font-bold">
            Baixo: {bassNote}
          </span>
        )}
      </div>

      <div className="overflow-x-auto no-scrollbar py-2 flex justify-center">
        <svg viewBox="0 0 315 140" className="w-full max-w-[420px] h-auto select-none">
          {/* Teclas Brancas */}
          {whiteKeys.map((wk, idx) => {
            const semi = getSemitoneIndex(wk.note);
            const isHighlighted = noteSemitones.has(semi);
            const isBass = bassSemitone !== null && semi === bassSemitone && idx < 7; // prioriza o registro mais grave para o baixo
            return (
              <g key={`w-${wk.note}-${wk.octave}-${idx}`}>
                <rect
                  x={idx * 22.5}
                  y="10"
                  width="22"
                  height="120"
                  fill={isBass ? '#7B1E2B' : isHighlighted ? '#F5E8EA' : 'white'}
                  stroke="#D9D9D9"
                  strokeWidth="1"
                  rx="2"
                />
                <text
                  x={idx * 22.5 + 11}
                  y="118"
                  fill={isBass ? 'white' : isHighlighted ? '#7B1E2B' : '#25252A'}
                  fontSize="8"
                  textAnchor="middle"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {wk.note}
                </text>
                {isHighlighted && (
                  <circle
                    cx={idx * 22.5 + 11}
                    cy="85"
                    r="4"
                    fill={isBass ? '#FF6B81' : '#7B1E2B'}
                  />
                )}
              </g>
            );
          })}

          {/* Teclas Pretas */}
          {[
            { note: 'C#', x: 15 },
            { note: 'D#', x: 37.5 },
            { note: 'F#', x: 82.5 },
            { note: 'G#', x: 105 },
            { note: 'A#', x: 127.5 },
            { note: 'C#', x: 172.5 },
            { note: 'D#', x: 195 },
            { note: 'F#', x: 240 },
            { note: 'G#', x: 262.5 },
            { note: 'A#', x: 285 },
          ].map((bk, bIdx) => {
            const semi = getSemitoneIndex(bk.note);
            const isHighlighted = noteSemitones.has(semi);
            const isBass = bassSemitone !== null && semi === bassSemitone && bIdx < 5;
            return (
              <rect
                key={`b-${bk.note}-${bIdx}`}
                x={bk.x}
                y="10"
                width="14"
                height="75"
                fill={isBass ? '#B52A3A' : isHighlighted ? '#7B1E2B' : '#25252A'}
                stroke="#1A1A20"
                strokeWidth="1"
                rx="1.5"
              />
            );
          })}
        </svg>
      </div>

      <div className="text-[11px] text-[#B8B3C0] font-medium text-center">
        Notas constituintes: <strong className="text-white">{notes.join(' - ')}</strong> {bassNote ? `(Baixo na nota: ${bassNote})` : ''}
      </div>
    </div>
  );
};
