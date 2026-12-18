import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  CONTROL_DEPARTMENTS,
  CONTROL_PILLARS,
  getDepartmentById,
  getDepartmentsByPillar,
  getDepartmentStatusLabel,
} from '../components/admin/control-center/controlCenterRegistry';
import {
  auditMusicalStylesCatalog,
  buildCommerceFeatureFlagsList,
  buildUsersCsv,
  computeCommunicationsSummary,
  computeCommunityMetrics,
  computeReportsSummary,
  extractCriticalLogs,
  getReleaseEnvironmentSnapshot,
} from '../components/admin/control-center/controlCenterDataService';
import {
  filterMusicalStylesCatalog,
  MUSICAL_STYLES_CATALOG,
} from '../academia/music-engine/styles/stylesCatalog';
import {
  getAllExpandedCurriculumModules,
  OFFICIAL_INSTRUMENTS,
  verifyCurriculumIntegrity,
} from '../academia/curriculo/mestreCurriculumRegistry';
import { PROFESSOR_IA_ENABLED } from '../services/professorService';
import type { AdminDirectoryUser } from '../services/adminUsersService';
import type { AdminLogEntry } from '../services/adminLogsService';
import type { CommerceGlobalConfig, CommercePhase3OverviewPayload } from '../types/commerce';

const EXPECTED_PILLAR_IDS = [
  'corporate',
  'business',
  'technology',
  'experience',
  'operations',
];

const EXPECTED_DEPARTMENT_IDS = [
  'overview',
  'users-access',
  'security-audit',
  'business-intelligence',
  'feature-management',
  'lab-experiments',
  'observability',
  'community-management',
  'communications',
  'academy-curriculum',
  'music-library',
  'operations-releases',
];

const SAMPLE_USERS: AdminDirectoryUser[] = [
  {
    uid: 'admin-1',
    displayName: 'Admin Oficial',
    email: 'admin@example.com',
    photoURL: null,
    provider: 'google.com',
    role: 'admin',
    accountStatus: 'active',
    createdAt: '2026-01-01T10:00:00.000Z',
    lastLoginAt: '2026-12-01T10:00:00.000Z',
    lastSeenAt: '2026-12-01T10:05:00.000Z',
    enrolledCourses: [],
    classNames: [],
    enrolledClassIds: [],
    activeEnrollmentsCount: 0,
    isEnrolledStudent: false,
    hasAuthAccount: true,
    authDisabled: false,
    primaryStudyCourse: null,
    completedLessonsCount: 0,
    totalStudyMinutes: 0,
    hasUserProfileDoc: true,
    sources: ['firebase_auth', 'system_roles'],
  },
  {
    uid: 'teacher-1',
    displayName: 'Prof. Silva',
    email: 'teacher@example.com',
    photoURL: null,
    provider: 'password',
    role: 'teacher',
    accountStatus: 'active',
    createdAt: '2026-01-10T10:00:00.000Z',
    lastLoginAt: '2026-12-02T10:00:00.000Z',
    lastSeenAt: '2026-12-02T10:30:00.000Z',
    enrolledCourses: [],
    classNames: ['Turma Guitarra A'],
    enrolledClassIds: [],
    activeEnrollmentsCount: 0,
    isEnrolledStudent: false,
    hasAuthAccount: true,
    authDisabled: false,
    primaryStudyCourse: null,
    completedLessonsCount: 0,
    totalStudyMinutes: 0,
    hasUserProfileDoc: true,
    sources: ['firebase_auth', 'system_roles'],
  },
  {
    uid: 'student-1',
    displayName: 'Aluna =Maria',
    email: 'maria@example.com',
    photoURL: null,
    provider: 'google.com',
    role: 'student',
    accountStatus: 'active',
    createdAt: '2026-02-01T10:00:00.000Z',
    lastLoginAt: '2026-12-03T12:00:00.000Z',
    lastSeenAt: '2026-12-03T12:30:00.000Z',
    enrolledCourses: ['guitarra'],
    classNames: ['Turma Guitarra A'],
    enrolledClassIds: ['class-1'],
    activeEnrollmentsCount: 1,
    isEnrolledStudent: true,
    hasAuthAccount: true,
    authDisabled: false,
    primaryStudyCourse: 'guitarra',
    completedLessonsCount: 12,
    totalStudyMinutes: 180,
    hasUserProfileDoc: true,
    sources: ['firebase_auth', 'users', 'enrollments'],
  },
  {
    uid: 'student-2',
    displayName: 'Aluno João',
    email: 'joao@example.com',
    photoURL: null,
    provider: 'password',
    role: 'student',
    accountStatus: 'suspended',
    createdAt: '2026-03-01T10:00:00.000Z',
    lastLoginAt: null,
    lastSeenAt: null,
    enrolledCourses: [],
    classNames: [],
    enrolledClassIds: [],
    activeEnrollmentsCount: 0,
    isEnrolledStudent: false,
    hasAuthAccount: true,
    authDisabled: true,
    primaryStudyCourse: 'violao',
    completedLessonsCount: 2,
    totalStudyMinutes: 40,
    hasUserProfileDoc: true,
    sources: ['firebase_auth', 'users'],
  },
];

