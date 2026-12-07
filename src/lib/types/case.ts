export interface ServiceStage {
  id: number;
  serviceId: number;
  name: string;
  position: number;
  isTerminal: boolean;
}

export interface ServiceTaskTemplate {
  id: number;
  serviceId: number;
  /** Null: created when a case opens. Otherwise: when a case enters this stage. */
  stageId: number | null;
  title: string;
  /** Due date = creation date + offsetDays. */
  offsetDays: number;
  /** Null: assign to the case owner. */
  assignStaffId: number | null;
  position: number;
}

export interface Case {
  id: number;
  accountId: number | null;
  accountName: string | null;
  businessId: number | null;
  businessName: string | null;
  serviceId: number;
  serviceName: string | null;
  stageId: number;
  stageName: string | null;
  stagePosition: number | null;
  isTerminalStage: boolean;
  staffId: number | null;
  staffName: string | null;
  nextStep: string | null;
  dueAt: string | null;
  openedAt: string;
  closedAt: string | null;
  stageChangedAt: string;
  openTasks: number;
  /**
   * The stages this case moves through, in order (list and detail
   * responses): its own if customized, else the service's template.
   */
  stages?: ServiceStage[];
  /** True when the case has its own stages instead of the template's. */
  customStages?: boolean;
}

export interface CaseDetail extends Case {
  stages: ServiceStage[];
  customStages: boolean;
}

export interface OpenCaseInput {
  serviceId: number;
  accountId?: number;
  businessId?: number;
  staffId?: number | null;
  nextStep?: string | null;
  dueAt?: string | null;
}

export interface UpdateCaseInput {
  stageId?: number;
  staffId?: number | null;
  nextStep?: string | null;
  dueAt?: string | null;
}

export type CaseStatusFilter = 'open' | 'closed' | 'all';
