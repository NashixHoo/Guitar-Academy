import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Search } from 'lucide-react';
import {
  getAllExpandedCurriculumModules,
  OFFICIAL_COURSES,
  OFFICIAL_INSTRUMENTS,
  verifyCurriculumIntegrity,
} from '../../../../academia/curriculo/mestreCurriculumRegistry';
import type { AcademicInstrumentId } from '../../../../academia/core/types';
import {
  fetchAdminGlobalDirectory,
  type AdminDirectoryLoadResult,
} from '../../../../services/adminUsersService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const AcademyCurriculumDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenLegacyAdmin,
}) => {
  const [instrumentFilter, setInstrumentFilter] = useState<'all' | AcademicInstrumentId>('all');
  const [search, setSearch] = useState('');
  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(new Set());
  const [directory, setDirectory] = useState<AdminDirectoryLoadResult | null>(null);
  const [dirError, setDirError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const modules = useMemo(() => getAllExpandedCurriculumModules(), []);
  const integrity = useMemo(() => verifyCurriculumIntegrity(), []);

  const loadClassesContext = useCallback(async () => {
    setIsLoading(true);
    setDirError(null);
    try {
      const res = await fetchAdminGlobalDirectory();
      setDirectory(res);
    } catch (err) {
      setDirError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar contagem de turmas do Firestore.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClassesContext();
  }, [loadClassesContext]);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((mod) => {
      if (instrumentFilter !== 'all' && mod.instrumentId !== instrumentFilter) return false;
      if (!q) return true;
      if (mod.nome.toLowerCase().includes(q) || mod.objetivoAcademico.toLowerCase().includes(q)) {
        return true;
      }
      return mod.aulas.some(
        (lesson) =>
          lesson.titulo.toLowerCase().includes(q) ||
          lesson.id.toLowerCase().includes(q)
      );
    });
  }, [modules, instrumentFilter, search]);

  const toggleModule = (id: string) => {
    setExpandedModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadClassesContext}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Abrir Cursos (Clássico)',
        tab: 'courses',
        onOpen: onOpenLegacyAdmin,
      }}
      governanceNote="O currículo oficial de 300 aulas e cinco instrumentos é preservado em modo somente leitura neste painel."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Aulas oficiais"
          value={integrity.totalLessons}
          detail="60 aulas por instrumento"
          accent={integrity.isValid ? 'emerald' : 'scarlet'}
        />
        <KpiCard
          label="Instrumentos oficiais"
          value={OFFICIAL_INSTRUMENTS.length}
          detail="Violão, Guitarra, Baixo, Teclado e Bateria"
          accent="gold"
        />
        <KpiCard
          label="Módulos estruturados"
          value={modules.length}
          detail={`${OFFICIAL_COURSES.length} cursos formais registrados`}
        />
        <KpiCard
          label="Turmas vinculadas"
          value={directory ? directory.classes.length : '—'}
          detail={
            directory
              ? `${directory.enrollmentsCount} matrículas ativas`
              : 'Consultando Firestore'
          }
        />
      </section>

      {!integrity.isValid && (
        <StateBanner
          variant="error"
          title="Inconsistência detectada no currículo"
          message={integrity.errors.join(' · ')}
        />
      )}

      {dirError && (
        <StateBanner
          variant="warning"
          message={`Contagem de turmas indisponível: ${dirError}`}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar módulo, aula ou objetivo pedagógico..."
            aria-label="Buscar no currículo oficial"
            className="w-full pl-9 pr-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#C5A059]"
          />
        </div>

        <select
          value={instrumentFilter}
          onChange={(e) => setInstrumentFilter(e.target.value as typeof instrumentFilter)}
          aria-label="Filtrar por instrumento"
          className="px-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-200 focus:outline-none focus:border-[#C5A059]"
        >
          <option value="all">Todos os 5 instrumentos</option>
          {OFFICIAL_INSTRUMENTS.map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.name}
            </option>
          ))}
        </select>
      </div>

      {filteredModules.length === 0 ? (
        <EmptyState
          title="Nenhum módulo corresponde ao filtro"
          description="Ajuste a busca ou selecione outro instrumento oficial."
        />
      ) : (
        <div className="border border-[#27272A] bg-[#121215] divide-y divide-[#27272A]">
          {filteredModules.map((mod) => {
            const expanded = expandedModuleIds.has(mod.id);
            const instrumentName =
              OFFICIAL_INSTRUMENTS.find((i) => i.id === mod.instrumentId)?.name || mod.instrumentId;
            return (
              <div key={mod.id}>
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  aria-expanded={expanded}
                  className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#18181B] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {expanded ? (
                      <ChevronDown className="w-4 h-4 text-[#C5A059] mt-0.5 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-zinc-100">
                        {mod.nome}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {instrumentName} · Nível {mod.nivel} · {mod.objetivoAcademico}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                    {mod.aulas.length} aulas
                  </div>
                </button>

                {expanded && (
                  <div className="bg-[#09090B] border-t border-[#27272A] px-5 py-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      {mod.aulas.map((lesson, idx) => (
                        <div
                          key={lesson.id}
                          className="flex items-start gap-2.5 py-1.5 border-b border-[#27272A]/60"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#C5A059] mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-zinc-200">
                              <span className="font-mono text-zinc-500 mr-1.5">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {lesson.titulo}
                            </div>
                            <div className="font-mono text-[11px] text-zinc-500">
                              {lesson.id}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </DepartmentShell>
  );
};
