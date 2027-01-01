import type { PortalData } from "./demo-store";

export const TESTING_COOKIE_NAME = "rdk_testing_mode";
export const TESTING_DATA_KEY = "rdk_portal_testing_data_v1";
export const TESTING_TRACKERS_KEY = "rdk_portal_testing_trackers_v1";

export function readTestingCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim() === `${TESTING_COOKIE_NAME}=1`);
}

export function setTestingCookie(enabled: boolean): void {
  if (typeof document === "undefined") return;
  if (enabled) {
    // Session cookie (survives page refresh; auto-clears on browser close & manual logout)
    document.cookie = `${TESTING_COOKIE_NAME}=1; Path=/; SameSite=Lax`;
  } else {
    document.cookie = `${TESTING_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}

export function createEmptyTestingData(users: PortalData["users"]): PortalData {
  return {
    users, // Keep real approved team list visible so you can reference members safely
    inquiries: [],
    clients: [],
    projects: [],
    invoices: [],
    expenses: [],
    investments: [],
    documents: [],
    products: [],
    renewals: [],
    auditLogs: [],
  };
}

export function loadTestingData(fallbackUsers: PortalData["users"]): PortalData {
  if (typeof window === "undefined") return createEmptyTestingData(fallbackUsers);
  if (!readTestingCookie()) {
    clearTestingSession();
    return createEmptyTestingData(fallbackUsers);
  }
  try {
    const raw = window.localStorage.getItem(TESTING_DATA_KEY);
    if (!raw) return createEmptyTestingData(fallbackUsers);
    const parsed = JSON.parse(raw) as Partial<PortalData>;
    return {
      ...createEmptyTestingData(fallbackUsers),
      ...parsed,
      users: parsed.users?.length ? parsed.users : fallbackUsers,
    };
  } catch {
    return createEmptyTestingData(fallbackUsers);
  }
}

export function saveTestingData(data: PortalData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TESTING_DATA_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function clearTestingSession(): void {
  setTestingCookie(false);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TESTING_DATA_KEY);
    window.localStorage.removeItem(TESTING_TRACKERS_KEY);
  } catch {
    // ignore storage errors
  }
}
