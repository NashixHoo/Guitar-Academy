import React from 'react';
import type { DepartmentViewProps } from './departments/types';

export const DEPARTMENT_VIEW_REGISTRY: Record<
  string,
  React.LazyExoticComponent<React.ComponentType<DepartmentViewProps>>
> = {
  overview: React.lazy(() =>
    import('./departments/OverviewDepartment').then((m) => ({
      default: m.OverviewDepartment,
    }))
  ),
  'users-access': React.lazy(() =>
    import('./departments/UsersAccessDepartment').then((m) => ({
      default: m.UsersAccessDepartment,
    }))
  ),
  'security-audit': React.lazy(() =>
    import('./departments/SecurityAuditDepartment').then((m) => ({
      default: m.SecurityAuditDepartment,
    }))
  ),
  'business-intelligence': React.lazy(() =>
    import('./departments/BusinessIntelligenceDepartment').then((m) => ({
      default: m.BusinessIntelligenceDepartment,
    }))
  ),
  'feature-management': React.lazy(() =>
    import('./departments/FeatureManagementDepartment').then((m) => ({
      default: m.FeatureManagementDepartment,
    }))
  ),
  'lab-experiments': React.lazy(() =>
    import('./departments/LabExperimentsDepartment').then((m) => ({
      default: m.LabExperimentsDepartment,
    }))
  ),
  observability: React.lazy(() =>
    import('./departments/ObservabilityDepartment').then((m) => ({
      default: m.ObservabilityDepartment,
    }))
  ),
  'community-management': React.lazy(() =>
    import('./departments/CommunityManagementDepartment').then((m) => ({
      default: m.CommunityManagementDepartment,
    }))
  ),
  communications: React.lazy(() =>
    import('./departments/CommunicationsDepartment').then((m) => ({
      default: m.CommunicationsDepartment,
    }))
  ),
  'academy-curriculum': React.lazy(() =>
    import('./departments/AcademyCurriculumDepartment').then((m) => ({
      default: m.AcademyCurriculumDepartment,
    }))
  ),
  'music-library': React.lazy(() =>
    import('./departments/MusicLibraryDepartment').then((m) => ({
      default: m.MusicLibraryDepartment,
    }))
  ),
  'operations-releases': React.lazy(() =>
    import('./departments/OperationsReleasesDepartment').then((m) => ({
      default: m.OperationsReleasesDepartment,
    }))
  ),
};

export function getDepartmentViewComponent(
  departmentId: string
): React.LazyExoticComponent<React.ComponentType<DepartmentViewProps>> | undefined {
  return DEPARTMENT_VIEW_REGISTRY[departmentId];
}
