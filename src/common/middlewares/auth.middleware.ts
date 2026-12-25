import crypto from "crypto";
import { env } from "../../config/env";
import { T } from "tspace-spear";

export const AUTH_COOKIE_NAME = "agent_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface AuthUser {
  id: number;
  username: string;
}

interface SessionPayload extends AuthUser {
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function getSecret(): string {
  return process.env.AUTH_SECRET || env.MCP_BEARER_TOKEN;
}

function sign(data: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
}

export function createSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    id: user.id,
    username: user.username,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): AuthUser | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);

  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;

    if (!payload.exp || Date.now() > payload.exp) {
      return null;
    }

    return { id: payload.id, username: payload.username };
  } catch {
    return null;
  }
}

export function getCookie(req: T.Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;

  for (const part of header.split(";")) {
    const [rawKey, ...rawVal] = part.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rawVal.join("="));
    }
  }
  return undefined;
}

export function setAuthCookie(res: T.Response, user: AuthUser): void {
  const token = createSessionToken(user);
  res.setCookies({
    [AUTH_COOKIE_NAME] : {
      value : token,
      httpOnly: true,
      sameSite: "Lax",
      secure: process.env.NODE_ENV === "production",
      expires: new Date(Date.now() + SESSION_TTL_MS),
      path: "/",
    }
  });
}

export function clearAuthCookie(res: T.Response): void {
  res.setCookies({
    [AUTH_COOKIE_NAME] : {
      value : "",
      httpOnly: true,
      sameSite: "Lax",
      secure: process.env.NODE_ENV === "production",
      expires: new Date(),
      path: "/",
    }
  });
}

export function getAuthenticatedUser(req: T.Request): AuthUser | null {
  const token = getCookie(req, AUTH_COOKIE_NAME);
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireAuthPage(ctx: T.Context , next: T.NextFunction): void {
  const user = getAuthenticatedUser(ctx.req);
  if (!user) {
    ctx.res.redirect(302,"/login");
    return;
  }
  ctx.req.user = user;
  return next();
}

export function requireAuthApi(ctx: T.Context , next: T.NextFunction){
  const user = getAuthenticatedUser(ctx.req);
  if (!user) {
    ctx.res.status(401).json({ error: "Unauthorized. Please log in." });
    return;
  }

  ctx.user = user;
  ctx.req.user = user;
  return next();
}
