// Basic interfaces for TypeORM entities
export interface IUser {
  id?: string;
  name: string;
  email: string;
  password: string;
  status: 'active' | 'inactive' | 'pending';
  role: 'admin' | 'user' | 'shop_owner';
  createdAt?: Date;
  updatedAt?: Date;
}


export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errorCode?: string;
}

export interface ErrorCodeType {
  code: string;
  message: string;
  status: number;
}
