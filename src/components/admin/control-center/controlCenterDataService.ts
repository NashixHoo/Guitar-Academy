import type { AdminLogEntry } from '../../../services/adminLogsService';
import type { AdminDirectoryUser } from '../../../services/adminUsersService';
import type {
  ClassWaitlistEntry,
  CommerceGlobalConfig,
  CommercePhase3OverviewPayload,
} from '../../../types/commerce';
import {
  MUSICAL_STYLES_CATALOG,
} from '../../../academia/music-engine/styles/stylesCatalog';
import {
  getAllExpandedCurriculumModules,
  OFFICIAL_INSTRUMENTS,
  verifyCurriculumIntegrity,
} from '../../../academia/curriculo/mestreCurriculumRegistry';
import { PROFESSOR_IA_ENABLED } from '../../../services/professorService';
import { FIRESTORE_DATABASE_ID } from '../../../services/firebase';
import type { UserRole } from '../../../types';
import type { MusicInstrumentId } from '../../../academia/music-engine/types';

export interface ReportsSummary {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  enrolledStudents: number;
  nonEnrolledUsers: number;
  enrollmentRatePct: number;
  totalStudyMinutes: number;
  totalCompletedLessons: number;
  usersWithStudyActivity: number;
  averageStudyMinutesPerActiveLearner: number;
  byRole: Record<UserRole, number>;
  byProvider: Array<{ provider: string; count: number }>;
  byCourse: Array<{ courseId: string; count: number }>;
}

