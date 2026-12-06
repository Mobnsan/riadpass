import { config as loadEnv } from "dotenv";
import { bindings, defineConfig, defineWorker } from "cf/config";

loadEnv({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  worker: defineWorker({
    name: "riadpass",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-15",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/photos/*", "!/brand/*", "!/icon.svg"],
    },
    env: {
      ASSETS: bindings.assets(),
      HYPERDRIVE: bindings.hyperdrive({
        id: process.env.HYPERDRIVE_ID ?? "local-development",
        dev: { connectionString: process.env.LOCAL_APP_DATABASE_URL },
      }),
      SESSION_SECRET: bindings.secret(),
      PHOTOS_S3_ENDPOINT: bindings.secret(),
      PHOTOS_S3_REGION: bindings.secret(),
      PHOTOS_S3_BUCKET: bindings.secret(),
      PHOTOS_S3_ACCESS_KEY_ID: bindings.secret(),
      PHOTOS_S3_SECRET_ACCESS_KEY: bindings.secret(),
      ...(process.env.GOOGLE_CLIENT_ID ? { GOOGLE_CLIENT_ID: bindings.secret(), GOOGLE_CLIENT_SECRET: bindings.secret() } : {}),
      ...(process.env.PLATFORM_ADMIN_EMAILS ? { PLATFORM_ADMIN_EMAILS: bindings.secret() } : {}),
      ...(process.env.TEST_EMAIL_DOMAINS ? { TEST_EMAIL_DOMAINS: bindings.secret() } : {}),
      ...Object.fromEntries(["RESEND_API_KEY", "BREVO_API_KEY", "CF_EMAIL_API_TOKEN", "CF_EMAIL_ACCOUNT_ID", "MAIL_FROM", "MAIL_OUTBOX", "FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET", "PASSWORD_SIGNUP"].filter((name) => process.env[name]).map((name) => [name, bindings.secret()])),
    },
  }),
});
