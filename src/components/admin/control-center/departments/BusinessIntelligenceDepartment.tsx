import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  fetchAdminGlobalDirectory,
  formatCourseLabel,
  type AdminDirectoryLoadResult,
} from '../../../../services/adminUsersService';
import { CommerceManagementPanel } from '../../CommerceManagementPanel';
import { FinancialDashboardPanel } from '../../FinancialDashboardPanel';
import {
  buildUsersCsv,
  computeReportsSummary,
  triggerCsvDownload,
} from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
  SubTabBar,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

type BiSubTab = 'reports' | 'commerce' | 'financial';

export const BusinessIntelligenceDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenLegacyAdmin,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<BiSubTab>('reports');
  const [directory, setDirectory] = useState<AdminDirectoryLoadResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchAdminGlobalDirectory();
      setDirectory(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar dados reais para relatórios e BI.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const summary = directory ? computeReportsSummary(directory.users) : null;

  const handleExportCsv = () => {
    if (!directory || directory.users.length === 0) return;
    const csv = buildUsersCsv(directory.users);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`guitar-academy-usuarios-${stamp}.csv`, csv);
    onNotify(`CSV exportado com ${directory.users.length} registros reais.`);
  };

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadDirectory}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Abrir Relatórios (Clássico)',
        tab: 'reports',
        onOpen: onOpenLegacyAdmin,
      }}
    >
      <SubTabBar<BiSubTab>
        ariaLabel="Seções de Business Intelligence"
        activeId={activeTab}
        onChange={setActiveTab}
        options={[
          { id: 'reports', label: 'Relatórios & Evasão' },
          { id: 'commerce', label: 'Comercial & Monetização' },
          { id: 'financial', label: 'Financeiro' },
        ]}
      />

      {activeTab === 'reports' && (
        <div className="space-y-6">
          {isLoading && (
            <StateBanner
              variant="loading"
              message="Consolidando métricas reais de usuários, matrículas e tempo de estudo..."
            />
          )}

          {error && (
            <StateBanner
              variant="error"
              title="Erro ao gerar consolidação"
              message={error}
              onRetry={loadDirectory}
            />
          )}

          {summary && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-400">
                  Métricas calculadas exclusivamente sobre registros reais do diretório ({directory?.directoryMode}).
                </p>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={summary.totalUsers === 0}
                  className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#C5A059]/60 bg-[#C5A059]/10 text-xs font-medium text-amber-100 hover:bg-[#C5A059]/20 disabled:opacity-40 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar usuários (.CSV)
                </button>
              </div>

              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard
                  label="Taxa de matrícula"
                  value={`${summary.enrollmentRatePct}%`}
                  detail={`${summary.enrolledStudents} matriculados de ${summary.totalUsers}`}
                  accent="gold"
                />
                <KpiCard
                  label="Sem matrícula ativa"
                  value={summary.nonEnrolledUsers}
                  detail="Contas registradas sem turma/curso ativo"
                />
                <KpiCard
                  label="Tempo de estudo registrado"
                  value={`${summary.totalStudyMinutes} min`}
                  detail={`Média: ${summary.averageStudyMinutesPerActiveLearner} min por aluno ativo`}
                />
                <KpiCard
                  label="Aulas concluídas"
                  value={summary.totalCompletedLessons}
                  detail={`${summary.usersWithStudyActivity} alunos com atividade registrada`}
                />
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <section className="border border-[#27272A] bg-[#121215] p-5">
                  <h2 className="text-sm font-semibold text-zinc-100 mb-3">
                    Distribuição por curso matriculado
                  </h2>
                  {summary.byCourse.length === 0 ? (
                    <EmptyState
                      title="Nenhuma matrícula por curso encontrada"
                      description="Quando houver matrículas vinculadas aos cursos oficiais, a contagem aparecerá aqui."
                    />
                  ) : (
                    <div className="divide-y divide-[#27272A] text-xs">
                      {summary.byCourse.map((row) => (
                        <div key={row.courseId} className="py-2.5 flex items-center justify-between">
                          <span className="text-zinc-300">{formatCourseLabel(row.courseId)}</span>
                          <span className="font-mono text-zinc-100 tabular-nums">{row.count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="border border-[#27272A] bg-[#121215] p-5">
                  <h2 className="text-sm font-semibold text-zinc-100 mb-3">
                    Distribuição por papel e provedor
                  </h2>
                  <div className="divide-y divide-[#27272A] text-xs">
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-zinc-300">Administradores</span>
                      <span className="font-mono text-zinc-100 tabular-nums">{summary.byRole.admin}</span>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-zinc-300">Professores</span>
                      <span className="font-mono text-zinc-100 tabular-nums">{summary.byRole.teacher}</span>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-zinc-300">Alunos</span>
                      <span className="font-mono text-zinc-100 tabular-nums">{summary.byRole.student}</span>
                    </div>
                    {summary.byProvider.map((p) => (
                      <div key={p.provider} className="py-2 flex items-center justify-between">
                        <span className="text-zinc-400">Provedor: {p.provider}</span>
                        <span className="font-mono text-zinc-200 tabular-nums">{p.count}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'commerce' && (
        <div className="border border-[#27272A] bg-[#09090B] p-4">
          <CommerceManagementPanel onNotify={onNotify} />
        </div>
      )}

      {activeTab === 'financial' && (
        <div className="border border-[#27272A] bg-[#09090B] p-4">
          <FinancialDashboardPanel onNotify={onNotify} />
        </div>
      )}
    </DepartmentShell>
  );
};
