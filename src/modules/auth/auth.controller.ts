import z from "zod";

import {
  type T,
  Controller,
  Get,
  Middleware,
  Post,
  ValidateDto
} from "tspace-spear";

import { 
  clearAuthCookie, 
  requireAuthApi, 
  setAuthCookie 
} from "../../common/middlewares/auth.middleware"

import { User } from "../../models/User";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  // Recommended: install `bcryptjs` and use:
  // return await bcrypt.compare(plainPassword, storedHash);
  return plainPassword === storedHash;
}

@Controller("/api/auth")
class AuthController {

  constructor() {}

  @Get("/me")
  @Middleware(requireAuthApi)
  async me ({ res, user } : T.Context) {
    
    if (!user) {
        clearAuthCookie(res);
        return res.status(401).json({ error: "Account not found or inactive" });
    }

    return res.json({
        user: {
            id: user.id,
            username: user.username
        },
    });
  }

  @Post('/login')
  @ValidateDto(loginSchema, { adaptor : "zod" })
  async login ({ req , res } : T.Context) {

    const { username, password } = req.body as z.infer<typeof loginSchema>

    const user = await new User()
    .where('username',username)
    .findOne()

    if (!user || !(await verifyPassword(password, user.password_hash))) {
        return res.status(401).json({ error: "Invalid username or password" });
    }

    setAuthCookie(res, { id: user.id, username: user.username });

    return res.json({
        ok: true,
        user: { id: user.id, username: user.username },
    });
  }

  @Post('/logout')
  @Middleware(requireAuthApi)
  async logout ({ req , res } : T.Context) {
    clearAuthCookie(res);
    return res.json({ ok: true });
  }
}

export { AuthController };
export default AuthController;
