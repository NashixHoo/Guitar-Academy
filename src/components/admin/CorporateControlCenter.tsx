import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  FlaskConical,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Rocket,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { logAdminSecurityEvent } from '../../services/adminLogsService';
import { getAllExpandedCurriculumModules } from '../../academia/curriculo/mestreCurriculumRegistry';
import { AdminPortalView, type AdminTabKey } from './AdminPortalView';
import {
  CONTROL_DEPARTMENTS,
  CONTROL_PILLARS,
  getDepartmentById,
  getDepartmentsByPillar,
  getDepartmentStatusLabel,
  type DepartmentStatus,
} from './control-center/controlCenterRegistry';
import { getDepartmentViewComponent } from './control-center/departmentViews';
import { StateBanner } from './control-center/departmentShared';

const DEPARTMENT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  'users-access': Users,
  'security-audit': ShieldCheck,
  'business-intelligence': TrendingUp,
  'feature-management': Flag,
  'lab-experiments': FlaskConical,
  observability: Activity,
  'community-management': MessageSquare,
  communications: Megaphone,
  'academy-curriculum': BookOpen,
  'music-library': Library,
  'operations-releases': Rocket,
};

const STATUS_STYLE: Record<
  DepartmentStatus,
  {
    textClass: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  available: {
    textClass: 'text-emerald-400',
    shortLabel: 'Ativo',
    icon: CheckCircle2,
  },
  structuring: {
    textClass: 'text-[#C5A059]',
    shortLabel: 'Estrut.',
    icon: Clock,
  },
  planned: {
    textClass: 'text-zinc-400',
    shortLabel: 'Plano',
    icon: CalendarClock,
  },
};

type ActiveView =
  | { kind: 'home' }
  | { kind: 'department'; departmentId: string }
  | {
      kind: 'legacy-admin';
      tab: AdminTabKey;
      returnTo: { kind: 'home' } | { kind: 'department'; departmentId: string };
    };

