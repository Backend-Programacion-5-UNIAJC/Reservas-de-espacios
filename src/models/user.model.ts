import { UserRole } from '@prisma/client';

export interface AuthUser {
  id: number;
  role: UserRole;
}
