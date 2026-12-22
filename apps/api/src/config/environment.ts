import { z } from "zod";
const schema = z.object({
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1),
  CORS_ORIGIN: z.string().url().default("http://127.0.0.1:5173"),
  JWT_SECRET: z.string().min(32),
  REGISTRATION_OPEN: z.enum(["true", "1", "false", "0"]).optional(),
  /** Opens this account without a password. For one person on their own machine. */
  LOCAL_USER_EMAIL: z.string().trim().toLowerCase().email().optional(),
  /** Bé Mầm reads sentences with Gemini when this is set. Blank means unset. */
  GEMINI_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((key) => key || undefined),
  ENABLE_API_DOCS: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => val === true || val === "true" || val === "1")
    .default(false),
});
export function parseEnvironment(input: Record<string, string | undefined>) {
  const env = schema.parse(input);
  if (env.NODE_ENV === "production") {
    if (env.LOCAL_USER_EMAIL)
      throw new Error(
        "LOCAL_USER_EMAIL bỏ qua đăng nhập nên không được dùng ở production.",
      );
    if (env.JWT_SECRET.includes("replace-with-"))
      throw new Error(
        "Production cần JWT_SECRET ngẫu nhiên riêng, không dùng giá trị minh họa.",
      );
    const origin = new URL(env.CORS_ORIGIN);
    if (
      origin.protocol !== "https:" ||
      origin.username ||
      origin.password ||
      origin.search ||
      origin.hash ||
      origin.pathname !== "/"
    )
      throw new Error(
        "Production cần CORS_ORIGIN là origin HTTPS, không có đường dẫn hoặc thông tin đăng nhập.",
      );
    env.CORS_ORIGIN = origin.origin;
  }
  return {
    ...env,
    REGISTRATION_OPEN:
      env.REGISTRATION_OPEN === undefined
        ? env.NODE_ENV !== "production"
        : env.REGISTRATION_OPEN === "true" || env.REGISTRATION_OPEN === "1",
  };
}
