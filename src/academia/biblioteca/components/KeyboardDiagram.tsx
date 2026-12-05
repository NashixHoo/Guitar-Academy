import React from 'react';

interface KeyboardDiagramProps {
  notes: string[];
  bassNote?: string;
  inversionName?: string;
}

export const KeyboardDiagram: React.FC<KeyboardDiagramProps> = ({ notes, bassNote, inversionName }) => {
  const whiteKeys = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C5', 'D5', 'E5'];
  const blackKeysMap: Record<string, number> = { 'C#': 22, 'D#': 54, 'F#': 118, 'G#': 150, 'A#': 182 };

  return (
    <div className="bg-[#1A1A20] text-white rounded-2xl p-4 sm:p-5 border border-[#33333E] space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono-code font-bold uppercase tracking-wider text-[#FF6B81] block">
            Representação Gráfica de Teclado & Inversão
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
        <svg viewBox="0 0 360 140" className="w-full max-w-[400px] h-auto select-none">
          {/* White keys */}
          {['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((note, idx) => {
            const isHighlighted = notes.includes(note);
            const isBass = note === bassNote;
            return (
              <g key={`w-${note}-${idx}`}>
                <rect
                  x={idx * 45}
                  y="10"
                  width="44"
                  height="120"
                  fill={isBass ? '#7B1E2B' : isHighlighted ? '#F5E8EA' : 'white'}
                  stroke="#D9D9D9"
                  strokeWidth="1"
                  rx="3"
                />
                <text
                  x={idx * 45 + 22}
                  y="115"
                  fill={isBass ? 'white' : '#25252A'}
                  fontSize="11"
                  textAnchor="middle"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {note}
                </text>
                {isHighlighted && (
                  <circle cx={idx * 45 + 22} cy="90" r="5" fill={isBass ? '#FF6B81' : '#7B1E2B'} />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="text-[11px] text-[#B8B3C0] font-medium text-center">
        Notas executadas: <strong className="text-white">{notes.join(' - ')}</strong> {bassNote ? `(Nota mais grave: ${bassNote})` : ''}
      </div>
    </div>
  );
};
