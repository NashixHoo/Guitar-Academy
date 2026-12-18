import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Rocket } from 'lucide-react';
import { getReleaseEnvironmentSnapshot } from '../controlCenterDataService';
import { DepartmentShell, KpiCard, StateBanner } from '../departmentShared';
import type { DepartmentViewProps } from './types';

const RELEASE_GATES = [
  {
    id: 'runtime',
    label: 'Ambiente de build e CI',
    detail: 'Node >= 24.12.0, Temurin Java 25 e firebase-tools@16.0.1 fixado em devDependencies.',
  },
  {
    id: 'gates',
    label: 'Pipeline GitHub Actions',
    detail: '6 verificações obrigatórias (lint, TypeScript, testes, regressão, segurança/emulador e build) antes do deploy.',
  },
  {
    id: 'rules',
    label: 'Regras Firestore',
    detail: 'firestore.rules permanece congelado neste patch e requer deploy explícito fora do navegador.',
  },
  {
    id: 'scope',
    label: 'Restrição Professor IA',
    detail: 'PROFESSOR_IA_ENABLED permanece false e sem rotas ou menus administrativos ativos.',
  },
];

export const OperationsReleasesDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
}) => {
  const [swCount, setSwCount] = useState<number | null>(null);
  const [swScopes, setSwScopes] = useState<string[]>([]);
  const [isCheckingSw, setIsCheckingSw] = useState(false);

  const snapshot = getReleaseEnvironmentSnapshot();

  const inspectServiceWorker = useCallback(async () => {
    setIsCheckingSw(true);
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        setSwCount(regs.length);
        setSwScopes(regs.map((r) => r.scope));
      } else {
        setSwCount(null);
        setSwScopes([]);
      }
    } catch {
      setSwCount(null);
      setSwScopes([]);
    } finally {
      setIsCheckingSw(false);
    }
  }, []);

  useEffect(() => {
    inspectServiceWorker();
  }, [inspectServiceWorker]);

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={inspectServiceWorker}
      isRefreshing={isCheckingSw}
      governanceNote="Departamento mantido com status Planejado: operações de commit, push e deploy ocorrem exclusivamente fora do navegador."
    >
      <StateBanner
        variant="info"
        title="Status oficial: Planejado"
        message="Este departamento fornece leitura real do ambiente de execução e checklist verificável de governança de releases. Nenhum botão fictício de deploy ou rollback é exposto no cliente."
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Modo do bundle"
          value={snapshot.mode}
          detail={snapshot.isProductionBuild ? 'Build de produção' : 'Ambiente de desenvolvimento'}
          accent="gold"
        />
        <KpiCard
          label="Base URL"
          value={snapshot.baseUrl}
          detail="Rota configurada no Vite"
        />
        <KpiCard
          label="Display Mode"
          value={snapshot.displayMode}
          detail={snapshot.online === null ? 'Online: N/D' : snapshot.online ? 'Rede online' : 'Rede offline'}
        />
        <KpiCard
          label="Service Workers"
          value={swCount === null ? 'N/D' : swCount}
          detail={swScopes[0] ? `Escopo: ${swScopes[0]}` : 'Inspeção local do navegador'}
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#27272A] bg-[#121215] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#C5A059]" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Metadados verificáveis da execução atual
            </h2>
          </div>
          <div className="divide-y divide-[#27272A]">
            <div className="py-2 flex justify-between gap-4">
              <span className="text-zinc-400">Banco Firestore</span>
              <span className="font-mono text-zinc-200 truncate">{snapshot.firestoreDatabaseId}</span>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <span className="text-zinc-400">Instrumentos oficiais</span>
              <span className="font-mono text-zinc-200 tabular-nums">{snapshot.officialInstrumentsCount}</span>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <span className="text-zinc-400">Módulos / Aulas oficiais</span>
              <span className="font-mono text-zinc-200 tabular-nums">
                {snapshot.officialModulesCount} / {snapshot.officialLessonsCount}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <span className="text-zinc-400">Integridade curricular</span>
              <span className={snapshot.curriculumIntegrityValid ? 'text-emerald-400' : 'text-rose-400'}>
                {snapshot.curriculumIntegrityValid ? 'Válida' : 'Inconsistente'}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <span className="text-zinc-400">Estilos no Music Engine</span>
              <span className="font-mono text-zinc-200 tabular-nums">{snapshot.stylesCatalogCount}</span>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <span className="text-zinc-400">Professor IA</span>
              <span className={snapshot.professorIaEnabled ? 'text-rose-400' : 'text-emerald-400'}>
                {snapshot.professorIaEnabled ? 'Ativo' : 'Desativado (false)'}
              </span>
            </div>
          </div>
        </div>

        <div className="border border-[#27272A] bg-[#121215] p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-zinc-100">
            Checklist de governança de release
          </h2>
          <div className="divide-y divide-[#27272A]">
            {RELEASE_GATES.map((gate) => (
              <div key={gate.id} className="py-2.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#C5A059] mt-0.5 shrink-0" />
                <div>
                  <div className="text-zinc-100 font-medium">{gate.label}</div>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">{gate.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </DepartmentShell>
  );
};
