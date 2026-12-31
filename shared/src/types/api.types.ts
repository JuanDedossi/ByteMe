export interface IApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  /** Zod validation issues (objects), matching what the server's validate
   * middleware actually returns — see server/src/middleware/validate.ts. */
  details?: Array<{
    path: Array<string | number>;
    message: string;
    code?: string;
  }>;
}

export interface IPaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

export interface IPaginationQuery {
  page?: number;
  limit?: number;
  search?: string;
}