export const CorporateControlCenter: React.FC = () => {
  const { user, isAdmin, logOut, setAdminPreviewMode } = useAuth();
  const [activeView, setActiveView] = useState<ActiveView>({ kind: 'home' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleNotify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const officialCurriculumStats = useMemo(() => {
    const modules = getAllExpandedCurriculumModules();
    const instruments = new Set<string>();
    let totalLessons = 0;
    for (const mod of modules) {
      instruments.add(mod.instrumentId);
      totalLessons += mod.aulas.length;
    }
    return {
      totalModules: modules.length,
      totalLessons,
      totalInstruments: instruments.size,
    };
  }, []);

  const departmentCounts = useMemo(() => {
    let available = 0;
    let structuring = 0;
    let planned = 0;
    for (const dept of CONTROL_DEPARTMENTS) {
      if (dept.status === 'available') available += 1;
      else if (dept.status === 'structuring') structuring += 1;
      else planned += 1;
    }
    return {
      total: CONTROL_DEPARTMENTS.length,
      available,
      structuring,
      planned,
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Proteção adicional de defesa em profundidade (a barreira principal permanece em App.tsx + AuthContext + firestore.rules)
  if (!isAdmin) {
    return null;
  }

  const handleEnterStudentPreview = () => {
    if (user) {
      void logAdminSecurityEvent({
        eventType: 'admin_preview_toggled',
        severity: 'info',
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: 'admin',
        action: 'Administrador alternou para visualização como aluno',
        details: 'Modo preview acadêmico ativado pelo Academy Control Center',
        source: 'admin_portal',
      });
    }
    setAdminPreviewMode(true);
  };

  const openLegacyAdmin = (
    tab: AdminTabKey = 'overview',
    returnTo: { kind: 'home' } | { kind: 'department'; departmentId: string } = { kind: 'home' }
  ) => {
    setMobileMenuOpen(false);
    setActiveView({ kind: 'legacy-admin', tab, returnTo });
  };

  const openDepartment = (departmentId: string) => {
    if (!getDepartmentById(departmentId)) return;
    setMobileMenuOpen(false);
    setActiveView({ kind: 'department', departmentId });
  };

  const openHome = () => {
    setMobileMenuOpen(false);
    setActiveView({ kind: 'home' });
  };

  if (activeView.kind === 'legacy-admin') {
    const backTarget = activeView.returnTo;
    const returnDepartment =
      backTarget.kind === 'department' ? getDepartmentById(backTarget.departmentId) : undefined;
    const backLabel = returnDepartment
      ? `Voltar para ${returnDepartment.name}`
      : 'Voltar ao Academy Control Center';

    return (
      <AdminPortalView
        initialTab={activeView.tab}
        backLabel={backLabel}
        onBack={() => {
          if (backTarget.kind === 'department' && returnDepartment) {
            setActiveView({ kind: 'department', departmentId: returnDepartment.id });
          } else {
            setActiveView({ kind: 'home' });
          }
        }}
      />
    );
  }

  const selectedDepartment =
    activeView.kind === 'department' ? getDepartmentById(activeView.departmentId) ?? null : null;

  const selectedPillar = selectedDepartment
    ? CONTROL_PILLARS.find((pillar) => pillar.id === selectedDepartment.pillarId) ?? null
    : null;

  const SelectedDepartmentView = selectedDepartment
    ? getDepartmentViewComponent(selectedDepartment.id) ?? null
    : null;

  const renderSidebarContent = () => (
    <nav aria-label="Navegação do Academy Control Center" className="flex flex-col gap-5">
      <div className="space-y-1">
        <button
          type="button"
          onClick={openHome}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeView.kind === 'home'
              ? 'bg-[#7B1E2B] text-white'
              : 'text-[#D4D4D8] hover:bg-[#1C1C21] hover:text-white'
          }`}
        >
          <Building2 className="w-4 h-4 shrink-0" />
          <span className="truncate">Painel Inicial</span>
        </button>

        <button
          type="button"
          onClick={() =>
            openLegacyAdmin(
              'overview',
              activeView.kind === 'department'
                ? { kind: 'department', departmentId: activeView.departmentId }
                : { kind: 'home' }
            )
          }
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#F4F4F5] bg-[#1C1C21] border border-[#C5A059]/35 hover:border-[#C5A059]/70 transition cursor-pointer"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#C5A059] shrink-0" />
            <span className="truncate">Administração Existente</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
        </button>
      </div>

      {CONTROL_PILLARS.map((pillar) => {
        const pillarDepartments = getDepartmentsByPillar(pillar.id);
        return (
          <div key={pillar.id} className="space-y-1">
            <div className="px-3 text-[11px] font-semibold text-[#A1A1AA] tracking-wide">
              <span className="font-mono-code tabular-nums text-[#C5A059] mr-1.5">
                {pillar.number}.
              </span>
              {pillar.name}
            </div>
            <div className="space-y-0.5">
              {pillarDepartments.map((dept) => {
                const Icon = DEPARTMENT_ICONS[dept.id] ?? Building2;
                const statusStyle = STATUS_STYLE[dept.status];
                const isActive =
                  activeView.kind === 'department' && activeView.departmentId === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => openDepartment(dept.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#7B1E2B] text-white font-semibold'
                        : 'text-[#A1A1AA] hover:bg-[#1C1C21] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-[#A1A1AA]'}`}
                      />
                      <span className="truncate">{dept.name}</span>
                    </span>
                    <span
                      className={`text-[10px] shrink-0 whitespace-nowrap ${
                        isActive ? 'text-white/85' : statusStyle.textClass
                      }`}
                    >
                      {statusStyle.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen min-h-[100dvh] w-full bg-[#121215] text-[#F4F4F5] font-sans flex flex-col antialiased selection:bg-[#7B1E2B] selection:text-white">
      {/* Cabeçalho Corporativo */}
      <header className="h-16 px-4 sm:px-6 border-b border-[#27272A] bg-[#09090B] flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg text-[#D4D4D8] hover:bg-[#1C1C21] hover:text-white transition cursor-pointer shrink-0"
            aria-label={mobileMenuOpen ? 'Fechar menu lateral' : 'Abrir menu lateral'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={openHome}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#7B1E2B] p-1.5 flex items-center justify-center border border-[#C5A059]/40 shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}icon.svg`}
                alt="Guitar Academy"
                className="w-full h-full object-contain filter brightness-200 invert"
              />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base text-white whitespace-nowrap truncate">
                Academy Control Center
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#A1A1AA] whitespace-nowrap">
                <span>Guitar Academy</span>
                <span aria-hidden="true">·</span>
                <span>Ambiente Administrativo</span>
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openLegacyAdmin('overview', { kind: 'home' })}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C1C21] hover:bg-[#27272A] text-[#F4F4F5] text-xs font-medium border border-[#3F3F46] transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Administração Existente</span>
          </button>

          <button
            type="button"
            onClick={handleEnterStudentPreview}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C1C21] hover:bg-[#27272A] text-[#E4E4E7] text-xs font-medium border border-[#3F3F46] transition cursor-pointer whitespace-nowrap shrink-0"
            title="Alternar para visualização como aluno"
          >
            <Eye className="w-3.5 h-3.5 text-[#C5A059]" />
            <span className="hidden md:inline">Ver como Aluno</span>
          </button>

          <button
            type="button"
            onClick={logOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C1C21] hover:bg-[#7B1E2B] text-[#D4D4D8] hover:text-white text-xs font-medium border border-[#3F3F46] hover:border-[#7B1E2B] transition cursor-pointer whitespace-nowrap shrink-0"
            title="Encerrar sessão administrativa"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Estrutura Principal: Sidebar + Área de Conteúdo */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Sidebar Desktop */}
        <aside className="hidden lg:block w-72 border-r border-[#27272A] bg-[#0F0F12] p-4 overflow-y-auto shrink-0">
          {renderSidebarContent()}
        </aside>

        {/* Drawer Mobile */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/70"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-[#0F0F12] border-r border-[#27272A] p-4 overflow-y-auto">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#27272A]">
                <span className="text-sm font-display font-bold text-white">Departamentos</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#1C1C21] transition cursor-pointer"
                  aria-label="Fechar navegação"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Área de Conteúdo */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {activeView.kind === 'home' && (
            <div className="max-w-6xl space-y-8">
              {/* Cabeçalho do Painel Inicial */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#27272A]">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                    <span>Guitar Academy</span>
                    <span aria-hidden="true">·</span>
                    <span>Fundação Administrativa</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C5A059]">{user?.email || 'Administrador autenticado'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                    Academy Control Center
                  </h1>
                  <p className="text-sm text-[#A1A1AA] leading-relaxed">
                    Estrutura corporativa centralizada em registro tipado único com cinco pilares e doze departamentos. Os módulos existentes seguem integralmente disponíveis sob o controle Zero-Trust atual.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openLegacyAdmin('overview', { kind: 'home' })}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#7B1E2B] hover:bg-[#992434] text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
                >
                  <span>Acessar Administração Existente</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Resumo Estrutural (apenas contagens reais do registro e do currículo) */}
              <section
                aria-label="Resumo estrutural da plataforma"
                className="grid grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <div className="p-4 rounded-xl bg-[#18181B] border border-[#27272A]">
                  <div className="text-xs text-[#A1A1AA]">Pilares corporativos</div>
                  <div className="mt-1.5 text-2xl font-display font-bold text-white tabular-nums">
                    {CONTROL_PILLARS.length}
                  </div>
                  <div className="mt-1 text-xs text-[#71717A]">Registro tipado central</div>
                </div>

                <div className="p-4 rounded-xl bg-[#18181B] border border-[#27272A]">
                  <div className="text-xs text-[#A1A1AA]">Departamentos</div>
                  <div className="mt-1.5 text-2xl font-display font-bold text-white tabular-nums">
                    {departmentCounts.total}
                  </div>
                  <div className="mt-1 text-xs text-[#71717A] tabular-nums">
                    {departmentCounts.available} ativos · {departmentCounts.structuring} em estruturação ·{' '}
                    {departmentCounts.planned} planejado
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#18181B] border border-[#27272A]">
                  <div className="text-xs text-[#A1A1AA]">Aulas oficiais</div>
                  <div className="mt-1.5 text-2xl font-display font-bold text-white tabular-nums">
                    {officialCurriculumStats.totalLessons}
                  </div>
                  <div className="mt-1 text-xs text-[#71717A] tabular-nums">
                    {officialCurriculumStats.totalModules} módulos preservados
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#18181B] border border-[#27272A]">
                  <div className="text-xs text-[#A1A1AA]">Instrumentos ativos</div>
                  <div className="mt-1.5 text-2xl font-display font-bold text-white tabular-nums">
                    {officialCurriculumStats.totalInstruments}
                  </div>
                  <div className="mt-1 text-xs text-[#71717A]">
                    Violão, Guitarra, Baixo, Teclado e Bateria
                  </div>
                </div>
              </section>

              {/* Navegação pelos Cinco Pilares e Doze Departamentos */}
              <section aria-label="Pilares e departamentos" className="space-y-6">
                {CONTROL_PILLARS.map((pillar) => {
                  const pillarDepartments = getDepartmentsByPillar(pillar.id);
                  return (
                    <div key={pillar.id} className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-2 border-b border-[#27272A]">
                        <h2 className="text-base font-display font-semibold text-white">
                          <span className="font-mono-code tabular-nums text-[#C5A059] mr-2">
                            {pillar.number}.
                          </span>
                          {pillar.name}
                        </h2>
                        <p className="text-xs text-[#A1A1AA]">{pillar.description}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {pillarDepartments.map((dept) => {
                          const Icon = DEPARTMENT_ICONS[dept.id] ?? Building2;
                          const statusStyle = STATUS_STYLE[dept.status];
                          const StatusIcon = statusStyle.icon;
                          return (
                            <button
                              key={dept.id}
                              type="button"
                              onClick={() => openDepartment(dept.id)}
                              className="group p-4 rounded-xl bg-[#18181B] hover:bg-[#1C1C21] border border-[#27272A] hover:border-[#C5A059]/45 transition text-left flex flex-col gap-3 cursor-pointer"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Icon className="w-4 h-4 text-[#C5A059] shrink-0" />
                                  <h3 className="text-sm font-semibold text-white truncate">
                                    <span className="font-mono-code tabular-nums text-[#71717A] mr-1.5">
                                      {dept.number}
                                    </span>
                                    {dept.name}
                                  </h3>
                                </div>
                                <ChevronRight className="w-4 h-4 text-[#71717A] group-hover:text-[#C5A059] transition shrink-0" />
                              </div>

                              <p className="text-xs text-[#A1A1AA] leading-relaxed flex-1">
                                {dept.description}
                              </p>

                              <div className="flex items-center justify-between pt-2 border-t border-[#27272A] text-xs">
                                <span
                                  className={`inline-flex items-center gap-1.5 font-medium ${statusStyle.textClass}`}
                                >
                                  <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                                  <span>{getDepartmentStatusLabel(dept.status)}</span>
                                </span>
                                <span className="text-[#71717A] group-hover:text-[#E4E4E7] transition">
                                  Abrir departamento
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {selectedDepartment && selectedPillar && SelectedDepartmentView && (
            <div className="max-w-6xl">
              <Suspense
                fallback={
                  <StateBanner
                    variant="loading"
                    message={`Carregando módulo ${selectedDepartment.name}...`}
                  />
                }
              >
                <SelectedDepartmentView
                  department={selectedDepartment}
                  pillar={selectedPillar}
                  onBackHome={openHome}
                  onOpenDepartment={openDepartment}
                  onOpenLegacyAdmin={(tab) =>
                    openLegacyAdmin(tab, {
                      kind: 'department',
                      departmentId: selectedDepartment.id,
                    })
                  }
                  onNotify={handleNotify}
                />
              </Suspense>
            </div>
          )}
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm border border-[#C5A059]/50 bg-[#09090B] px-4 py-3 text-xs text-zinc-100 shadow-lg flex items-center justify-between gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-zinc-400 hover:text-white shrink-0"
            aria-label="Fechar notificação"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
