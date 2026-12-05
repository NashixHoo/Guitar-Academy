import React, { useState } from 'react';
import { RhythmPattern } from '../types/rhythmTypes';
import { Disc, Play, Sparkles } from 'lucide-react';
import { audioEngine } from '../../../audio/audioEngine';

interface RhythmDiagramProps {
  rhythm: RhythmPattern;
}

export const RhythmDiagram: React.FC<RhythmDiagramProps> = ({ rhythm }) => {
  const [isPlaying, setIsPlaying] = useState(false);

  const handlePlayRhythm = () => {
    setIsPlaying(true);
    // Simula pulso rítmico com múltiplos sons de percussão (Kick = grave, Snare = médio/estalo, Hihat = agudo)
    rhythm.events.forEach((ev, idx) => {
      const delay = (ev.beat - 1) * 300;
      setTimeout(() => {
        if (ev.element === 'kick') {
          audioEngine.playGuitarNote(80, 0.3, 0.9); // Bumbo grave
        } else if (ev.element === 'snare') {
          audioEngine.playGuitarNote(220, 0.2, 0.8); // Caixa
        } else {
          audioEngine.playGuitarNote(880, 0.1, 0.5); // Chimbal agudo
        }
      }, delay);
    });

    setTimeout(() => setIsPlaying(false), rhythm.events.length * 300 + 200);
  };

  return (
    <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs hover:border-[#7B1E2B] transition-all space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="p-2 rounded-xl bg-[#F5E8EA] text-[#7B1E2B]">
            <Disc className="w-4 h-4" />
          </span>
          <div>
            <span className="text-[10px] font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B]">
              {rhythm.genre} • {rhythm.timeSignature}
            </span>
            <h4 className="text-base font-black text-[#25252A]">{rhythm.name}</h4>
          </div>
        </div>
        <span className="text-xs font-mono-code font-bold px-2.5 py-1 rounded-lg bg-[#F8F7F4] text-[#666672] border border-[#D9D9D9]">
          {rhythm.tempoRecommended}
        </span>
      </div>

      <p className="text-xs text-[#4D4D54] font-medium leading-relaxed">{rhythm.description}</p>

      {rhythm.rudimentSticking && (
        <div className="bg-[#F8F7F4] p-3 rounded-xl border border-[#D9D9D9] space-y-1">
          <span className="text-[10px] font-mono-code font-bold uppercase text-[#666672] block">
            Sticking (Baquetas):
          </span>
          <div className="flex gap-2 font-mono-code font-black text-sm text-[#7B1E2B]">
            {rhythm.rudimentSticking.map((hand, hIdx) => (
              <span key={`stick-${hIdx}`} className="px-2.5 py-1 bg-white rounded-md border border-[#D9D9D9] shadow-2xs">
                {hand}
              </span>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handlePlayRhythm}
        disabled={isPlaying}
        className="w-full flex items-center justify-center gap-2 min-h-[40px] py-2 px-4 bg-[#7B1E2B] hover:bg-[#B52A3A] text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        <span>{isPlaying ? 'Reproduzindo Groove...' : 'Ouvir Groove Rítmico Real'}</span>
      </button>
    </div>
  );
};
