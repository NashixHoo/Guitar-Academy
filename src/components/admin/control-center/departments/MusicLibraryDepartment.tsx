import React, { useMemo, useState } from 'react';
import { Library, Search } from 'lucide-react';
import {
  filterMusicalStylesCatalog,
  getStyleDifficultyLevel,
  getStyleHarmonicFamilyLabel,
} from '../../../../academia/music-engine/styles/stylesCatalog';
import type {
  MusicalStyleDefinition,
  MusicInstrumentId,
  SkillLevelId,
} from '../../../../academia/music-engine/types';
import { auditMusicalStylesCatalog } from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

const CATEGORY_LABELS: Record<MusicalStyleDefinition['category'], string> = {
  brasileiro: 'Brasileiro',
  jazz_blues_soul: 'Jazz / Blues / Soul',
  rock_metal: 'Rock / Metal',
  pop_worship_country: 'Pop / Worship / Country',
};

const INSTRUMENT_LABELS: Record<MusicInstrumentId, string> = {
  violao: 'Violão',
  guitarra: 'Guitarra',
  baixo: 'Baixo',
  teclado: 'Teclado',
  bateria: 'Bateria',
};

export const MusicLibraryDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenDepartment,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<'todas' | MusicalStyleDefinition['category']>('todas');
  const [level, setLevel] = useState<'todos' | SkillLevelId>('todos');
  const [instrument, setInstrument] = useState<MusicInstrumentId>('guitarra');
  const [auditRunCount, setAuditRunCount] = useState(1);

  const audit = useMemo(() => {
    void auditRunCount;
    return auditMusicalStylesCatalog();
  }, [auditRunCount]);

  const filteredStyles = useMemo(
    () =>
      filterMusicalStylesCatalog({
        category,
        level,
        instrument,
        searchTerm,
      }),
    [category, level, instrument, searchTerm]
  );

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={() => setAuditRunCount((c) => c + 1)}
      governanceNote="O Music Engine e o catálogo oficial de estilos são inspecionados em modo somente leitura, sem modificação de fórmulas ou voicings."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Estilos catalogados"
          value={audit.totalStyles}
          detail={`${audit.stylesWithProgressions} com progressões · ${audit.stylesWithScales} com escalas`}
          accent="gold"
        />
        <KpiCard
          label="Auditoria estrutural"
          value={audit.isHealthy ? 'Íntegro' : 'Alertas'}
          detail={
            audit.duplicateIds.length === 0 && audit.invalidBpmStyles.length === 0
              ? 'IDs únicos e faixas de BPM válidas'
              : `${audit.duplicateIds.length} duplicados · ${audit.invalidBpmStyles.length} BPM inválidos`
          }
          accent={audit.isHealthy ? 'emerald' : 'scarlet'}
        />
        <KpiCard
          label="Cobertura instrumental"
          value={`${Object.values(audit.instrumentsCoverage).filter((v) => v === audit.totalStyles).length} / 5`}
          detail="Violão, Guitarra, Baixo, Teclado e Bateria"
        />
        <KpiCard
          label="Resultados filtrados"
          value={filteredStyles.length}
          detail={`Foco técnico: ${INSTRUMENT_LABELS[instrument]}`}
        />
      </section>

      {!audit.isHealthy && (
        <StateBanner
          variant="warning"
          title="Anomalia detectada no catálogo"
          message={`IDs duplicados: ${audit.duplicateIds.join(', ') || 'nenhum'} · BPM inválidos: ${audit.invalidBpmStyles.join(', ') || 'nenhum'}`}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar estilo, levada ou traço harmônico..."
            aria-label="Buscar estilo musical"
            className="w-full pl-9 pr-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#C5A059]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as typeof category)}
          aria-label="Filtrar por categoria"
          className="px-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-200 focus:outline-none focus:border-[#C5A059]"
        >
          <option value="todas">Todas as categorias</option>
          {(Object.keys(CATEGORY_LABELS) as MusicalStyleDefinition['category'][]).map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>

        <select
          value={level}
          onChange={(e) => setLevel(e.target.value as typeof level)}
          aria-label="Filtrar por nível"
          className="px-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-200 focus:outline-none focus:border-[#C5A059]"
        >
          <option value="todos">Todos os níveis</option>
          <option value="iniciante">Iniciante</option>
          <option value="intermediario">Intermediário</option>
          <option value="avancado">Avançado</option>
        </select>

        <select
          value={instrument}
          onChange={(e) => setInstrument(e.target.value as MusicInstrumentId)}
          aria-label="Selecionar instrumento de referência"
          className="px-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-200 focus:outline-none focus:border-[#C5A059]"
        >
          {(Object.keys(INSTRUMENT_LABELS) as MusicInstrumentId[]).map((inst) => (
            <option key={inst} value={inst}>
              {INSTRUMENT_LABELS[inst]}
            </option>
          ))}
        </select>
      </div>

      {filteredStyles.length === 0 ? (
        <EmptyState
          title="Nenhum estilo encontrado"
          description="Ajuste a busca ou limpe os filtros de categoria e nível."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredStyles.map((style) => {
            const instApp = style.instrumentApplications[instrument];
            const difficulty = getStyleDifficultyLevel(style);
            return (
              <article
                key={style.id}
                className="border border-[#27272A] bg-[#121215] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Library className="w-4 h-4 text-[#C5A059]" />
                      <h3 className="text-sm font-semibold text-zinc-100">{style.namePt}</h3>
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      {CATEGORY_LABELS[style.category]} · {style.tonality} · Nível {difficulty}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs text-zinc-300 tabular-nums shrink-0">
                    <div>{style.typicalBpmRange[0]}–{style.typicalBpmRange[1]} BPM</div>
                    <div className="text-zinc-500">{style.typicalTimeSignatures.join(', ')}</div>
                  </div>
                </div>

                <div className="text-xs text-zinc-300">
                  <span className="text-zinc-500">Família harmônica:</span>{' '}
                  {getStyleHarmonicFamilyLabel(style)}
                </div>

                <div className="text-xs text-zinc-400 leading-relaxed">
                  <span className="text-zinc-300 font-medium">
                    {INSTRUMENT_LABELS[instrument]}:
                  </span>{' '}
                  {instApp.focus}
                </div>

                <div className="border-t border-[#27272A] pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>
                    Progressões: <span className="font-mono text-zinc-300">{style.recommendedProgressions.map((p) => p.join(' – ')).join(' | ')}</span>
                  </span>
                  <span className="font-mono">{style.id}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="text-xs text-zinc-400">
        Partituras editáveis ou upload de cifras ainda não possuem coleção dedicada em firestore.rules.{' '}
        <button
          type="button"
          onClick={() => onOpenDepartment('academy-curriculum')}
          className="text-[#C5A059] hover:text-amber-300"
        >
          Ver currículo oficial de 300 aulas →
        </button>
      </div>
    </DepartmentShell>
  );
};
