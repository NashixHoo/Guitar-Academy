import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';
import { fetchAdminGlobalDirectory, type AdminDirectoryLoadResult } from '../../../../services/adminUsersService';
import { fetchRecentAdminLogs, type AdminLogEntry } from '../../../../services/adminLogsService';
import { CommerceConfigService } from '../../../../services/commerceService';
import type { CommerceGlobalConfig } from '../../../../types/commerce';
import {
  getAllExpandedCurriculumModules,
  OFFICIAL_INSTRUMENTS,
  verifyCurriculumIntegrity,
} from '../../../../academia/curriculo/mestreCurriculumRegistry';
import {
  CONTROL_DEPARTMENTS,
  getDepartmentStatusLabel,
} from '../controlCenterRegistry';
import {
  buildCommerceFeatureFlagsList,
  computeReportsSummary,
  formatDateTimePtBr,
} from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
  getStatusTextClass,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const OverviewDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenDepartment,
  onOpenLegacyAdmin,
}) => {
  const [directory, setDirectory] = useState<AdminDirectoryLoadResult | null>(null);
  const [logs, setLogs] = useState<AdminLogEntry[]>([]);
  const [commerceConfig, setCommerceConfig] = useState<CommerceGlobalConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const curriculumIntegrity = verifyCurriculumIntegrity();
  const totalModules = getAllExpandedCurriculumModules().length;

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dirResult, logsResult, configResult] = await Promise.all([
        fetchAdminGlobalDirectory(),
        fetchRecentAdminLogs(12),
        CommerceConfigService.getAdminConfig(),
      ]);
      setDirectory(dirResult);
      setLogs(logsResult);
      setCommerceConfig(configResult.config);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os indicadores reais do painel executivo.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = directory ? computeReportsSummary(directory.users) : null;
  const activeFlagsCount = commerceConfig
    ? buildCommerceFeatureFlagsList(commerceConfig).filter((f) => f.enabled).length
    : null;

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadData}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Abrir Dashboard Clássico',
        tab: 'overview',
        onOpen: onOpenLegacyAdmin,
      }}
    >
      {isLoading && (
        <StateBanner
          variant="loading"
          message="Carregando diretório de usuários, logs recentes e configuração comercial..."
        />
      )}

      {error && (
        <StateBanner
          variant="error"
          title="Falha ao carregar indicadores"
          message={error}
          onRetry={loadData}
        />
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Usuários registrados"
          value={summary ? summary.totalUsers : '—'}
          detail={
            summary
              ? `${summary.activeUsers} ativos · ${summary.suspendedUsers} suspensos`
              : 'Aguardando leitura real'
          }
          accent="gold"
        />
        <KpiCard
          label="Turmas & matrículas"
          value={directory ? directory.classes.length : '—'}
          detail={
            directory
              ? `${directory.enrollmentsCount} matrículas · ${directory.enrolledStudentsCount} alunos`
              : 'Aguardando leitura real'
          }
        />
        <KpiCard
          label="Currículo oficial"
          value={`${curriculumIntegrity.totalLessons} aulas`}
          detail={`${OFFICIAL_INSTRUMENTS.length} instrumentos · ${totalModules} módulos`}
          accent={curriculumIntegrity.isValid ? 'emerald' : 'scarlet'}
        />
        <KpiCard
          label="Flags comerciais ativas"
          value={activeFlagsCount !== null ? `${activeFlagsCount} / 7` : '—'}
          detail={
            activeFlagsCount === 0
              ? 'Modo fail-closed verificado'
              : activeFlagsCount !== null
                ? 'Revisar em Feature Management'
                : 'Aguardando leitura real'
          }
        />
      </section>

      {directory?.warnings && directory.warnings.length > 0 && (
        <StateBanner
          variant="warning"
          title="Avisos do modo de leitura"
          message={directory.warnings.join(' · ')}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 border border-[#27272A] bg-[#121215]">
          <div className="flex items-center justify-between border-b border-[#27272A] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C5A059]" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Eventos recentes de auditoria
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenDepartment('security-audit')}
              className="text-xs text-[#C5A059] hover:text-amber-300 inline-flex items-center gap-1"
            >
              Ver trilha completa
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isLoading && logs.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="Nenhum evento recente encontrado"
                description="A coleção admin_logs não retornou registros recentes para esta sessão."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#27272A]">
              {logs.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3 flex flex-wrap items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-zinc-200 font-medium truncate">
                      {entry.action}
                    </div>
                    <div className="mt-0.5 text-zinc-500">
                      <span className="font-mono text-zinc-400">{entry.eventType}</span>
                      {' · '}
                      {entry.actorEmail || entry.actorUid}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={
                        entry.severity === 'critical'
                          ? 'text-rose-400 font-medium'
                          : entry.severity === 'warning'
                            ? 'text-[#C5A059]'
                            : 'text-zinc-400'
                      }
                    >
                      {entry.severity}
                    </div>
                    <div className="text-zinc-500 tabular-nums mt-0.5">
                      {formatDateTimePtBr(entry.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 border border-[#27272A] bg-[#121215]">
          <div className="flex items-center gap-2 border-b border-[#27272A] px-5 py-3.5">
            <BookOpen className="w-4 h-4 text-[#C5A059]" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Acesso direto aos 12 departamentos
            </h2>
          </div>
          <div className="divide-y divide-[#27272A] max-h-[420px] overflow-y-auto">
            {CONTROL_DEPARTMENTS.filter((d) => d.id !== department.id).map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => onOpenDepartment(dept.id)}
                className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#18181B] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs text-zinc-200 font-medium">
                    <span className="font-mono text-zinc-500 mr-2">{dept.number}</span>
                    {dept.name}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                    {dept.description}
                  </div>
                </div>
                <span className={`text-[11px] shrink-0 ${getStatusTextClass(dept.status)}`}>
                  {getDepartmentStatusLabel(dept.status)}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </DepartmentShell>
  );
};
