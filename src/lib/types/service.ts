export type Service = {
  id: number;
  name: string;
  isActive: boolean;
  /** Hex color used for dots, bars and badges, e.g. #5b4bc4. */
  color: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type CreateServiceInput = {
  name: string;
};

export type UpdateServiceInput = {
  name?: string;
  isActive?: boolean;
  color?: string | null;
};

export type ServicesResponse = {
  success: boolean;
  services: Service[];
  count: number;
  total: number;
  hasMore: boolean;
};

export type ServiceResponse = {
  success: boolean;
  service: Service;
};
