import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ZodIssueCode, type ZodIssue } from "zod";
import { validationMessage } from "./validate.js";
import { signupSchema } from "../utils/validation.js";

describe("request validation messages", () => {
  it("hides raw unrecognized-key text from API clients", () => {
    const issue = {
      code: ZodIssueCode.unrecognized_keys,
      keys: ["acceptTerms", "acceptPrivacy"],
      path: [],
      message: "Unrecognized key(s) in object: 'acceptTerms', 'acceptPrivacy'",
    } as ZodIssue;
    assert.match(validationMessage(issue), /update the app/i);
    assert.doesNotMatch(validationMessage(issue), /Unrecognized/);
  });

  it("accepts signup with Terms and Privacy consent and rejects either missing", () => {
    const base = {
      name: "Asha Rao",
      email: "asha@place2park.test",
      password: "Secret123!",
      phone: "9876543210",
      role: "DRIVER" as const,
    };
    assert.equal(signupSchema.safeParse({ ...base, acceptTerms: true, acceptPrivacy: true }).success, true);
    assert.equal(signupSchema.safeParse({ ...base, acceptTerms: true }).success, false);
    assert.equal(signupSchema.safeParse({ ...base, acceptPrivacy: true }).success, false);
    assert.equal(signupSchema.safeParse(base).success, false);
  });
});
