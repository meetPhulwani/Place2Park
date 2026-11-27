import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { ANDROID_WORKMANAGER_R8_KEEP_RULES } from "./android-workmanager-r8";

describe("Android WorkManager R8 keep rules", () => {
  it("keeps RoomDatabase and InputMerger constructors needed by WorkManager reflection", () => {
    assert.match(ANDROID_WORKMANAGER_R8_KEEP_RULES, /RoomDatabase \{ <init>\(\); \}/);
    assert.match(ANDROID_WORKMANAGER_R8_KEEP_RULES, /InputMerger \{ <init>\(\); \}/);
  });

  it("is embedded in expo-build-properties for release minify", () => {
    const configPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../app.config.ts");
    const source = readFileSync(configPath, "utf8");
    assert.match(source, /extraProguardRules:\s*ANDROID_WORKMANAGER_R8_KEEP_RULES/);
    assert.match(source, /-keep class \* extends androidx\.room\.RoomDatabase \{ <init>\(\); \}/);
    assert.match(source, /-keep class \* extends androidx\.work\.InputMerger \{ <init>\(\); \}/);
  });
});
