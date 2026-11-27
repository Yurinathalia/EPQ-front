export interface Dependency {
  id: number;
  name: string;
  description?: string | null;
  parentId?: number | null;
  responsibleEmployeeId?: number | null;
  active?: boolean;
}
