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
  /** Null: created when a work item starts. Otherwise: when it enters this stage. */
  stageId: number | null;
  title: string;
  /** Due date = creation date + offsetDays. */
  offsetDays: number;
  /** Null: assign to the work item's assignee. */
  assignStaffId: number | null;
  position: number;
}
