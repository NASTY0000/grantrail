import { execSync } from "child_process";

process.env.SESSION_SECRET = "grantrail-test-session-secret-32b";
process.env.PAYOUT_MODE = "DEMO";
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "file:./test.db";

execSync("npx prisma db push --skip-generate --force-reset", {
  stdio: "pipe",
  env: { ...process.env, DATABASE_URL: "file:./test.db" },
});
