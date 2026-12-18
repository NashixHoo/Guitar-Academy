import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, Search } from 'lucide-react';
import {
  fetchAdminGlobalDirectory,
  formatCourseLabel,
  type AdminDirectoryLoadResult,
} from '../../../../services/adminUsersService';
import { fetchPhase3OverviewAdmin } from '../../../../services/commercePhase3Service';
import type { ClassWaitlistEntry } from '../../../../types/commerce';
import {
  computeCommunityMetrics,
  formatDateTimePtBr,
} from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const CommunityManagementDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenLegacyAdmin,
}) => {
  const [directory, setDirectory] = useState<AdminDirectoryLoadResult | null>(null);
  const [waitlist, setWaitlist] = useState<ClassWaitlistEntry[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phase3Warning, setPhase3Warning] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setPhase3Warning(null);
    try {
      const dirRes = await fetchAdminGlobalDirectory();
      setDirectory(dirRes);
      try {
        const phase3 = await fetchPhase3OverviewAdmin();
        setWaitlist(phase3.waitlist || []);
      } catch (p3Err) {
        setWaitlist([]);
        setPhase3Warning(
          p3Err instanceof Error
            ? `Lista de espera indisponível: ${p3Err.message}`
            : 'Lista de espera indisponível nesta sessão.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar turmas e alunos matriculados.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metrics = useMemo(
    () =>
      computeCommunityMetrics({
        users: directory?.users || [],
        classes: directory?.classes || [],
        waitlist,
      }),
    [directory, waitlist]
  );

  const filteredClasses = useMemo(() => {
    const list = directory?.classes || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.teacherName || '').toLowerCase().includes(q)
    );
  }, [directory, search]);

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadData}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Gerenciar Turmas',
        tab: 'classes',
        onOpen: onOpenLegacyAdmin,
      }}
    >
      {error && (
        <StateBanner
          variant="error"
          title="Erro ao carregar comunidade acadêmica"
          message={error}
          onRetry={loadData}
        />
      )}

      {phase3Warning && (
        <StateBanner
          variant="warning"
          message={phase3Warning}
        />
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Alunos matriculados"
          value={directory ? metrics.enrolledStudentsCount : '—'}
          detail="Vínculos reais em turmas/cursos"
          accent="gold"
        />
        <KpiCard
          label="Turmas ativas"
          value={directory ? `${metrics.activeClassesCount} / ${metrics.totalClassesCount}` : '—'}
          detail={
            metrics.totalSeatCapacity > 0
              ? `Capacidade declarada: ${metrics.totalSeatCapacity} vagas`
              : 'Sem limite global informado'
          }
        />
        <KpiCard
          label="Lista de espera (aguardando)"
          value={isLoading ? '—' : metrics.waitlistWaiting}
          detail={`${metrics.waitlistSummoned} convocados · ${metrics.waitlistConverted} convertidos`}
        />
        <KpiCard
          label="Total em class_waitlist"
          value={isLoading ? '—' : metrics.waitlistTotal}
          detail={`${metrics.waitlistExpiredOrCancelled} expirados/cancelados`}
        />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#C5A059]" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Ocupação das turmas da comunidade
            </h2>
          </div>
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar turma ou professor..."
              aria-label="Filtrar turma"
              className="w-full pl-9 pr-3 py-1.5 border border-[#27272A] bg-[#121215] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#C5A059]"
            />
          </div>
        </div>

        {isLoading ? (
          <StateBanner variant="loading" message="Carregando ocupação real das turmas..." />
        ) : filteredClasses.length === 0 ? (
          <EmptyState
            title="Nenhuma turma encontrada"
            description="Quando turmas forem criadas no Firestore, a ocupação e os professores responsáveis serão exibidos aqui."
          />
        ) : (
          <div className="border border-[#27272A] bg-[#121215] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#27272A] text-zinc-400">
                  <th className="px-4 py-3 font-medium">Turma</th>
                  <th className="px-4 py-3 font-medium">Curso</th>
                  <th className="px-4 py-3 font-medium">Professor</th>
                  <th className="px-4 py-3 font-medium">Alunos / Capacidade</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]">
                {filteredClasses.map((cls) => {
                  const count = directory?.enrolledUsersCountByClass[cls.id] ?? 0;
                  return (
                    <tr key={cls.id} className="hover:bg-[#18181B]/70">
                      <td className="px-4 py-3">
                        <div className="text-zinc-100 font-medium">{cls.name}</div>
                        <div className="font-mono text-[11px] text-zinc-500">{cls.code}</div>
                      </td>
                      <td className="px-4 py-3 text-zinc-300">
                        {cls.courseId ? formatCourseLabel(cls.courseId) : cls.instrument || '—'}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">
                        {cls.teacherName || cls.teacherEmail}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-200 tabular-nums">
                        {count}
                        {cls.maxStudents ? ` / ${cls.maxStudents}` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cls.active ? 'text-emerald-400' : 'text-zinc-500'}>
                          {cls.active ? 'Ativa' : 'Inativa'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="border border-[#27272A] bg-[#121215]">
        <div className="border-b border-[#27272A] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Fila de espera registrada (class_waitlist)
          </h2>
        </div>
        <div className="p-5">
          {waitlist.length === 0 ? (
            <EmptyState
              title="Lista de espera vazia"
              description="Nenhum aluno está registrado na coleção class_waitlist no momento."
            />
          ) : (
            <div className="divide-y divide-[#27272A] text-xs">
              {waitlist.slice(0, 15).map((entry) => (
                <div key={entry.waitlistId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-zinc-200">{entry.studentEmail || entry.studentUid}</div>
                    <div className="text-zinc-500">
                      Turma: <span className="font-mono">{entry.classId}</span> · Prioridade {entry.priorityOrder}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[#C5A059]">{entry.status}</span>
                    <div className="text-zinc-500 tabular-nums">{formatDateTimePtBr(entry.joinedAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <StateBanner
        variant="info"
        title="Limite arquitetural atual"
        message="A moderação de fórum público e denúncias ainda não possui coleções definidas em firestore.rules. A comunidade pública existente permanece inalterada."
      />
    </DepartmentShell>
  );
};
