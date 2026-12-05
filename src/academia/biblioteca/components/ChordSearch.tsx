import React from 'react';
import { Search } from 'lucide-react';

interface ChordSearchProps {
  searchTerm: string;
  onSearchChange: (term: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  categories: Array<{ id: string; label: string }>;
}

export const ChordSearch: React.FC<ChordSearchProps> = ({
  searchTerm,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categories,
}) => {
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666672]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Pesquisar por nome, símbolo ou nota (ex: C, Am, G7, Dó)..."
          className="w-full pl-10 pr-4 py-3 bg-white border border-[#D9D9D9] rounded-2xl text-sm font-medium text-[#25252A] placeholder-[#666672] focus:outline-none focus:border-[#7B1E2B] transition"
        />
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => (
          <button
            key={`cat-${cat.id}`}
            onClick={() => onCategoryChange(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
              selectedCategory === cat.id
                ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                : 'bg-white text-[#666672] border-[#D9D9D9] hover:border-[#7B1E2B]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>
    </div>
  );
};