const DEFAULT_CONFIG: CommerceGlobalConfig = {
  configId: 'commerce',
  commerceEnabled: false,
  catalogVisible: false,
  checkoutEnabled: false,
  promotionsEnabled: false,
  advertisementsEnabled: false,
  paidClassesEnabled: false,
  subscriptionsEnabled: false,
  defaultCurrency: 'BRL',
  updatedAt: null,
  updatedBy: null,
  updatedByEmail: null,
  lastActivationReason: null,
  failClosedVerified: true,
};

test('01. Invariantes do registro central: 5 pilares e 12 departamentos oficiais sem duplicatas', () => {
  assert.equal(CONTROL_PILLARS.length, 5);
  assert.deepEqual(
    CONTROL_PILLARS.map((p) => p.id),
    EXPECTED_PILLAR_IDS
  );

  assert.equal(CONTROL_DEPARTMENTS.length, 12);
  assert.deepEqual(
    CONTROL_DEPARTMENTS.map((d) => d.id),
    EXPECTED_DEPARTMENT_IDS
  );

  const uniqueIds = new Set(CONTROL_DEPARTMENTS.map((d) => d.id));
  assert.equal(uniqueIds.size, 12);

  for (const dept of CONTROL_DEPARTMENTS) {
    assert.ok(EXPECTED_PILLAR_IDS.includes(dept.pillarId));
    assert.ok(getDepartmentById(dept.id));
    assert.ok(getDepartmentStatusLabel(dept.status).length > 0);
  }

  for (const pillar of CONTROL_PILLARS) {
    assert.ok(getDepartmentsByPillar(pillar.id).length > 0);
  }
});

test('02. Mapeamento completo de departmentViews.tsx para todos os 12 IDs oficiais', () => {
  const viewsFile = fs.readFileSync(
    path.resolve('src/components/admin/control-center/departmentViews.tsx'),
    'utf8'
  );
  for (const id of EXPECTED_DEPARTMENT_IDS) {
    assert.ok(
      viewsFile.includes(`'${id}'`) || viewsFile.includes(`${id}:`),
      `Departamento '${id}' deve estar registrado em departmentViews.tsx`
    );
  }
});

test('03. Overview & Business Intelligence: consolidação real e CSV seguro contra formula injection', () => {
  const summary = computeReportsSummary(SAMPLE_USERS);
  assert.equal(summary.totalUsers, 4);
  assert.equal(summary.activeUsers, 3);
  assert.equal(summary.suspendedUsers, 1);
  assert.equal(summary.enrolledStudents, 1);
  assert.equal(summary.nonEnrolledUsers, 3);
  assert.equal(summary.enrollmentRatePct, 25);
  assert.equal(summary.totalStudyMinutes, 220);
  assert.equal(summary.totalCompletedLessons, 14);
  assert.equal(summary.usersWithStudyActivity, 2);
  assert.equal(summary.averageStudyMinutesPerActiveLearner, 110);
  assert.deepEqual(summary.byRole, { admin: 1, teacher: 1, student: 2 });

  const csv = buildUsersCsv(SAMPLE_USERS);
  assert.ok(csv.includes('UID'));
  assert.ok(csv.includes(`"'=Maria"` ) === false);
  assert.ok(csv.includes(`"Aluna =Maria"`));

  const formulaUsers: AdminDirectoryUser[] = [
    { ...SAMPLE_USERS[2], displayName: '=CMD|calc' },
  ];
  const formulaCsv = buildUsersCsv(formulaUsers);
  assert.ok(formulaCsv.includes(`"'=CMD|calc"`));
});

