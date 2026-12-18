export type ControlPillarId =
  | 'corporate'
  | 'business'
  | 'technology'
  | 'experience'
  | 'operations';

export type DepartmentStatus =
  | 'available'
  | 'structuring'
  | 'planned';

export type DepartmentDefinition = {
  id: string;
  number: string;
  pillarId: ControlPillarId;
  name: string;
  description: string;
  status: DepartmentStatus;
  legacyTab?: string;
  capabilities: string[];
};

export type PillarDefinition = {
  id: ControlPillarId;
  number: string;
  name: string;
  description: string;
};

export const CONTROL_PILLARS: PillarDefinition[] = [
  {
    id: 'corporate',
    number: '01',
    name: 'Corporate & Governance',
    description: 'Governança, administração, usuários e segurança.'
  },
  {
    id: 'business',
    number: '02',
    name: 'Business & Strategy',
    description: 'Estratégia, inteligência e gestão empresarial.'
  },
  {
    id: 'technology',
    number: '03',
    name: 'Technology & Engineering',
    description: 'Engenharia, recursos tecnológicos e observabilidade.'
  },
  {
    id: 'experience',
    number: '04',
    name: 'Experience & Community',
    description: 'Experiência dos usuários, comunidade e comunicação.'
  },
  {
    id: 'operations',
    number: '05',
    name: 'Operations & Academy',
    description: 'Operação acadêmica, conteúdo e lançamentos.'
  }
];

export const CONTROL_DEPARTMENTS: DepartmentDefinition[] = [
  {
    id: 'overview',
    number: '01',
    pillarId: 'corporate',
    name: 'Overview',
    description: 'Visão geral e indicadores administrativos.',
    status: 'available',
    legacyTab: 'overview',
    capabilities: ['dashboard']
  },
  {
    id: 'users-access',
    number: '02',
    pillarId: 'corporate',
    name: 'Users & Access',
    description: 'Diretório de usuários, acessos e turmas.',
    status: 'available',
    capabilities: ['users', 'access', 'classes']
  },
  {
    id: 'security-audit',
    number: '03',
    pillarId: 'corporate',
    name: 'Security & Audit',
    description: 'Segurança, regras e auditoria administrativa.',
    status: 'available',
    legacyTab: 'security',
    capabilities: ['security', 'audit']
  },
  {
    id: 'business-intelligence',
    number: '04',
    pillarId: 'business',
    name: 'Business Intelligence',
    description: 'Relatórios, indicadores comerciais e financeiros.',
    status: 'available',
    capabilities: ['reports', 'commerce', 'financial']
  },
  {
    id: 'feature-management',
    number: '05',
    pillarId: 'technology',
    name: 'Feature Management',
    description: 'Governança e gerenciamento de funcionalidades.',
    status: 'structuring',
    capabilities: []
  },
  {
    id: 'lab-experiments',
    number: '06',
    pillarId: 'technology',
    name: 'Lab & Experiments',
    description: 'Ambiente controlado de pesquisa e experimentação.',
    status: 'structuring',
    capabilities: []
  },
  {
    id: 'observability',
    number: '07',
    pillarId: 'technology',
    name: 'Observability Center',
    description: 'Monitoramento técnico e diagnóstico operacional.',
    status: 'structuring',
    capabilities: []
  },
  {
    id: 'community-management',
    number: '08',
    pillarId: 'experience',
    name: 'Community Management',
    description: 'Gestão administrativa da comunidade.',
    status: 'structuring',
    capabilities: []
  },
  {
    id: 'communications',
    number: '09',
    pillarId: 'experience',
    name: 'Communications',
    description: 'Comunicação e relacionamento com usuários.',
    status: 'structuring',
    capabilities: []
  },
  {
    id: 'academy-curriculum',
    number: '10',
    pillarId: 'operations',
    name: 'Academy & Curriculum',
    description: 'Cursos, aulas, currículo e organização acadêmica.',
    status: 'available',
    capabilities: ['courses', 'classes']
  },
  {
    id: 'music-library',
    number: '11',
    pillarId: 'operations',
    name: 'Music Library',
    description: 'Gestão e curadoria da biblioteca musical.',
    status: 'structuring',
    capabilities: []
  },
  {
    id: 'operations-releases',
    number: '12',
    pillarId: 'operations',
    name: 'Operations & Releases',
    description: 'Governança operacional e controle de versões.',
    status: 'planned',
    capabilities: []
  }
];

export function getDepartmentsByPillar(
  pillarId: ControlPillarId
): DepartmentDefinition[] {
  return CONTROL_DEPARTMENTS.filter(
    department => department.pillarId === pillarId
  );
}

export function getDepartmentById(
  departmentId: string
): DepartmentDefinition | undefined {
  return CONTROL_DEPARTMENTS.find(
    department => department.id === departmentId
  );
}

export function getDepartmentStatusLabel(
  status: DepartmentStatus
): string {
  const labels: Record<DepartmentStatus, string> = {
    available: 'Disponível',
    structuring: 'Em estruturação',
    planned: 'Planejado'
  };

  return labels[status];
}
