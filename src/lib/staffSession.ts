import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import type { InitialStaffAuthState, PanelRole } from "@/components/StaffAuthGate";
import {
  isRoleAuthConfigured,
  sessionHasRoleAccess,
  verifyStaffSession,
  type StaffRole,
} from "@/server/auth";

export const getInitialStaffSessionFn = createServerFn({ method: "GET" })
  .inputValidator((role: PanelRole): StaffRole => {
    if (role === "admin" || role === "pedidos" || role === "motoboy") {
      return role;
    }
    return "admin";
  })
  .handler(async ({ data: role }): Promise<InitialStaffAuthState> => {
    const req = getRequest();
    const env = typeof process !== "undefined" ? (process.env as Record<string, unknown>) : undefined;
    const authConfigured = isRoleAuthConfigured(env, role);
    if (!authConfigured) {
      return { authConfigured: false, authenticated: true };
    }
    if (!req) {
      return { authConfigured: true, authenticated: false };
    }
    const session = await verifyStaffSession(req, env);
    return {
      authConfigured: true,
      authenticated: sessionHasRoleAccess(session, role),
    };
  });
