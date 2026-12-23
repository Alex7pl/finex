import { requireAllowedOrigin } from "@/middleware/allowed-origin.middleware.js";
import { makeHandler } from "@/middleware/make-handler.js";
import { runPublic } from "@/runtime/run-request.js";
import { LoginInput, MobileRefreshInput, RegisterInput, type MobileSession } from "@finex/shared/auth/auth.schema.js";
import { UnauthorizedError, ValidationError } from "@finex/shared/errors.js";
import { Effect, Schema } from "effect";
import express from "express";
import { clearAuthCookies, setAuthCookies } from "./auth.cookies.js";
import { login, logout, refresh, register, type AuthResult } from "./auth.service.js";

function getCookie(cookieHeader: string, name: string): string | null {
  for (const cookie of cookieHeader.split(";")) {
    const [key, ...value] = cookie.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(value.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

const decodeBody = <A, I>(schema: Schema.Schema<A, I>, raw: unknown) =>
  Schema.decodeUnknown(schema)(raw).pipe(
    Effect.mapError(() => new ValidationError({ message: "Invalid auth input", issues: [] })),
  );

const mobileSession = ({ accessToken, refreshToken }: AuthResult<unknown>): MobileSession =>
  ({ accessToken, refreshToken });

export function createAuthRouter(run: typeof runPublic = runPublic) {
  const router = express.Router();

  router.post(
    "/login",
    requireAllowedOrigin,
    makeHandler(run)((req, ctx) =>
      login(req.body).pipe(
        Effect.map((result) => {
          setAuthCookies(ctx.response, result);
          return result.body;
        }),
      ),
    ),
  );

  router.post(
    "/register",
    requireAllowedOrigin,
    makeHandler(run)((req, ctx) =>
      register(req.body).pipe(
        Effect.map((result) => {
          setAuthCookies(ctx.response, result);
          return result.body;
        }),
      ),
    ),
  );

  router.post(
    "/refresh",
    requireAllowedOrigin,
    makeHandler(run)((req, ctx) => {
      const token = getCookie(req.headers.cookie ?? "", "refreshToken");
      if (!token) {
        clearAuthCookies(ctx.response);
        return Effect.fail(new UnauthorizedError());
      }
      return refresh(token).pipe(
        Effect.map((result) => {
          setAuthCookies(ctx.response, result);
          return result.body;
        }),
        Effect.tapError((error) =>
          error._tag === "UnauthorizedError"
            ? Effect.sync(() => clearAuthCookies(ctx.response))
            : Effect.void,
        ),
      );
    }),
  );

  router.get(
    "/verifyLogin",
    requireAllowedOrigin,
    makeHandler(run)((req, ctx) => {
      if (ctx.user) {
        return Effect.succeed(true);
      }

      const refreshToken = getCookie(req.headers.cookie ?? "", "refreshToken");

      if (!refreshToken) {
        clearAuthCookies(ctx.response);
        return Effect.succeed(false);
      }

      return refresh(refreshToken).pipe(
        Effect.map((result) => {
          setAuthCookies(ctx.response, result);
          return true;
        }),
        Effect.catchTag("UnauthorizedError", () => {
          clearAuthCookies(ctx.response);
          return Effect.succeed(false);
        }),
      );
    }),
  );

  // The mobile app has no origin and no cookies: tokens travel in the body and are never set as
  // cookies here. The web must keep using the routes above, where page scripts cannot read them.
  router.post("/mobile/login", makeHandler(run)((req) =>
    decodeBody(LoginInput, req.body).pipe(Effect.flatMap(login), Effect.map(mobileSession)),
  ));
  router.post("/mobile/register", makeHandler(run)((req) =>
    decodeBody(RegisterInput, req.body).pipe(Effect.flatMap(register), Effect.map(mobileSession)),
  ));
  router.post("/mobile/refresh", makeHandler(run)((req) =>
    decodeBody(MobileRefreshInput, req.body).pipe(
      Effect.flatMap(({ refreshToken }) => refresh(refreshToken)),
      Effect.map(mobileSession),
    ),
  ));
  router.post("/mobile/logout", makeHandler(run)((req) =>
    decodeBody(MobileRefreshInput, req.body).pipe(
      Effect.flatMap(({ refreshToken }) => logout(refreshToken)),
      Effect.as({ success: true }),
    ),
  ));

  return router;
}

export const authRouter = createAuthRouter();
