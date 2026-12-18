import React, { useCallback, useEffect, useState } from 'react';
import { Flag, Lock } from 'lucide-react';
import { CommerceConfigService } from '../../../../services/commerceService';
import { PROFESSOR_IA_ENABLED } from '../../../../services/professorService';
import type { CommerceGlobalConfig } from '../../../../types/commerce';
import {
  buildCommerceFeatureFlagsList,
  formatDateTimePtBr,
} from '../controlCenterDataService';
import { DepartmentShell, KpiCard, StateBanner } from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const FeatureManagementDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenDepartment,
  onOpenLegacyAdmin,
}) => {
  const [config, setConfig] = useState<CommerceGlobalConfig | null>(null);
  const [mode, setMode] = useState<'backend_admin_sdk' | 'firestore_serverless' | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFlags = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await CommerceConfigService.getAdminConfig();
      setConfig(result.config);
      setMode(result.mode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao consultar as flags reais em platform_config/commerce.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlags();
  }, [loadFlags]);

  const flags = config ? buildCommerceFeatureFlagsList(config) : [];
  const enabledCount = flags.filter((f) => f.enabled).length;

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadFlags}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Gerenciar Chaves Comerciais',
        tab: 'commerce',
        onOpen: onOpenLegacyAdmin,
      }}
      governanceNote="Alterações de chaves comerciais exigem confirmação explícita no módulo Comercial (platform_config/commerce)."
    >
      {isLoading && (
        <StateBanner
          variant="loading"
          message="Lendo estado real das flags fail-closed em platform_config/commerce..."
        />
      )}

      {error && (
        <StateBanner
          variant="error"
          title="Falha ao ler configuração de flags"
          message={error}
          onRetry={loadFlags}
        />
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Flags comerciais ativas"
          value={config ? `${enabledCount} / ${flags.length}` : '—'}
          detail={enabledCount === 0 ? 'Todas em estado desligado' : 'Ativação explícita detectada'}
          accent={enabledCount === 0 ? 'emerald' : 'gold'}
        />
        <KpiCard
          label="Fail-Closed verificado"
          value={config ? (config.failClosedVerified ? 'Sim' : 'Revisar') : '—'}
          detail={config ? `Moeda padrão: ${config.defaultCurrency}` : 'Aguardando leitura'}
        />
        <KpiCard
          label="Professor IA (Bloqueado)"
          value={PROFESSOR_IA_ENABLED ? 'Ativo' : 'Desativado'}
          detail="Constante estática fora do escopo"
          accent={PROFESSOR_IA_ENABLED ? 'scarlet' : 'emerald'}
        />
        <KpiCard
          label="Última atualização"
          value={config?.updatedAt ? formatDateTimePtBr(config.updatedAt) : 'Padrão'}
          detail={mode ? `Origem: ${mode}` : 'platform_config/commerce'}
        />
      </section>

      <section className="border border-[#27272A] bg-[#121215]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#C5A059]" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Inventário real de feature flags (somente leitura)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenDepartment('business-intelligence')}
            className="text-xs text-[#C5A059] hover:text-amber-300"
          >
            Ir para Business Intelligence
          </button>
        </div>

        <div className="divide-y divide-[#27272A]">
          {flags.map((flag) => (
            <div
              key={flag.key}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="text-zinc-100 font-medium">
                  {flag.label}
                  <span className="ml-2 font-mono text-[11px] text-zinc-500">
                    {flag.key}
                  </span>
                </div>
                <p className="mt-0.5 text-zinc-400">{flag.description}</p>
              </div>
              <div className="text-right shrink-0">
                <span className={flag.enabled ? 'text-[#C5A059] font-medium' : 'text-zinc-400'}>
                  {flag.enabled ? 'Ativada' : 'Desativada'}
                </span>
                <div className="text-[11px] text-zinc-500">
                  Padrão seguro: false
                </div>
              </div>
            </div>
          ))}

          <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-[#18181B]/50">
            <div className="min-w-0">
              <div className="text-zinc-200 font-medium inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-zinc-500" />
                Professor IA
                <span className="ml-1 font-mono text-[11px] text-zinc-500">
                  PROFESSOR_IA_ENABLED
                </span>
              </div>
              <p className="mt-0.5 text-zinc-500">
                Explicitamente fora do escopo do Control Center. Nenhuma chave de ativação está exposta na interface.
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-emerald-400 font-medium">Bloqueado (false)</span>
              <div className="text-[11px] text-zinc-500">Imutável em runtime</div>
            </div>
          </div>
        </div>
      </section>

      {config?.lastActivationReason && (
        <StateBanner
          variant="info"
          title="Última justificativa registrada"
          message={`${config.lastActivationReason} — ${config.updatedByEmail || config.updatedBy || 'autor não informado'}`}
        />
      )}

      <StateBanner
        variant="info"
        title="Escopo de estruturação"
        message="Este departamento consolida as flags reais já persistidas em platform_config/commerce. Coleções genéricas de feature flags com rollout percentual ainda não existem em firestore.rules e não são simuladas."
      />
    </DepartmentShell>
  );
};