export function computeReportsSummary(users: AdminDirectoryUser[]): ReportsSummary {
  const byRole: Record<UserRole, number> = {
    admin: 0,
    teacher: 0,
    student: 0,
  };
  const providerCounts = new Map<string, number>();
  const courseCounts = new Map<string, number>();

  let activeUsers = 0;
  let suspendedUsers = 0;
  let enrolledStudents = 0;
  let totalStudyMinutes = 0;
  let totalCompletedLessons = 0;
  let usersWithStudyActivity = 0;

  for (const user of users) {
    if (user.accountStatus === 'suspended' || user.authDisabled) {
      suspendedUsers += 1;
    } else {
      activeUsers += 1;
    }

    if (user.isEnrolledStudent) {
      enrolledStudents += 1;
    }

    if (user.role === 'admin' || user.role === 'teacher' || user.role === 'student') {
      byRole[user.role] += 1;
    }

    const providerKey = (user.provider || 'desconhecido').trim() || 'desconhecido';
    providerCounts.set(providerKey, (providerCounts.get(providerKey) || 0) + 1);

    for (const courseId of user.enrolledCourses) {
      courseCounts.set(courseId, (courseCounts.get(courseId) || 0) + 1);
    }

    const mins = typeof user.totalStudyMinutes === 'number' && Number.isFinite(user.totalStudyMinutes)
      ? Math.max(0, user.totalStudyMinutes)
      : 0;
    const completed = typeof user.completedLessonsCount === 'number' && Number.isFinite(user.completedLessonsCount)
      ? Math.max(0, user.completedLessonsCount)
      : 0;

    totalStudyMinutes += mins;
    totalCompletedLessons += completed;
    if (mins > 0 || completed > 0) {
      usersWithStudyActivity += 1;
    }
  }

  const totalUsers = users.length;
  const nonEnrolledUsers = Math.max(0, totalUsers - enrolledStudents);
  const enrollmentRatePct = totalUsers > 0 ? Math.round((enrolledStudents / totalUsers) * 100) : 0;
  const averageStudyMinutesPerActiveLearner =
    usersWithStudyActivity > 0 ? Math.round(totalStudyMinutes / usersWithStudyActivity) : 0;

  return {
    totalUsers,
    activeUsers,
    suspendedUsers,
    enrolledStudents,
    nonEnrolledUsers,
    enrollmentRatePct,
    totalStudyMinutes,
    totalCompletedLessons,
    usersWithStudyActivity,
    averageStudyMinutesPerActiveLearner,
    byRole,
    byProvider: Array.from(providerCounts.entries())
      .map(([provider, count]) => ({ provider, count }))
      .sort((a, b) => b.count - a.count),
    byCourse: Array.from(courseCounts.entries())
      .map(([courseId, count]) => ({ courseId, count }))
      .sort((a, b) => b.count - a.count),
  };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${sanitized.replace(/"/g, '""')}"`;
}

export function buildUsersCsv(users: AdminDirectoryUser[]): string {
  const headers = [
    'UID',
    'Nome',
    'Email',
    'Papel',
    'Status',
    'Provedor',
    'Matriculado',
    'Cursos',
    'Turmas',
    'Aulas Concluidas',
    'Minutos Estudo',
    'Criado Em',
    'Ultimo Login',
  ];

  const rows = users.map((u) => [
    u.uid,
    u.displayName,
    u.email,
    u.role,
    u.accountStatus,
    u.provider,
    u.isEnrolledStudent ? 'sim' : 'nao',
    u.enrolledCourses.join(' | '),
    u.classNames.join(' | '),
    u.completedLessonsCount ?? '',
    u.totalStudyMinutes ?? '',
    u.createdAt ?? '',
    u.lastLoginAt ?? '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(';')).join('\r\n');
}

export interface FeatureFlagSummaryItem {
  key: keyof Pick<
    CommerceGlobalConfig,
    | 'commerceEnabled'
    | 'catalogVisible'
    | 'checkoutEnabled'
    | 'promotionsEnabled'
    | 'advertisementsEnabled'
    | 'paidClassesEnabled'
    | 'subscriptionsEnabled'
  >;
  label: string;
  description: string;
  enabled: boolean;
  failClosedDefault: false;
}

export function buildCommerceFeatureFlagsList(
  config: CommerceGlobalConfig
): FeatureFlagSummaryItem[] {
  return [
    {
      key: 'commerceEnabled',
      label: 'Comércio Global',
      description: 'Chave mestra que habilita ou bloqueia todas as operações comerciais.',
      enabled: Boolean(config.commerceEnabled),
      failClosedDefault: false,
    },
    {
      key: 'catalogVisible',
      label: 'Vitrine do Catálogo',
      description: 'Exibição pública do catálogo de produtos para alunos.',
      enabled: Boolean(config.catalogVisible),
      failClosedDefault: false,
    },
    {
      key: 'checkoutEnabled',
      label: 'Checkout / Pedidos',
      description: 'Autoriza criação de pedidos e fluxo de pagamento.',
      enabled: Boolean(config.checkoutEnabled),
      failClosedDefault: false,
    },
    {
      key: 'promotionsEnabled',
      label: 'Promoções & Cupons',
      description: 'Habilita aplicação de regras promocionais e códigos de cupom.',
      enabled: Boolean(config.promotionsEnabled),
      failClosedDefault: false,
    },
    {
      key: 'advertisementsEnabled',
      label: 'Publicidade & Campanhas',
      description: 'Permite veiculação de banners cadastrados nas posições permitidas.',
      enabled: Boolean(config.advertisementsEnabled),
      failClosedDefault: false,
    },
    {
      key: 'paidClassesEnabled',
      label: 'Turmas Pagas & Reservas',
      description: 'Ativa ofertas comerciais de turmas, reservas e lista de espera.',
      enabled: Boolean(config.paidClassesEnabled),
      failClosedDefault: false,
    },
    {
      key: 'subscriptionsEnabled',
      label: 'Assinaturas Recorrentes',
      description: 'Habilita planos e gestão de ciclo de vida de assinaturas.',
      enabled: Boolean(config.subscriptionsEnabled),
      failClosedDefault: false,
    },
  ];
}

export interface StylesCatalogAuditReport {
  totalStyles: number;
  uniqueIdsValid: boolean;
  categoriesCount: Record<string, number>;
  tonalitiesCount: Record<string, number>;
  instrumentsCoverage: Record<MusicInstrumentId, number>;
  stylesWithProgressions: number;
  stylesWithScales: number;
  invalidBpmStyles: string[];
  duplicateIds: string[];
  isHealthy: boolean;
}

const ENGINE_INSTRUMENTS: MusicInstrumentId[] = [
  'violao',
  'guitarra',
  'baixo',
  'teclado',
  'bateria',
];

export function auditMusicalStylesCatalog(
  styles = MUSICAL_STYLES_CATALOG
): StylesCatalogAuditReport {
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  const categoriesCount: Record<string, number> = {};
  const tonalitiesCount: Record<string, number> = {};
  const invalidBpmStyles: string[] = [];
  const instrumentsCoverage: Record<MusicInstrumentId, number> = {
    violao: 0,
    guitarra: 0,
    baixo: 0,
    teclado: 0,
    bateria: 0,
  };

  let stylesWithProgressions = 0;
  let stylesWithScales = 0;

  for (const style of styles) {
    if (seen.has(style.id)) {
      duplicateIds.push(style.id);
    }
    seen.add(style.id);

    categoriesCount[style.category] = (categoriesCount[style.category] || 0) + 1;
    tonalitiesCount[style.tonality] = (tonalitiesCount[style.tonality] || 0) + 1;

    const [minBpm, maxBpm] = style.typicalBpmRange;
    if (!Number.isFinite(minBpm) || !Number.isFinite(maxBpm) || minBpm <= 0 || maxBpm < minBpm) {
      invalidBpmStyles.push(style.id);
    }

    if (style.recommendedProgressions.length > 0) {
      stylesWithProgressions += 1;
    }
    if (style.recommendedScaleIds.length > 0) {
      stylesWithScales += 1;
    }

    for (const inst of ENGINE_INSTRUMENTS) {
      const app = style.instrumentApplications[inst];
      if (app && app.focus.trim().length > 0) {
        instrumentsCoverage[inst] += 1;
      }
    }
  }

  const allInstrumentsCovered = ENGINE_INSTRUMENTS.every(
    (inst) => instrumentsCoverage[inst] === styles.length
  );

  return {
    totalStyles: styles.length,
    uniqueIdsValid: duplicateIds.length === 0,
    categoriesCount,
    tonalitiesCount,
    instrumentsCoverage,
    stylesWithProgressions,
    stylesWithScales,
    invalidBpmStyles,
    duplicateIds,
    isHealthy:
      styles.length > 0 &&
      duplicateIds.length === 0 &&
      invalidBpmStyles.length === 0 &&
      allInstrumentsCovered,
  };
}

export function extractCriticalLogs(logs: AdminLogEntry[]): AdminLogEntry[] {
  return logs.filter(
    (entry) => entry.severity === 'critical' || entry.severity === 'warning'
  );
}

export interface CommunityMetrics {
  enrolledStudentsCount: number;
  activeClassesCount: number;
  totalClassesCount: number;
  totalSeatCapacity: number;
  waitlistTotal: number;
  waitlistWaiting: number;
  waitlistSummoned: number;
  waitlistConverted: number;
  waitlistExpiredOrCancelled: number;
}

export function computeCommunityMetrics(params: {
  users: AdminDirectoryUser[];
  classes: Array<{ id: string; active: boolean; maxStudents?: number }>;
  waitlist: ClassWaitlistEntry[];
}): CommunityMetrics {
  const enrolledStudentsCount = params.users.filter((u) => u.isEnrolledStudent).length;
  const activeClasses = params.classes.filter((c) => c.active);
  const totalSeatCapacity = activeClasses.reduce(
    (sum, c) => sum + (typeof c.maxStudents === 'number' && c.maxStudents > 0 ? c.maxStudents : 0),
    0
  );

  let waitlistWaiting = 0;
  let waitlistSummoned = 0;
  let waitlistConverted = 0;
  let waitlistExpiredOrCancelled = 0;

  for (const entry of params.waitlist) {
    if (entry.status === 'waiting') waitlistWaiting += 1;
    else if (entry.status === 'summoned') waitlistSummoned += 1;
    else if (entry.status === 'converted') waitlistConverted += 1;
    else waitlistExpiredOrCancelled += 1;
  }

  return {
    enrolledStudentsCount,
    activeClassesCount: activeClasses.length,
    totalClassesCount: params.classes.length,
    totalSeatCapacity,
    waitlistTotal: params.waitlist.length,
    waitlistWaiting,
    waitlistSummoned,
    waitlistConverted,
    waitlistExpiredOrCancelled,
  };
}

export interface CommunicationsAudienceSummary {
  totalAccounts: number;
  accountsWithEmail: number;
  byRoleWithEmail: Record<UserRole, number>;
  activeAdvertisements: number;
  draftAdvertisements: number;
  pausedAdvertisements: number;
  archivedAdvertisements: number;
  totalAdvertisements: number;
}

export function computeCommunicationsSummary(
  users: AdminDirectoryUser[],
  phase3: CommercePhase3OverviewPayload | null
): CommunicationsAudienceSummary {
  const byRoleWithEmail: Record<UserRole, number> = {
    admin: 0,
    teacher: 0,
    student: 0,
  };
  let accountsWithEmail = 0;

  for (const u of users) {
    if (u.email && u.email.includes('@')) {
      accountsWithEmail += 1;
      if (u.role === 'admin' || u.role === 'teacher' || u.role === 'student') {
        byRoleWithEmail[u.role] += 1;
      }
    }
  }

  const ads = phase3?.advertisements || [];
  let activeAdvertisements = 0;
  let draftAdvertisements = 0;
  let pausedAdvertisements = 0;
  let archivedAdvertisements = 0;

  for (const ad of ads) {
    if (ad.status === 'active') activeAdvertisements += 1;
    else if (ad.status === 'draft') draftAdvertisements += 1;
    else if (ad.status === 'paused') pausedAdvertisements += 1;
    else archivedAdvertisements += 1;
  }

  return {
    totalAccounts: users.length,
    accountsWithEmail,
    byRoleWithEmail,
    activeAdvertisements,
    draftAdvertisements,
    pausedAdvertisements,
    archivedAdvertisements,
    totalAdvertisements: ads.length,
  };
}

export interface ReleaseEnvironmentSnapshot {
  baseUrl: string;
  mode: string;
  isProductionBuild: boolean;
  firestoreDatabaseId: string;
  professorIaEnabled: boolean;
  online: boolean | null;
  displayMode: string;
  officialInstrumentsCount: number;
  officialModulesCount: number;
  officialLessonsCount: number;
  curriculumIntegrityValid: boolean;
  stylesCatalogCount: number;
}

export function getReleaseEnvironmentSnapshot(
  envOverride?: {
    baseUrl?: string;
    mode?: string;
    prod?: boolean;
    online?: boolean | null;
    displayMode?: string;
  }
): ReleaseEnvironmentSnapshot {
  const integrity = verifyCurriculumIntegrity();
  const modules = getAllExpandedCurriculumModules();
  const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> })?.env;

  const baseUrl =
    envOverride?.baseUrl ??
    (typeof metaEnv?.BASE_URL === 'string' ? metaEnv.BASE_URL : '/');
  const mode =
    envOverride?.mode ??
    (typeof metaEnv?.MODE === 'string' ? metaEnv.MODE : 'unknown');
  const isProductionBuild =
    envOverride?.prod ?? Boolean(metaEnv?.PROD);

  const online =
    envOverride?.online !== undefined
      ? envOverride.online
      : typeof navigator !== 'undefined'
        ? navigator.onLine
        : null;

  let displayMode = envOverride?.displayMode ?? 'browser';
  if (!envOverride?.displayMode && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      displayMode = 'standalone (PWA)';
    }
  }

  return {
    baseUrl,
    mode,
    isProductionBuild,
    firestoreDatabaseId: FIRESTORE_DATABASE_ID,
    professorIaEnabled: PROFESSOR_IA_ENABLED,
    online,
    displayMode,
    officialInstrumentsCount: OFFICIAL_INSTRUMENTS.length,
    officialModulesCount: modules.length,
    officialLessonsCount: integrity.totalLessons,
    curriculumIntegrityValid: integrity.isValid,
    stylesCatalogCount: MUSICAL_STYLES_CATALOG.length,
  };
}

export interface DiagnosticProbeResult {
  id: 'auth_session' | 'firestore_logs' | 'backend_api';
  label: string;
  status: 'ok' | 'warning' | 'error';
  latencyMs: number | null;
  detail: string;
}

export async function runBackendOverviewProbe(
  getIdToken: () => Promise<string>,
  apiBaseUrl: string
): Promise<DiagnosticProbeResult> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const token = await getIdToken();
    const response = await fetch(`${apiBaseUrl}/api/admin/overview`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(0, Math.round(end - start));
    const contentType = response.headers.get('content-type') || '';

    if (response.ok && contentType.includes('application/json')) {
      return {
        id: 'backend_api',
        label: 'API Administrativa Express',
        status: 'ok',
        latencyMs,
        detail: `HTTP ${response.status} — endpoint administrativo respondeu em JSON válido.`,
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        id: 'backend_api',
        label: 'API Administrativa Express',
        status: 'error',
        latencyMs,
        detail: `HTTP ${response.status} — acesso recusado pelo backend de autorização.`,
      };
    }

    if (response.status === 404 || !contentType.includes('application/json')) {
      return {
        id: 'backend_api',
        label: 'API Administrativa Express',
        status: 'warning',
        latencyMs,
        detail: 'Modo estático / serverless detectado (sem servidor Express respondendo JSON nesta origem).',
      };
    }

    return {
      id: 'backend_api',
      label: 'API Administrativa Express',
      status: 'warning',
      latencyMs,
      detail: `Resposta inesperada do endpoint (HTTP ${response.status}).`,
    };
  } catch (err) {
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(0, Math.round(end - start));
    return {
      id: 'backend_api',
      label: 'API Administrativa Express',
      status: 'warning',
      latencyMs,
      detail: `Endpoint indisponível nesta origem (${err instanceof Error ? err.message : 'erro de rede'}).`,
    };
  }
}

export function formatDateTimePtBr(isoValue?: string | null): string {
  if (!isoValue) return 'Não informado';
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return 'Não informado';
  return parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