test('04. Feature Management: todas as 7 chaves fail-closed e Professor IA desabilitado', () => {
  const flags = buildCommerceFeatureFlagsList(DEFAULT_CONFIG);
  assert.equal(flags.length, 7);
  assert.ok(flags.every((f) => f.enabled === false && f.failClosedDefault === false));

  const withOneEnabled = buildCommerceFeatureFlagsList({
    ...DEFAULT_CONFIG,
    advertisementsEnabled: true,
  });
  assert.equal(withOneEnabled.filter((f) => f.enabled).length, 1);
  assert.equal(PROFESSOR_IA_ENABLED, false);
});

test('05. Observability & Security: filtragem correta de logs warning/critical', () => {
  const logs: AdminLogEntry[] = [
    {
      id: '1',
      eventType: 'auth_login_success',
      severity: 'info',
      actorUid: 'u1',
      actorRole: 'admin',
      action: 'Login ok',
      source: 'client',
      timestamp: '2026-12-01T00:00:00.000Z',
    },
    {
      id: '2',
      eventType: 'role_access_denied',
      severity: 'warning',
      actorUid: 'u2',
      actorRole: 'student',
      action: 'Acesso negado',
      source: 'backend',
      timestamp: '2026-12-02T00:00:00.000Z',
    },
    {
      id: '3',
      eventType: 'role_escalation_blocked',
      severity: 'critical',
      actorUid: 'u3',
      actorRole: 'student',
      action: 'Escalonamento bloqueado',
      source: 'backend',
      timestamp: '2026-12-03T00:00:00.000Z',
    },
  ];
  const alerts = extractCriticalLogs(logs);
  assert.equal(alerts.length, 2);
  assert.deepEqual(
    alerts.map((a) => a.id),
    ['2', '3']
  );
});

