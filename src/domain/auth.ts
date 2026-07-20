import type { DetailedRole, Role } from "./types";

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  detailedRoles: DetailedRole[];
  active: boolean;
}

export interface AccountInput extends Omit<UserProfile, "id" | "active"> {
  id?: string;
  password?: string;
  active?: boolean;
}

export const roleLabel: Record<Role, string> = {
  trainee: "교육생",
  instructor: "강사",
  admin: "관리자"
};

export const detailedRoleOptions: DetailedRole[] = [
  "세대 공간배치담당1",
  "세대 공간배치담당2",
  "세대 공간배치담당3",
  "이벤트 카드 처리1",
  "이벤트 카드 처리2",
  "이벤트 카드 처리3"
];
