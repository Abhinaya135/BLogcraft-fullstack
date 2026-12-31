import "dotenv/config";
import crypto from "node:crypto";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DB_PATH: z.string().trim().min(1).default("./data/blogcraft.db"),
  JWT_SECRET: z.string().min(16).optional(),
  JWT_EXPIRES_IN: z.string().trim().min(1).default("7d"),
  CLIENT_ORIGIN: z.string().trim().min(1).default("http://localhost:5173"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.issues);
  process.exit(1);
}

const env = { ...parsed.data };

if (!env.JWT_SECRET) {
  if (env.NODE_ENV === "production") {
    console.error("JWT_SECRET must be set (min 16 chars) in production.");
    process.exit(1);
  }
  console.warn(
    "Warning: JWT_SECRET not set in .env; using an ephemeral secret for this session."
  );
  env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
}

export default env;