test('06. Community Management: métricas reais de turmas e lista de espera', () => {
  const metrics = computeCommunityMetrics({
    users: SAMPLE_USERS,
    classes: [
      { id: 'c1', active: true, maxStudents: 20 },
      { id: 'c2', active: false, maxStudents: 15 },
    ],
    waitlist: [
      {
        waitlistId: 'w1',
        offerId: 'o1',
        classId: 'c1',
        studentUid: 's1',
        joinedAt: '2026-12-01T00:00:00.000Z',
        joinedAtMs: Date.parse('2026-12-01T00:00:00.000Z'),
        priorityOrder: 1,
        status: 'waiting',
        history: [],
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        waitlistId: 'w2',
        offerId: 'o1',
        classId: 'c1',
        studentUid: 's2',
        joinedAt: '2026-12-02T00:00:00.000Z',
        joinedAtMs: Date.parse('2026-12-02T00:00:00.000Z'),
        priorityOrder: 2,
        status: 'summoned',
        history: [],
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
      {
        waitlistId: 'w3',
        offerId: 'o1',
        classId: 'c1',
        studentUid: 's3',
        joinedAt: '2026-12-03T00:00:00.000Z',
        joinedAtMs: Date.parse('2026-12-03T00:00:00.000Z'),
        priorityOrder: 3,
        status: 'converted',
        history: [],
        createdAt: '2026-12-03T00:00:00.000Z',
        updatedAt: '2026-12-03T00:00:00.000Z',
      },
    ],
  });

  assert.equal(metrics.enrolledStudentsCount, 1);
  assert.equal(metrics.activeClassesCount, 1);
  assert.equal(metrics.totalClassesCount, 2);
  assert.equal(metrics.totalSeatCapacity, 20);
  assert.equal(metrics.waitlistTotal, 3);
  assert.equal(metrics.waitlistWaiting, 1);
  assert.equal(metrics.waitlistSummoned, 1);
  assert.equal(metrics.waitlistConverted, 1);
  assert.equal(metrics.waitlistExpiredOrCancelled, 0);
});

test('07. Communications: resumo real de audiência por papel e status de campanhas', () => {
  const phase3Mock: CommercePhase3OverviewPayload = {
    advertisements: [
      {
        advertisementId: 'ad1',
        title: 'Aviso Oficial',
        description: 'Desc',
        ctaText: 'Ver',
        ctaDestination: '/cursos',
        targetAudience: 'all',
        eligibleStudentUids: [],
        position: 'home',
        imageVersion: 1,
        previousStoragePaths: [],
        status: 'active',
        createdBy: 'admin-1',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        advertisementId: 'ad2',
        title: 'Rascunho',
        description: 'Desc',
        ctaText: 'Ver',
        ctaDestination: '/cursos',
        targetAudience: 'all',
        eligibleStudentUids: [],
        position: 'courses',
        imageVersion: 1,
        previousStoragePaths: [],
        status: 'draft',
        createdBy: 'admin-1',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    classOffers: [],
    reservations: [],
    waitlist: [],
    orders: [],
    payments: [],
    paymentEvents: [],
    subscriptions: [],
    entitlements: [],
    adjustments: [],
    availableClasses: [],
    mode: 'firestore_serverless',
  };

  const summary = computeCommunicationsSummary(SAMPLE_USERS, phase3Mock);
  assert.equal(summary.totalAccounts, 4);
  assert.equal(summary.accountsWithEmail, 4);
  assert.deepEqual(summary.byRoleWithEmail, { admin: 1, teacher: 1, student: 2 });
  assert.equal(summary.totalAdvertisements, 2);
  assert.equal(summary.activeAdvertisements, 1);
  assert.equal(summary.draftAdvertisements, 1);
});

test('08. Academy & Curriculum + Operations & Releases: 300 aulas, 50 módulos e 5 instrumentos preservados', () => {
  const integrity = verifyCurriculumIntegrity();
  const modules = getAllExpandedCurriculumModules();
  assert.equal(integrity.isValid, true);
  assert.equal(integrity.totalLessons, 300);
  assert.equal(OFFICIAL_INSTRUMENTS.length, 5);
  assert.equal(modules.length, 50);

  const snapshot = getReleaseEnvironmentSnapshot({
    baseUrl: '/Guitar-Academy/',
    mode: 'production',
    prod: true,
    online: true,
    displayMode: 'browser',
  });
  assert.equal(snapshot.professorIaEnabled, false);
  assert.equal(snapshot.officialLessonsCount, 300);
  assert.equal(snapshot.officialModulesCount, 50);
  assert.equal(snapshot.officialInstrumentsCount, 5);
  assert.equal(snapshot.curriculumIntegrityValid, true);
});

test('09. Music Library & Lab: auditoria e filtro real do catálogo do Music Engine', () => {
  const audit = auditMusicalStylesCatalog();
  assert.equal(audit.isHealthy, true);
  assert.equal(audit.totalStyles, MUSICAL_STYLES_CATALOG.length);
  assert.equal(audit.duplicateIds.length, 0);
  assert.equal(audit.invalidBpmStyles.length, 0);

  const brazilian = filterMusicalStylesCatalog({ category: 'brasileiro' });
  assert.ok(brazilian.length > 0);
  assert.ok(brazilian.every((s) => s.category === 'brasileiro'));
});

test('10. Segurança & escopo: proteção isAdmin ativa e ausência de auth local/bypass ou ativação do Professor IA', () => {
  const controlCenterCode = fs.readFileSync(
    path.resolve('src/components/admin/CorporateControlCenter.tsx'),
    'utf8'
  );
  assert.ok(controlCenterCode.includes('if (!isAdmin)'));
  assert.ok(controlCenterCode.includes('return null;'));
  assert.ok(!controlCenterCode.includes('localStorage'));
  assert.ok(!controlCenterCode.includes('PROFESSOR_IA_ENABLED = true'));

  const departmentsDir = path.resolve('src/components/admin/control-center/departments');
  const deptFiles = fs.readdirSync(departmentsDir).filter((f) => f.endsWith('.tsx'));
  assert.equal(deptFiles.length, 12, 'Devem existir exatamente 12 componentes de departamento');

  for (const file of deptFiles) {
    const content = fs.readFileSync(path.join(departmentsDir, file), 'utf8');
    assert.ok(!content.includes('localStorage'), `${file} não deve usar localStorage`);
    assert.ok(!content.includes('PROFESSOR_IA_ENABLED = true'), `${file} não deve ativar Professor IA`);
    assert.ok(!content.includes("role === 'founder_ceo'"), `${file} não deve checar/conceder founder_ceo no cliente`);
  }
});
