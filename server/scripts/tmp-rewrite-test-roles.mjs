import { readFileSync, writeFileSync } from "node:fs";

const files = [
  "src/middleware/validate.test.ts",
  "src/utils/signup-credentials.test.ts",
  "src/services/email-otp.test.ts",
  "src/services/admin-console.test.ts",
  "src/services/account-settings.test.ts",
  "src/services/account-deletion.test.ts",
  "src/services/payouts.test.ts",
  "src/services/listings-moderation.test.ts",
  "src/services/security-remediation.test.ts",
  "src/services/auth-security.test.ts",
  "src/models/user-public.test.ts",
  "src/utils/indexes.test.ts",
  "src/services/support.test.ts",
];

for (const file of files) {
  let text = readFileSync(file, "utf8");
  const original = text;
  text = text.replaceAll('role: "DRIVER"', 'role: "SEEKER"');
  text = text.replaceAll('role: "HOST"', 'role: "PROVIDER"');
  text = text.replaceAll('role: "BOTH"', 'role: "PROVIDER"');
  text = text.replaceAll('role: "DRIVER" as const', 'role: "SEEKER" as const');
  text = text.replaceAll(', "DRIVER"', ', "SEEKER"');
  text = text.replaceAll(', "HOST"', ', "PROVIDER"');
  text = text.replaceAll(', "BOTH"', ', "PROVIDER"');
  text = text.replaceAll('("DRIVER")', '("SEEKER")');
  text = text.replaceAll('("HOST")', '("PROVIDER")');
  text = text.replaceAll('("BOTH")', '("PROVIDER")');
  text = text.replaceAll('user.role, "DRIVER"', 'user.role, "SEEKER"');
  text = text.replaceAll('user.role, "HOST"', 'user.role, "PROVIDER"');
  text = text.replaceAll('user.role, "BOTH"', 'user.role, "PROVIDER"');
  text = text.replaceAll('?.role, "DRIVER"', '?.role, "SEEKER"');
  text = text.replaceAll('?.role, "HOST"', '?.role, "PROVIDER"');
  text = text.replaceAll('?.role, "BOTH"', '?.role, "PROVIDER"');
  text = text.replaceAll('role: "DRIVER" | "HOST" | "ADMIN"', 'role: "SEEKER" | "PROVIDER" | "ADMIN"');
  text = text.replaceAll("creates a BOTH account", "creates a PROVIDER account");
  text = text.replaceAll("keeps an existing BOTH role", "keeps an existing PROVIDER role");
  text = text.replaceAll("Choose Driver, Host, or Both", "Choose Seeker or Provider");
  if (text !== original) {
    writeFileSync(file, text);
    console.log("updated", file);
  } else {
    console.log("unchanged", file);
  }
}
