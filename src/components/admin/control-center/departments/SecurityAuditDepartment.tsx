import React, { useCallback, useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { getProfessorApiBaseUrl, PROFESSOR_IA_ENABLED } from '../../../../services/professorService';
import { auth, FIRESTORE_DATABASE_ID } from '../../../../services/firebase';
import { AdminLogsPanel } from '../../AdminLogsPanel';
import {
  runBackendOverviewProbe,
  type DiagnosticProbeResult,
} from '../controlCenterDataService';
import { DepartmentShell, KpiCard, StateBanner } from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const SecurityAuditDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenLegacyAdmin,
}) => {
  const [probe, setProbe] = useState<DiagnosticProbeResult | null>(null);
  const [isProbing, setIsProbing] = useState(false);

  const runProbe = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setProbe({
        id: 'backend_api',
        label: 'API Administrativa Express',
        status: 'error',
        latencyMs: null,
        detail: 'Sessão de usuário não encontrada.',
      });
      return;
    }
    setIsProbing(true);
    const result = await runBackendOverviewProbe(
      () => currentUser.getIdToken(),
      getProfessorApiBaseUrl()
    );
    setProbe(result);
    setIsProbing(false);
  }, []);

  useEffect(() => {
    runProbe();
  }, [runProbe]);

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={runProbe}
      isRefreshing={isProbing}
      legacyAction={{
        label: 'Abrir Segurança Clássica',
        tab: 'security',
        onOpen: onOpenLegacyAdmin,
      }}
      governanceNote="Papel founder_ceo e alterações em firestore.rules permanecem exclusivamente sob controle de backend/regras."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Fonte de autorização"
          value="system_roles"
          detail="Validação server-side / rules Zero-Trust"
          accent="gold"
        />
        <KpiCard
          label="Verificação backend"
          value={
            isProbing
              ? 'Verificando...'
              : probe?.status === 'ok'
                ? 'Express OK'
                : probe?.status === 'warning'
                  ? 'Serverless'
                  : 'Negado'
          }
          detail={
            probe?.latencyMs !== null && probe?.latencyMs !== undefined
              ? `Latência medida: ${probe.latencyMs} ms`
              : 'Sondagem /api/admin/overview'
          }
          accent={
            probe?.status === 'ok'
              ? 'emerald'
              : probe?.status === 'error'
                ? 'scarlet'
                : 'default'
          }
        />
        <KpiCard
          label="Professor IA"
          value={PROFESSOR_IA_ENABLED ? 'Ativo' : 'Bloqueado'}
          detail="Fora do escopo administrativo"
          accent={PROFESSOR_IA_ENABLED ? 'scarlet' : 'emerald'}
        />
        <KpiCard
          label="Banco Firestore"
          value="Zero-Trust"
          detail={FIRESTORE_DATABASE_ID.slice(0, 26) + '…'}
        />
      </section>

      {probe && (
        <StateBanner
          variant={probe.status === 'ok' ? 'success' : probe.status === 'warning' ? 'info' : 'error'}
          title={probe.label}
          message={probe.detail}
          onRetry={runProbe}
        />
      )}

      <section className="border border-[#27272A] bg-[#121215] p-5">
        <div className="flex items-center gap-2 mb-3">
          <Lock className="w-4 h-4 text-[#C5A059]" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Postura de segurança verificável
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="border-t border-[#27272A] pt-3">
            <div className="font-medium text-zinc-200">Autorização RBAC</div>
            <p className="mt-1 text-zinc-400 leading-relaxed">
              O frontend nunca concede acesso por e-mail fixo, armazenamento local do navegador ou alternância visual. A verificação real ocorre via Firestore Rules e tokens Firebase ID.
            </p>
          </div>
          <div className="border-t border-[#27272A] pt-3">
            <div className="font-medium text-zinc-200">Proteção founder_ceo</div>
            <p className="mt-1 text-zinc-400 leading-relaxed">
              Nenhuma elevação ou simulação de privilégio founder_ceo está disponível na interface do Control Center.
            </p>
          </div>
          <div className="border-t border-[#27272A] pt-3">
            <div className="font-medium text-zinc-200">Integridade de regras</div>
            <p className="mt-1 text-zinc-400 leading-relaxed">
              O arquivo firestore.rules permanece imutável neste painel e exige revisão/deploy dedicado fora do navegador.
            </p>
          </div>
        </div>
      </section>

      <section className="border border-[#27272A] bg-[#09090B] p-4">
        <div className="flex items-center gap-2 mb-3 px-1">
          <ShieldCheck className="w-4 h-4 text-[#C5A059]" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Trilha de auditoria administrativa (admin_logs)
          </h2>
        </div>
        <AdminLogsPanel />
      </section>
    </DepartmentShell>
  );
};
