import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { AdminTabKey } from '../AdminPortalView';
import {
  getDepartmentStatusLabel,
  type DepartmentDefinition,
  type DepartmentStatus,
  type PillarDefinition,
} from './controlCenterRegistry';

export function getStatusTextClass(status: DepartmentStatus): string {
  switch (status) {
    case 'available':
      return 'text-[#C5A059]';
    case 'structuring':
      return 'text-zinc-300';
    case 'planned':
      return 'text-zinc-500';
  }
}

export interface DepartmentShellProps {
  department: DepartmentDefinition;
  pillar: PillarDefinition;
  onBackHome: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  legacyAction?: {
    label: string;
    tab: AdminTabKey;
    onOpen: (tab: AdminTabKey) => void;
  };
  governanceNote?: string;
  children: React.ReactNode;
}

export const DepartmentShell: React.FC<DepartmentShellProps> = ({
  department,
  pillar,
  onBackHome,
  onRefresh,
  isRefreshing = false,
  legacyAction,
  governanceNote,
  children,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Control Center
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#27272A] bg-[#121215] text-xs font-medium text-zinc-200 hover:border-[#C5A059]/60 hover:text-white disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Atualizar dados
            </button>
          )}

          {legacyAction && (
            <button
              type="button"
              onClick={() => legacyAction.onOpen(legacyAction.tab)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#7B1E2B]/60 bg-[#7B1E2B]/20 text-xs font-medium text-zinc-100 hover:bg-[#7B1E2B]/35 transition-colors"
            >
              {legacyAction.label}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <header className="border-b border-[#27272A] pb-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 mb-2">
          <span className="font-mono text-[#C5A059]">
            Pilar {pillar.number}
          </span>
          <span aria-hidden="true" className="text-zinc-600">/</span>
          <span>{pillar.name}</span>
          <span aria-hidden="true" className="text-zinc-600">/</span>
          <span className="font-mono text-zinc-300">Depto {department.number}</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span className={`font-medium ${getStatusTextClass(department.status)}`}>
            {getDepartmentStatusLabel(department.status)}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100">
          {department.name}
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-zinc-400 leading-relaxed">
          {department.description}
        </p>
      </header>

      <div className="space-y-6">{children}</div>

      <footer className="border-t border-[#27272A] pt-4 text-xs text-zinc-500 flex flex-wrap items-center justify-between gap-2">
        <span>
          Identificador oficial: <span className="font-mono text-zinc-400">{department.id}</span>
        </span>
        <span>
          {governanceNote ||
            'Acesso restrito a administradores autenticados via system_roles/{uid}.'}
        </span>
      </footer>
    </div>
  );
};

export interface KpiCardProps {
  label: string;
  value: string | number;
  detail?: string;
  accent?: 'default' | 'gold' | 'scarlet' | 'emerald';
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  detail,
  accent = 'default',
}) => {
  const valueClass =
    accent === 'gold'
      ? 'text-[#C5A059]'
      : accent === 'scarlet'
        ? 'text-rose-400'
        : accent === 'emerald'
          ? 'text-emerald-400'
          : 'text-zinc-100';

  return (
    <div className="border border-[#27272A] bg-[#121215] p-4">
      <div className="text-xs font-medium text-zinc-400">{label}</div>
      <div className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight ${valueClass}`}>
        {value}
      </div>
      {detail && <div className="mt-1 text-xs text-zinc-500">{detail}</div>}
    </div>
  );
};

export interface StateBannerProps {
  variant: 'loading' | 'error' | 'success' | 'warning' | 'info';
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const StateBanner: React.FC<StateBannerProps> = ({
  variant,
  title,
  message,
  onRetry,
}) => {
  const styles: Record<StateBannerProps['variant'], string> = {
    loading: 'border-[#27272A] bg-[#121215] text-zinc-300',
    error: 'border-rose-500/40 bg-rose-950/25 text-rose-200',
    success: 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200',
    warning: 'border-[#C5A059]/40 bg-[#C5A059]/10 text-amber-100',
    info: 'border-[#27272A] bg-[#121215] text-zinc-300',
  };

  const Icon =
    variant === 'loading'
      ? Loader2
      : variant === 'error'
        ? AlertCircle
        : variant === 'success'
          ? CheckCircle2
          : variant === 'warning'
            ? AlertTriangle
            : Info;

  return (
    <div
      className={`border p-4 flex flex-wrap items-start justify-between gap-3 ${styles[variant]}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${variant === 'loading' ? 'animate-spin' : ''}`} />
        <div className="min-w-0">
          {title && <div className="text-sm font-medium">{title}</div>}
          <div className={`text-xs leading-relaxed ${title ? 'mt-0.5 opacity-90' : 'text-sm'}`}>
            {message}
          </div>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1 border border-current/40 text-xs font-medium hover:bg-white/5 transition-colors shrink-0"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
};

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <div className="border border-dashed border-[#27272A] bg-[#121215]/70 px-6 py-10 text-center">
    <h3 className="text-sm font-medium text-zinc-200">{title}</h3>
    <p className="mt-1 max-w-md mx-auto text-xs text-zinc-400 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export interface SubTabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function SubTabBar<T extends string>({
  options,
  activeId,
  onChange,
  ariaLabel,
}: {
  options: SubTabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      className="flex flex-wrap gap-1 border-b border-[#27272A]"
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = opt.id === activeId;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              active
                ? 'border-[#C5A059] text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {opt.label}
            {typeof opt.count === 'number' && (
              <span className="ml-2 font-mono text-xs text-zinc-500 tabular-nums">
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
