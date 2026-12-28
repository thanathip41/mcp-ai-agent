import { env } from "../../config/env";
import { T } from "tspace-spear";

export const bearerAuthMCP  = (ctx: T.Context, next: T.NextFunction) => {
    const token = env.MCP_BEARER_TOKEN;
    const header = ctx.req.headers["authorization"] ?? "";
    const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";

    if (!supplied || supplied.length !== token.length || !constantTimeEqual(supplied, token)) {
        return ctx.res.unauthorized();
    }

    return next();
};

const constantTimeEqual = (a: string, b: string) => {
  let mismatch = 0;

  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }

  return mismatch === 0;
}

