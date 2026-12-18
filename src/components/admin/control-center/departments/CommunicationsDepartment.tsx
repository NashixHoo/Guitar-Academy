import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Megaphone } from 'lucide-react';
import {
  fetchAdminGlobalDirectory,
  type AdminDirectoryLoadResult,
} from '../../../../services/adminUsersService';
import { CommerceConfigService } from '../../../../services/commerceService';
import { fetchPhase3OverviewAdmin } from '../../../../services/commercePhase3Service';
import type {
  CommerceGlobalConfig,
  CommercePhase3OverviewPayload,
} from '../../../../types/commerce';
import {
  computeCommunicationsSummary,
  formatDateTimePtBr,
} from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const CommunicationsDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenLegacyAdmin,
}) => {
  const [directory, setDirectory] = useState<AdminDirectoryLoadResult | null>(null);
  const [phase3, setPhase3] = useState<CommercePhase3OverviewPayload | null>(null);
  const [config, setConfig] = useState<CommerceGlobalConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaignWarning, setCampaignWarning] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setCampaignWarning(null);
    try {
      const [dirRes, cfgRes] = await Promise.all([
        fetchAdminGlobalDirectory(),
        CommerceConfigService.getAdminConfig(),
      ]);
      setDirectory(dirRes);
      setConfig(cfgRes.config);

      try {
        const p3 = await fetchPhase3OverviewAdmin();
        setPhase3(p3);
      } catch (p3Err) {
        setPhase3(null);
        setCampaignWarning(
          p3Err instanceof Error
            ? `Campanhas/anúncios indisponíveis: ${p3Err.message}`
            : 'Campanhas/anúncios indisponíveis nesta sessão.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar dados reais de comunicação e audiência.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = useMemo(
    () => computeCommunicationsSummary(directory?.users || [], phase3),
    [directory, phase3]
  );

  const advertisements = phase3?.advertisements || [];

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadData}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Gerenciar Campanhas',
        tab: 'commerce',
        onOpen: onOpenLegacyAdmin,
      }}
      governanceNote="Nenhum serviço externo de disparo de e-mail ou push está conectado neste painel; nenhum envio é simulado."
    >
      {error && (
        <StateBanner
          variant="error"
          title="Falha ao carregar audiência"
          message={error}
          onRetry={loadData}
        />
      )}

      {campaignWarning && <StateBanner variant="warning" message={campaignWarning} />}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Veiculação de campanhas"
          value={config ? (config.advertisementsEnabled ? 'Ativada' : 'Desativada') : '—'}
          detail="Flag advertisementsEnabled (fail-closed)"
          accent={config?.advertisementsEnabled ? 'gold' : 'default'}
        />
        <KpiCard
          label="Banners cadastrados"
          value={isLoading ? '—' : summary.totalAdvertisements}
          detail={`${summary.activeAdvertisements} ativos · ${summary.draftAdvertisements} rascunhos`}
        />
        <KpiCard
          label="Contas com e-mail válido"
          value={directory ? summary.accountsWithEmail : '—'}
          detail={
            directory
              ? `De ${summary.totalAccounts} contas no diretório`
              : 'Aguardando leitura'
          }
          accent="gold"
        />
        <KpiCard
          label="Segmento de alunos"
          value={directory ? summary.byRoleWithEmail.student : '—'}
          detail={
            directory
              ? `${summary.byRoleWithEmail.teacher} prof. · ${summary.byRoleWithEmail.admin} admin.`
              : 'Aguardando leitura'
          }
        />
      </section>

      <section className="border border-[#27272A] bg-[#121215]">
        <div className="flex items-center gap-2 border-b border-[#27272A] px-5 py-3.5">
          <Megaphone className="w-4 h-4 text-[#C5A059]" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Campanhas e comunicados visuais (advertisements)
          </h2>
        </div>
        <div className="p-5">
          {isLoading ? (
            <StateBanner
              variant="loading"
              message="Carregando campanhas reais da coleção advertisements..."
            />
          ) : advertisements.length === 0 ? (
            <EmptyState
              title="Nenhuma campanha cadastrada"
              description="Crie banners e comunicados institucionais com segmentação de público no módulo Comercial."
              action={
                <button
                  type="button"
                  onClick={() => onOpenLegacyAdmin('commerce')}
                  className="px-4 py-2 border border-[#27272A] text-xs font-medium text-zinc-200 hover:border-[#C5A059]"
                >
                  Abrir módulo Comercial
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#27272A] text-zinc-400">
                    <th className="px-3 py-2.5 font-medium">Título</th>
                    <th className="px-3 py-2.5 font-medium">Posição</th>
                    <th className="px-3 py-2.5 font-medium">Público-alvo</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Atualizado em</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]">
                  {advertisements.map((ad) => (
                    <tr key={ad.advertisementId} className="hover:bg-[#18181B]/70">
                      <td className="px-3 py-2.5">
                        <div className="text-zinc-100 font-medium">{ad.title}</div>
                        {ad.subtitle && (
                          <div className="text-zinc-500">{ad.subtitle}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-zinc-300">{ad.position}</td>
                      <td className="px-3 py-2.5 text-zinc-400">{ad.targetAudience}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            ad.status === 'active'
                              ? 'text-emerald-400 font-medium'
                              : ad.status === 'paused'
                                ? 'text-[#C5A059]'
                                : 'text-zinc-400'
                          }
                        >
                          {ad.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-500 tabular-nums whitespace-nowrap">
                        {formatDateTimePtBr(ad.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <StateBanner
        variant="info"
        title="Integração de disparo de mensagens"
        message="O disparo transacional de e-mails, templates e notificações push não está configurado em servidor nem em firestore.rules. O departamento exibe exclusivamente audiências reais e campanhas visuais persistidas."
      />
    </DepartmentShell>
  );
};
