import React from 'react';
import { InstrumentId, OFFICIAL_INSTRUMENTS_META } from '../types/instrumentTypes';
import { Guitar, Zap, Activity, Music, Disc } from 'lucide-react';

interface InstrumentLibrarySelectorProps {
  selectedInstrument: InstrumentId;
  onSelectInstrument: (inst: InstrumentId) => void;
}

const ICON_MAP: Record<string, React.ElementType> = {
  Guitar,
  Zap,
  Activity,
  Music,
  Disc,
};

export const InstrumentLibrarySelector: React.FC<InstrumentLibrarySelectorProps> = ({
  selectedInstrument,
  onSelectInstrument,
}) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
      {(Object.keys(OFFICIAL_INSTRUMENTS_META) as InstrumentId[]).map((instId) => {
        const meta = OFFICIAL_INSTRUMENTS_META[instId];
        const Icon = ICON_MAP[meta.iconName] || Music;
        const isSelected = selectedInstrument === instId;

        return (
          <button
            key={`inst-lib-${instId}`}
            onClick={() => onSelectInstrument(instId)}
            className={`flex flex-col items-center p-4 rounded-2xl border transition text-center ${
              isSelected
                ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-sm'
                : 'bg-white text-[#25252A] border-[#D9D9D9] hover:border-[#7B1E2B]'
            }`}
          >
            <span className={`p-2 rounded-xl mb-2 ${isSelected ? 'bg-white/20 text-white' : 'bg-[#F5E8EA] text-[#7B1E2B]'}`}>
              <Icon className="w-5 h-5" />
            </span>
            <span className="text-xs font-black">{meta.name}</span>
            <span className={`text-[10px] mt-0.5 line-clamp-1 ${isSelected ? 'text-white/80' : 'text-[#666672]'}`}>
              {meta.namePlural}
            </span>
          </button>
        );
      })}
    </div>
  );
};
