import type { AccountInput, UserProfile } from "@/domain/auth";
import type { DetailedRole, Role } from "@/domain/types";

const ACCOUNTS_KEY = "web-hug-local-accounts-v1";

interface StoredAccount extends UserProfile {
  passwordHash: string;
}

const seeds: Array<{ username: string; password: string; displayName: string; role: Role; detailedRoles: DetailedRole[] }> = [
  { username: "admin", password: "admin1234", displayName: "시스템 관리자", role: "admin", detailedRoles: [] },
  { username: "instructor", password: "instructor1234", displayName: "훈련 강사", role: "instructor", detailedRoles: [] },
  { username: "trainee1", password: "trainee1234", displayName: "교육생 1", role: "trainee", detailedRoles: ["세대 공간배치담당1"] },
  { username: "trainee2", password: "trainee1234", displayName: "교육생 2", role: "trainee", detailedRoles: ["세대 공간배치담당2"] },
  { username: "trainee3", password: "trainee1234", displayName: "교육생 3", role: "trainee", detailedRoles: ["이벤트 카드 처리1"] },
  { username: "trainee4", password: "trainee1234", displayName: "교육생 4", role: "trainee", detailedRoles: ["이벤트 카드 처리2"] }
];

async function hashPassword(password: string) {
  const bytes = new TextEncoder().encode(`web-hug-demo:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function ensureAccounts(): Promise<StoredAccount[]> {
  const raw = localStorage.getItem(ACCOUNTS_KEY);
  if (raw) return JSON.parse(raw) as StoredAccount[];
  const accounts = await Promise.all(seeds.map(async (seed, index) => ({
    id: `local-${index + 1}`,
    username: seed.username,
    displayName: seed.displayName,
    role: seed.role,
    detailedRoles: seed.detailedRoles,
    active: true,
    passwordHash: await hashPassword(seed.password)
  })));
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  return accounts;
}

export async function authenticateLocal(username: string, password: string): Promise<UserProfile | undefined> {
  const accounts = await ensureAccounts();
  const passwordHash = await hashPassword(password);
  const account = accounts.find((item) => item.username.toLowerCase() === username.trim().toLowerCase() && item.passwordHash === passwordHash && item.active);
  if (!account) return undefined;
  const { passwordHash: _, ...profile } = account;
  return profile;
}

export async function listLocalAccounts(): Promise<UserProfile[]> {
  return (await ensureAccounts()).map(({ passwordHash: _, ...profile }) => profile);
}

export async function saveLocalAccount(input: AccountInput): Promise<UserProfile> {
  const accounts = await ensureAccounts();
  const existingIndex = input.id ? accounts.findIndex((item) => item.id === input.id) : -1;
  if (accounts.some((item, index) => item.username.toLowerCase() === input.username.toLowerCase() && index !== existingIndex)) throw new Error("이미 사용 중인 아이디입니다.");
  if (existingIndex >= 0) {
    const existing = accounts[existingIndex];
    accounts[existingIndex] = {
      ...existing,
      username: input.username,
      displayName: input.displayName,
      role: input.role,
      detailedRoles: input.detailedRoles,
      active: input.active ?? existing.active,
      passwordHash: input.password ? await hashPassword(input.password) : existing.passwordHash
    };
  } else {
    if (!input.password) throw new Error("새 계정에는 비밀번호가 필요합니다.");
    accounts.push({
      id: `local-${crypto.randomUUID()}`,
      username: input.username,
      displayName: input.displayName,
      role: input.role,
      detailedRoles: input.detailedRoles,
      active: input.active ?? true,
      passwordHash: await hashPassword(input.password)
    });
  }
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  const saved = accounts[existingIndex >= 0 ? existingIndex : accounts.length - 1];
  const { passwordHash: _, ...profile } = saved;
  return profile;
}

export async function deleteLocalAccount(id: string) {
  const accounts = await ensureAccounts();
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts.filter((account) => account.id !== id)));
}
