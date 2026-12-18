import React, { useEffect, useRef, useState } from 'react';
import { RhythmPattern } from '../types/rhythmTypes';
import { Disc, Play, Square } from 'lucide-react';
import { playDrumExercisePattern, stopMusicEnginePlayback } from '../../music-engine/audio/musicEngineAudio';
import { DrumExerciseUnit, DrumPiece } from '../../music-engine/types';

interface RhythmDiagramProps {
  rhythm: RhythmPattern;
}

function mapElementToPiece(el: RhythmPattern['events'][number]['element']): DrumPiece {
  switch (el) {
    case 'kick':
      return 'kick';
    case 'snare':
      return 'snare';
    case 'hihat_closed':
      return 'hihat_closed';
    case 'hihat_open':
      return 'hihat_open';
    case 'crash':
      return 'crash';
    case 'ride':
      return 'ride';
    case 'tom1':
      return 'tom_high';
    case 'tom2':
      return 'tom_mid';
    case 'floor_tom':
    default:
      return 'floor_tom';
  }
}

export const RhythmDiagram: React.FC<RhythmDiagramProps> = ({ rhythm }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      if (isPlayingRef.current) {
        stopMusicEnginePlayback();
      }
    };
  }, []);

  const handlePlayRhythm = () => {
    if (isPlaying) {
      stopMusicEnginePlayback();
      setIsPlaying(false);
      return;
    }

    setIsPlaying(true);
    const unitToPlay: DrumExerciseUnit = rhythm.unit || {
      id: rhythm.id,
      title: rhythm.name,
      category: rhythm.category || 'groove',
      styleId: rhythm.styleId,
      level: rhythm.level || 'iniciante',
      timeSignature: (rhythm.timeSignature as DrumExerciseUnit['timeSignature']) || '4/4',
      subdivision: rhythm.subdivision || 'semicolcheia',
      stepsPerBar: 16,
      recommendedBpmRange: [90, 120],
      description: rhythm.description,
      hits: rhythm.events.map((ev) => ({
        stepIndex: Math.min(15, Math.max(0, Math.round((ev.beat - 1) * 4))),
        limb: ev.limb,
        piece: mapElementToPiece(ev.element),
        accent: ev.accent,
        ghost: ev.ghost,
        dynamic: ev.accent ? 'ff' : ev.ghost ? 'pp' : 'mf',
      })),
    };

    const bpmMatch = rhythm.tempoRecommended.match(/(\d+)/);
    const baseBpm = unitToPlay.recommendedBpmRange?.[0] || (bpmMatch ? Number(bpmMatch[1]) : 96);

    playDrumExercisePattern(unitToPlay, baseBpm, 1, false, undefined, () => {
      setIsPlaying(false);
    });
  };

  return (
    <div className="bg-white border border-[#D9D9D9] rounded-2xl p-4 sm:p-5 shadow-xs hover:border-[#7B1E2B] transition-all space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-2 rounded-xl bg-[#F5E8EA] text-[#7B1E2B] shrink-0">
            <Disc className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#7B1E2B] block truncate">
              {rhythm.genre} · {rhythm.timeSignature}
            </span>
            <h4 className="text-base font-black text-[#25252A] truncate">{rhythm.name}</h4>
          </div>
        </div>
        <span className="text-xs font-mono-code font-bold tabular-nums whitespace-nowrap shrink-0 text-[#666672]">
          {rhythm.tempoRecommended}
        </span>
      </div>

      <p className="text-xs text-[#4D4D54] font-medium leading-relaxed">{rhythm.description}</p>

      {rhythm.rudimentSticking && (
        <div className="bg-[#F8F7F4] p-3 rounded-xl border border-[#D9D9D9] space-y-1">
          <span className="text-[10px] font-mono-code font-bold uppercase text-[#666672] block">
            Sticking (Baquetas):
          </span>
          <div className="flex flex-wrap gap-1.5 font-mono-code font-black text-xs text-[#7B1E2B]">
            {rhythm.rudimentSticking.slice(0, 16).map((hand, hIdx) => (
              <span key={`stick-${hIdx}`} className="px-2 py-0.5 bg-white rounded-md border border-[#D9D9D9]">
                {hand}
              </span>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handlePlayRhythm}
        className="w-full flex items-center justify-center gap-2 min-h-[40px] py-2 px-4 bg-[#7B1E2B] hover:bg-[#B52A3A] text-white rounded-xl text-xs font-bold transition shadow-xs whitespace-nowrap cursor-pointer"
      >
        {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
        <span>{isPlaying ? 'Parar Groove' : 'Ouvir Groove Rítmico Real'}</span>
      </button>
    </div>
  );
};
