import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, UserCheck, UserX } from 'lucide-react';
import {
  fetchAdminGlobalDirectory,
  formatAccountProviderLabel,
  formatCourseLabel,
  formatRoleLabel,
  updateAdminUserAccountStatus,
  type AdminDirectoryLoadResult,
  type AdminDirectoryUser,
} from '../../../../services/adminUsersService';
import { StudentAccessManagementPanel } from '../../StudentAccessManagementPanel';
import {
  DepartmentShell,
  EmptyState,
  KpiCard,
  StateBanner,
  SubTabBar,
} from '../departmentShared';
import { formatDateTimePtBr } from '../controlCenterDataService';
import type { DepartmentViewProps } from './types';

type UsersSubTab = 'directory' | 'access' | 'classes';

export const UsersAccessDepartment: React.FC<DepartmentViewProps> = ({
  department,
  pillar,
  onBackHome,
  onOpenLegacyAdmin,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<UsersSubTab>('directory');
  const [directory, setDirectory] = useState<AdminDirectoryLoadResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'teacher' | 'student'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [selectedAccessUid, setSelectedAccessUid] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchAdminGlobalDirectory();
      setDirectory(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao consultar o diretório global de usuários.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const users = directory?.users || [];
  const classes = directory?.classes || [];

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false;
      const effectiveStatus = user.authDisabled ? 'suspended' : user.accountStatus;
      if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        user.displayName.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        user.uid.toLowerCase().includes(q) ||
        user.classNames.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const handleToggleAccountStatus = async (user: AdminDirectoryUser) => {
    const nextStatus =
      user.accountStatus === 'suspended' || user.authDisabled ? 'active' : 'suspended';
    setUpdatingUid(user.uid);
    setActionMessage(null);
    try {
      const res = await updateAdminUserAccountStatus(user, nextStatus);
      const label = nextStatus === 'active' ? 'reativada' : 'suspensa';
      const detail = res.authDisabledUpdated
        ? 'Auth e Firestore atualizados.'
        : 'Status atualizado no Firestore.';
      const msg = `Conta de ${user.displayName || user.email} ${label}. ${detail}`;
      setActionMessage({ type: 'success', text: msg });
      onNotify(msg);
      await loadDirectory();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível alterar o status da conta.';
      setActionMessage({ type: 'error', text: msg });
    } finally {
      setUpdatingUid(null);
    }
  };

  const adminsCount = users.filter((u) => u.role === 'admin').length;
  const teachersCount = users.filter((u) => u.role === 'teacher').length;
  const studentsCount = users.filter((u) => u.role === 'student').length;
  const suspendedCount = users.filter((u) => u.accountStatus === 'suspended' || u.authDisabled).length;

  return (
    <DepartmentShell
      department={department}
      pillar={pillar}
      onBackHome={onBackHome}
      onRefresh={loadDirectory}
      isRefreshing={isLoading}
      legacyAction={{
        label: 'Abrir Turmas (Clássico)',
        tab: 'classes',
        onOpen: onOpenLegacyAdmin,
      }}
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Total de contas"
          value={directory ? users.length : '—'}
          detail={directory ? `Modo: ${directory.directoryMode}` : 'Aguardando leitura'}
          accent="gold"
        />
        <KpiCard
          label="Administradores / Professores"
          value={directory ? `${adminsCount} / ${teachersCount}` : '—'}
          detail="Governança baseada em system_roles"
        />
        <KpiCard
          label="Alunos"
          value={directory ? studentsCount : '—'}
          detail={
            directory
              ? `${directory.enrolledStudentsCount} com matrícula ativa`
              : 'Aguardando leitura'
          }
        />
        <KpiCard
          label="Contas suspensas"
          value={directory ? suspendedCount : '—'}
          detail={`${classes.length} turmas registradas`}
          accent={suspendedCount > 0 ? 'scarlet' : 'default'}
        />
      </section>

      {error && (
        <StateBanner
          variant="error"
          title="Falha ao carregar diretório"
          message={error}
          onRetry={loadDirectory}
        />
      )}

      {actionMessage && (
        <StateBanner
          variant={actionMessage.type}
          message={actionMessage.text}
        />
      )}

      <SubTabBar<UsersSubTab>
        ariaLabel="Seções de usuários e acesso"
        activeId={activeTab}
        onChange={setActiveTab}
        options={[
          { id: 'directory', label: 'Diretório', count: users.length },
          { id: 'access', label: 'Concessões de Acesso' },
          { id: 'classes', label: 'Turmas', count: classes.length },
        ]}
      />

      {activeTab === 'directory' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, e-mail, UID ou turma..."
                aria-label="Buscar usuário"
                className="w-full pl-9 pr-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#C5A059]"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
              aria-label="Filtrar por papel"
              className="px-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-200 focus:outline-none focus:border-[#C5A059]"
            >
              <option value="all">Todos os papéis</option>
              <option value="admin">Administradores</option>
              <option value="teacher">Professores</option>
              <option value="student">Alunos</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              aria-label="Filtrar por status"
              className="px-3 py-2 border border-[#27272A] bg-[#121215] text-sm text-zinc-200 focus:outline-none focus:border-[#C5A059]"
            >
              <option value="all">Todos os status</option>
              <option value="active">Ativos</option>
              <option value="suspended">Suspensos</option>
            </select>
          </div>

          {isLoading ? (
            <StateBanner
              variant="loading"
              message="Consultando contas reais do Firebase Auth e Firestore..."
            />
          ) : filteredUsers.length === 0 ? (
            <EmptyState
              title="Nenhuma conta corresponde aos filtros"
              description="Ajuste a busca ou limpe os filtros de papel e status para visualizar outros registros."
            />
          ) : (
            <div className="border border-[#27272A] bg-[#121215] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#27272A] text-zinc-400">
                    <th className="px-4 py-3 font-medium">Usuário</th>
                    <th className="px-4 py-3 font-medium">Papel</th>
                    <th className="px-4 py-3 font-medium">Provedor</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Matrícula</th>
                    <th className="px-4 py-3 font-medium">Último acesso</th>
                    <th className="px-4 py-3 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]">
                  {filteredUsers.map((user) => {
                    const isSuspended = user.accountStatus === 'suspended' || user.authDisabled;
                    return (
                      <tr key={user.uid} className="hover:bg-[#18181B]/70">
                        <td className="px-4 py-3 min-w-[200px]">
                          <div className="text-zinc-100 font-medium">
                            {user.displayName || 'Sem nome'}
                          </div>
                          <div className="text-zinc-500">{user.email || user.uid}</div>
                        </td>
                        <td className="px-4 py-3 text-zinc-300">
                          {formatRoleLabel(user.role)}
                        </td>
                        <td className="px-4 py-3 text-zinc-400">
                          {formatAccountProviderLabel(user.provider)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={isSuspended ? 'text-rose-400 font-medium' : 'text-emerald-400'}>
                            {isSuspended ? 'Suspenso' : 'Ativo'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-zinc-400">
                          {user.isEnrolledStudent
                            ? user.enrolledCourses.map(formatCourseLabel).join(', ') || 'Matriculado'
                            : 'Sem matrícula'}
                        </td>
                        <td className="px-4 py-3 text-zinc-500 tabular-nums whitespace-nowrap">
                          {formatDateTimePtBr(user.lastLoginAt || user.lastSeenAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccessUid(user.uid);
                              setActiveTab('access');
                            }}
                            className="px-2.5 py-1 border border-[#27272A] text-zinc-300 hover:border-[#C5A059] hover:text-white transition-colors"
                          >
                            Acessos
                          </button>
                          <button
                            type="button"
                            disabled={updatingUid === user.uid || user.role === 'admin'}
                            onClick={() => handleToggleAccountStatus(user)}
                            title={
                              user.role === 'admin'
                                ? 'Contas administrativas não podem ser suspensas por este botão.'
                                : undefined
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#27272A] text-zinc-300 hover:border-[#7B1E2B] hover:text-white disabled:opacity-40 transition-colors"
                          >
                            {isSuspended ? (
                              <>
                                <UserCheck className="w-3 h-3" />
                                Reativar
                              </>
                            ) : (
                              <>
                                <UserX className="w-3 h-3" />
                                Suspender
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'access' && (
        <div className="border border-[#27272A] bg-[#09090B] p-4">
          <StudentAccessManagementPanel
            users={users}
            initialSelectedUid={selectedAccessUid}
            onSelectStudentUid={setSelectedAccessUid}
            onNotify={onNotify}
          />
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="space-y-4">
          {isLoading ? (
            <StateBanner variant="loading" message="Carregando turmas do Firestore..." />
          ) : classes.length === 0 ? (
            <EmptyState
              title="Nenhuma turma cadastrada"
              description="Crie e gerencie turmas, códigos de convite e vínculos de alunos no módulo completo."
              action={
                <button
                  type="button"
                  onClick={() => onOpenLegacyAdmin('classes')}
                  className="px-4 py-2 border border-[#7B1E2B] bg-[#7B1E2B]/25 text-xs font-medium text-zinc-100 hover:bg-[#7B1E2B]/40"
                >
                  Abrir gestão de turmas
                </button>
              }
            />
          ) : (
            <div className="border border-[#27272A] bg-[#121215] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#27272A] text-zinc-400">
                    <th className="px-4 py-3 font-medium">Turma</th>
                    <th className="px-4 py-3 font-medium">Código</th>
                    <th className="px-4 py-3 font-medium">Curso / Instrumento</th>
                    <th className="px-4 py-3 font-medium">Professor</th>
                    <th className="px-4 py-3 font-medium">Matriculados</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]">
                  {classes.map((cls) => {
                    const count = directory?.enrolledUsersCountByClass[cls.id] ?? 0;
                    return (
                      <tr key={cls.id} className="hover:bg-[#18181B]/70">
                        <td className="px-4 py-3 text-zinc-100 font-medium">{cls.name}</td>
                        <td className="px-4 py-3 font-mono text-zinc-400">{cls.code}</td>
                        <td className="px-4 py-3 text-zinc-300">
                          {cls.courseId ? formatCourseLabel(cls.courseId) : cls.instrument || 'Não especificado'}
                        </td>
                        <td className="px-4 py-3 text-zinc-400">{cls.teacherName || cls.teacherEmail}</td>
                        <td className="px-4 py-3 text-zinc-200 tabular-nums">
                          {count}
                          {cls.maxStudents ? ` / ${cls.maxStudents}` : ''}
                        </td>
                        <td className="px-4 py-3">
                          <span className={cls.active ? 'text-emerald-400' : 'text-zinc-500'}>
                            {cls.active ? 'Ativa' : 'Inativa'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </DepartmentShell>
  );
};
