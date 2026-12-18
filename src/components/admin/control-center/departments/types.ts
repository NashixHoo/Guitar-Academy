import type { AdminTabKey } from '../../AdminPortalView';
import type { DepartmentDefinition, PillarDefinition } from '../controlCenterRegistry';

export interface DepartmentViewProps {
  department: DepartmentDefinition;
  pillar: PillarDefinition;
  onBackHome: () => void;
  onOpenDepartment: (departmentId: string) => void;
  onOpenLegacyAdmin: (tab: AdminTabKey) => void;
  onNotify: (message: string) => void;
}
