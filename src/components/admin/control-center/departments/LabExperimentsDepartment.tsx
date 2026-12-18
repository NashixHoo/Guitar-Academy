import React, { useCallback, useEffect, useState } from 'react';
import { FlaskConical, Lock } from 'lucide-react';
import { fetchAdminCommerceOverview } from '../../../../services/commerceService';
import { PROFESSOR_IA_ENABLED } from '../../../../services/professorService';
import { verifyCurriculumIntegrity } from '../../../../academia/curriculo/mestreCurriculumRegistry';
import type { CommerceProduct } from '../../../../types/commerce';
import { auditMusicalStylesCatalog } from '../controlCenterDataService';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
} from '../departmentShared';
import type { DepartmentViewProps } from './types';

export const LabExperimentsDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenDepartment,
  onOpenLegacyAdmin,
}) => {
  const [experimentalProducts, setExperimentalProducts] = useState<CommerceProduct[]>([]);
  const [totalProducts, setTotalProducts] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const curriculumAudit = verifyCurriculumIntegrity();
  const stylesAudit = auditMusicalStylesCatalog();

  const loadLabData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const overview = await fetchAdminCommerceOverview();
      setTotalProducts(overview.products.length);
      setExperimentalProducts(
        overview.products.filter((p) => p.productType === 'experimental_course')
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao consultar produtos experimentais no catálogo real.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLabData();
  }, [loadLabData]);

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadLabData}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Abrir Catálogo Comercial',
        tab: 'commerce',
        onOpen: onOpenLegacyAdmin,
      }}
      governanceNote="Experimentos de IA (Professor IA) permanecem expressamente fora do escopo e desabilitados."
    >
      {error && (
        <StateBanner
          variant="error"
          title="Falha ao consultar catálogo experimental"
          message={error}
          onRetry={loadLabData}
        />
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Cursos experimentais"
          value={isLoading ? '—' : experimentalProducts.length}
          detail={
            totalProducts !== null
              ? `De ${totalProducts} produtos cadastrados`
              : 'productType === experimental_course'
          }
          accent="gold"
        />
        <KpiCard
          label="Integridade curricular"
          value={curriculumAudit.isValid ? 'Válida' : 'Atenção'}
          detail={`${curriculumAudit.totalLessons} aulas verificadas`}
          accent={curriculumAudit.isValid ? 'emerald' : 'scarlet'}
        />
        <KpiCard
          label="Auditoria Music Engine"
          value={stylesAudit.isHealthy ? 'Íntegro' : 'Revisar'}
          detail={`${stylesAudit.totalStyles} estilos validados em memória`}
          accent={stylesAudit.isHealthy ? 'emerald' : 'scarlet'}
        />
        <KpiCard
          label="Professor IA"
          value={PROFESSOR_IA_ENABLED ? 'Ativo' : 'Fora do escopo'}
          detail="Bloqueado por configuração estática"
        />
      </section>

      <section className="border border-[#27272A] bg-[#121215]">
        <div className="flex items-center gap-2 border-b border-[#27272A] px-5 py-3.5">
          <FlaskConical className="w-4 h-4 text-[#C5A059]" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Ofertas classificadas como curso experimental
          </h2>
        </div>
        <div className="p-5">
          {isLoading ? (
            <StateBanner
              variant="loading"
              message="Consultando produtos do tipo experimental_course..."
            />
          ) : experimentalProducts.length === 0 ? (
            <EmptyState
              title="Nenhum curso experimental cadastrado"
              description="Não há registros em products com productType igual a experimental_course. Quando cadastrados no módulo Comercial, eles serão listados aqui."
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
            <div className="divide-y divide-[#27272A] text-xs">
              {experimentalProducts.map((product) => (
                <div key={product.productId} className="py-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-zinc-100 font-medium">{product.name}</div>
                    <p className="text-zinc-400 mt-0.5">{product.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[#C5A059]">{product.status}</div>
                    <div className="text-zinc-500">{product.visibility}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-[#27272A] bg-[#121215] p-5 text-xs space-y-2">
          <h3 className="text-sm font-semibold text-zinc-100">
            Verificação determinística do núcleo acadêmico
          </h3>
          <div className="flex justify-between border-t border-[#27272A] pt-2">
            <span className="text-zinc-400">Violão / Guitarra / Baixo / Teclado / Bateria</span>
            <span className="font-mono text-zinc-200 tabular-nums">
              {curriculumAudit.violaoCount}/{curriculumAudit.guitarraCount}/{curriculumAudit.baixoCount}/{curriculumAudit.tecladoCount}/{curriculumAudit.bateriaCount}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#27272A] pt-2">
            <span className="text-zinc-400">IDs de aulas únicos</span>
            <span className={curriculumAudit.uniqueIdsValid ? 'text-emerald-400' : 'text-rose-400'}>
              {curriculumAudit.uniqueIdsValid ? 'Verificado' : 'Duplicidade detectada'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDepartment('music-library')}
            className="mt-2 inline-block text-[#C5A059] hover:text-amber-300"
          >
            Abrir diagnóstico da biblioteca musical →
          </button>
        </div>

        <div className="border border-[#27272A] bg-[#121215] p-5 text-xs space-y-2">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Restrição de escopo: Professor IA
            </h3>
          </div>
          <p className="text-zinc-400 leading-relaxed">
            O módulo de experimentos não cria, não ativa e não expõe endpoints ou controles para o Professor IA. A flag oficial permanece desligada ({String(PROFESSOR_IA_ENABLED)}).
          </p>
          <p className="text-zinc-500">
            Coleções dedicadas de testes A/B ainda não fazem parte do esquema firestore.rules e não são emuladas.
          </p>
        </div>
      </section>
    </DepartmentShell>
  );
};
