import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { accountRoleLabel, isProviderRole, isSeekerRole, isSignupRole } from "./roles.js";
import { SIGNUP_ROLES } from "./constants.js";

describe("account roles", () => {
  it("treats PROVIDER and legacy HOST as provider-capable", () => {
    assert.equal(isProviderRole("PROVIDER"), true);
    assert.equal(isProviderRole("HOST"), true);
    assert.equal(isProviderRole("ADMIN"), true);
    assert.equal(isProviderRole("SEEKER"), false);
    assert.equal(isProviderRole("DRIVER"), false);
    assert.equal(isProviderRole("BOTH"), false);
  });

  it("treats SEEKER and legacy DRIVER as seeker-capable", () => {
    assert.equal(isSeekerRole("SEEKER"), true);
    assert.equal(isSeekerRole("DRIVER"), true);
    assert.equal(isSeekerRole("PROVIDER"), false);
  });

  it("accepts only SEEKER and PROVIDER for signup", () => {
    assert.deepEqual([...SIGNUP_ROLES], ["SEEKER", "PROVIDER"]);
    assert.equal(isSignupRole("SEEKER"), true);
    assert.equal(isSignupRole("PROVIDER"), true);
    assert.equal(isSignupRole("DRIVER"), false);
    assert.equal(isSignupRole("HOST"), false);
    assert.equal(isSignupRole("BOTH"), false);
    assert.equal(isSignupRole("ADMIN"), false);
  });

  it("labels canonical and legacy account roles for UI", () => {
    assert.equal(accountRoleLabel("SEEKER"), "Seeker");
    assert.equal(accountRoleLabel("DRIVER"), "Seeker");
    assert.equal(accountRoleLabel("PROVIDER"), "Provider");
    assert.equal(accountRoleLabel("HOST"), "Provider");
    assert.equal(accountRoleLabel("ADMIN"), "Administrator");
  });
});
