import 'dotenv/config';
import { z } from 'zod';

const DEV_JWT_SECRET = 'dev-only-secret-do-not-use-in-production-0000';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/styloom'),
    // Signs session tokens. Must be a long random string in production.
    JWT_SECRET: z.string().min(32).default(DEV_JWT_SECRET),
    // Comma-separated list of origins allowed to call the API with cookies.
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    GOOGLE_CLIENT_ID: z.string().default(''),
    GEMINI_API_KEY: z.string().default(''),
    GEMINI_MODEL: z.string().min(1).default('gemini-flash-latest'),
    // Virtual try-on. Image models usually need billing enabled on the key.
    GEMINI_IMAGE_MODEL: z.string().min(1).default('gemini-2.5-flash-image'),
    // imagekit uses ImageKit CDN; gridfs keeps photos in MongoDB; disk uses UPLOAD_DIR.
    IMAGE_STORE: z.enum(['gridfs', 'disk', 'imagekit']).default('gridfs'),
    IMAGEKIT_PUBLIC_KEY: z.string().default(''),
    IMAGEKIT_PRIVATE_KEY: z.string().default(''),
    IMAGEKIT_URL_ENDPOINT: z.string().default(''),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.JWT_SECRET === DEV_JWT_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Set a real JWT_SECRET in production.' });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  // A blank line such as `JWT_SECRET=` in .env means "not set", so the default applies.
  const provided = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(provided);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}

export const env = loadEnv(process.env);

export const clientOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
