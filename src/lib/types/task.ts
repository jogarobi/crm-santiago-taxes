export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'delayed' | 'abandoned';

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type TaskRecurrence = { freq: RecurrenceFreq; interval: number };

/**
 * Narrow a task list to your own tasks: assigned to you, created by you, or
 * either (mine). Without a scope, owners see every task and others see mine.
 */
export type TaskScope = 'assigned' | 'created' | 'mine';

export type Task = {
  id: number;
  accountId: number | null;
  businessId: number | null;
  title: string;
  details: string | null;
  /** Legacy single-text field: title, plus details when present. */
  content: string;
  status: TaskStatus;
  assignedTo: string | null;
  assigneeName?: string | null;
  /** Set for service work items, which move through the service's stages. */
  serviceId?: number | null;
  serviceName?: string | null;
  serviceColor?: string | null;
  stageId?: number | null;
  stageName?: string | null;
  stagePosition?: number | null;
  isTerminalStage?: boolean;
  stageChangedAt?: string | null;
  /** Sub-items (child tasks) of this item, when the list asked for counts. */
  subitems?: { total: number; done: number };
  dueAt?: string | null;
  waitingOn?: string | null;
  recurrence?: TaskRecurrence | null;
  parentTaskId?: number | null;
  completedAt?: string | null;
  createdByStaffId?: number | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
  accountName?: string | null;
  businessName?: string | null;
  businessAccountId?: number | null;
};

export type CreateTaskInput = {
  accountId?: number;
  businessId?: number;
  /** Service for the item. Starts it at the first stage unless useStages is false. */
  serviceId?: number;
  /** false: only link the service; the item keeps general statuses. */
  useStages?: boolean;
  /** Creates a sub-item of this work item. */
  parentTaskId?: number;
  title?: string;
  details?: string | null;
  /** Legacy: first line becomes the title, the rest the details. */
  content?: string;
  status?: TaskStatus;
  assignedTo?: string;
  dueAt?: string | null;
  waitingOn?: string | null;
  recurrence?: TaskRecurrence | null;
};

export type UpdateTaskInput = {
  /** Moves a service item (or links a general item) to this stage. */
  stageId?: number;
  /** Links (or with null, unlinks) a service on an item without a stage. */
  serviceId?: number | null;
  /** Optional comment saved with the stage move in the status log. */
  comment?: string;
  title?: string;
  details?: string | null;
  content?: string;
  status?: TaskStatus;
  assignedTo?: string;
  accountId?: number | null;
  businessId?: number | null;
  dueAt?: string | null;
  waitingOn?: string | null;
  recurrence?: TaskRecurrence | null;
};

export type TasksResponse = {
  success: boolean;
  tasks: Task[];
  total?: number;
};

export type TaskResponse = {
  success: boolean;
  task: Task;
  /** Set when completing a recurring task created its next occurrence. */
  next?: Task | null;
};

export type TaskErrorResponse = {
  success: false;
  error: string;
  message: string;
};
