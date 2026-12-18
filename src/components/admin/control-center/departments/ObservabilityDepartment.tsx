import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Server } from 'lucide-react';
import { auth } from '../../../../services/firebase';
import { fetchRecentAdminLogs, type AdminLogEntry } from '../../../../services/adminLogsService';
import { getProfessorApiBaseUrl } from '../../../../services/professorService';
import {
  extractCriticalLogs,
  formatDateTimePtBr,
  runBackendOverviewProbe,
  type DiagnosticProbeResult,
} from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const ObservabilityDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenDepartment,
  onOpenLegacyAdmin,
}) => {
  const [probes, setProbes] = useState<DiagnosticProbeResult[]>([]);
  const [alertLogs, setAlertLogs] = useState<AdminLogEntry[]>([]);
  const [swCount, setSwCount] = useState<number | null>(null);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const runDiagnostics = useCallback(async () => {
    setIsRunning(true);
    const results: DiagnosticProbeResult[] = [];
    const currentUser = auth.currentUser;

    // 1. Auth token probe
    const authStart = performance.now();
    if (!currentUser) {
      results.push({
        id: 'auth_session',
        label: 'Sessão Firebase Auth',
        status: 'error',
        latencyMs: null,
        detail: 'Nenhum usuário autenticado encontrado no contexto.',
      });
    } else {
      try {
        await currentUser.getIdToken();
        results.push({
          id: 'auth_session',
          label: 'Sessão Firebase Auth',
          status: 'ok',
          latencyMs: Math.max(0, Math.round(performance.now() - authStart)),
          detail: `Token ID obtido com sucesso (${currentUser.email || currentUser.uid}).`,
        });
      } catch (err) {
        results.push({
          id: 'auth_session',
          label: 'Sessão Firebase Auth',
          status: 'error',
          latencyMs: Math.max(0, Math.round(performance.now() - authStart)),
          detail: err instanceof Error ? err.message : 'Falha ao obter ID token.',
        });
      }
    }

    // 2. Firestore admin_logs read probe
    const dbStart = performance.now();
    try {
      const logs = await fetchRecentAdminLogs(40);
      results.push({
        id: 'firestore_logs',
        label: 'Leitura Firestore (admin_logs)',
        status: 'ok',
        latencyMs: Math.max(0, Math.round(performance.now() - dbStart)),
        detail: `${logs.length} eventos recentes lidos diretamente do Firestore.`,
      });
      setAlertLogs(extractCriticalLogs(logs));
    } catch (err) {
      results.push({
        id: 'firestore_logs',
        label: 'Leitura Firestore (admin_logs)',
        status: 'error',
        latencyMs: Math.max(0, Math.round(performance.now() - dbStart)),
        detail: err instanceof Error ? err.message : 'Falha ao consultar admin_logs.',
      });
      setAlertLogs([]);
    }

    // 3. Backend Express probe
    if (currentUser) {
      results.push(
        await runBackendOverviewProbe(
          () => currentUser.getIdToken(),
          getProfessorApiBaseUrl()
        )
      );
    }

    // 4. Service Worker inspection
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        setSwCount(regs.length);
      } catch {
        setSwCount(null);
      }
    } else {
      setSwCount(null);
    }

    setProbes(results);
    setLastRunAt(new Date().toISOString());
    setIsRunning(false);
  }, []);

  useEffect(() => {
    runDiagnostics();
  }, [runDiagnostics]);

  const okCount = probes.filter((p) => p.status === 'ok').length;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : null;

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={runDiagnostics}
      isRefreshing={isRunning}
      legacyAction={{
        label: 'Abrir Logs Completos',
        tab: 'security',
        onOpen: onOpenLegacyAdmin,
      }}
      governanceNote="As medições abaixo são executadas sob demanda no navegador; não há métricas contínuas fictícias ou simulação de APM."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Sondagens saudáveis"
          value={probes.length > 0 ? `${okCount} / ${probes.length}` : '—'}
          detail={lastRunAt ? `Executado em ${formatDateTimePtBr(lastRunAt)}` : 'Aguardando execução'}
          accent={okCount === probes.length && probes.length > 0 ? 'emerald' : 'gold'}
        />
        <KpiCard
          label="Alertas warning/critical"
          value={isRunning ? '—' : alertLogs.length}
          detail="Nos últimos 40 eventos de admin_logs"
          accent={alertLogs.length > 0 ? 'scarlet' : 'emerald'}
        />
        <KpiCard
          label="Conectividade do cliente"
          value={isOnline === null ? 'N/D' : isOnline ? 'Online' : 'Offline'}
          detail="Estado real navigator.onLine"
        />
        <KpiCard
          label="Service Workers ativos"
          value={swCount === null ? 'N/D' : swCount}
          detail="Registros detectados no navegador"
        />
      </section>

      {isRunning && (
        <StateBanner
          variant="loading"
          message="Executando sondagens reais de Auth, Firestore e API administrativa..."
        />
      )}

      <section className="border border-[#27272A] bg-[#121215]">
        <div className="flex items-center gap-2 border-b border-[#27272A] px-5 py-3.5">
          <Server className="w-4 h-4 text-[#C5A059]" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Resultado das sondagens sob demanda
          </h2>
        </div>
        <div className="divide-y divide-[#27272A]">
          {probes.map((probe) => (
            <div
              key={probe.id}
              className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="text-zinc-100 font-medium">{probe.label}</div>
                <p className="mt-0.5 text-zinc-400">{probe.detail}</p>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={
                    probe.status === 'ok'
                      ? 'text-emerald-400 font-medium'
                      : probe.status === 'warning'
                        ? 'text-[#C5A059] font-medium'
                        : 'text-rose-400 font-medium'
                  }
                >
                  {probe.status === 'ok'
                    ? 'OK'
                    : probe.status === 'warning'
                      ? 'Aviso / Serverless'
                      : 'Erro'}
                </div>
                {probe.latencyMs !== null && (
                  <div className="text-zinc-500 font-mono tabular-nums mt-0.5">
                    {probe.latencyMs} ms
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border border-[#27272A] bg-[#121215]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#C5A059]" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Eventos de severidade warning ou critical
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenDepartment('security-audit')}
            className="text-xs text-[#C5A059] hover:text-amber-300"
          >
            Abrir trilha completa →
          </button>
        </div>

        <div className="p-5">
          {alertLogs.length === 0 ? (
            <EmptyState
              title="Nenhum alerta crítico ou de aviso recente"
              description="Os últimos 40 registros de admin_logs não contêm eventos classificados como warning ou critical."
            />
          ) : (
            <div className="divide-y divide-[#27272A] text-xs">
              {alertLogs.map((entry) => (
                <div key={entry.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-zinc-100 font-medium">{entry.action}</div>
                    <div className="text-zinc-500 mt-0.5">
                      <span className="font-mono text-zinc-400">{entry.eventType}</span>
                      {' · '}
                      {entry.actorEmail || entry.actorUid}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={entry.severity === 'critical' ? 'text-rose-400 font-medium' : 'text-[#C5A059]'}>
                      {entry.severity}
                    </span>
                    <div className="text-zinc-500 tabular-nums mt-0.5">
                      {formatDateTimePtBr(entry.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </DepartmentShell>
  );
};
