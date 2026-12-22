import { describe, expect, it } from "vitest";
import { robloxBioContainsVerificationCode } from "@/lib/roblox-verification";

describe("Roblox bio verification", () => {
  it("accepts the saved four-digit code anywhere in the bio", () => {
    expect(robloxBioContainsVerificationCode("Pilot. ATC365 code: 4821", "4821")).toBe(true);
  });

  it("rejects a bio that does not contain the saved code", () => {
    expect(robloxBioContainsVerificationCode("Pilot. ATC365 code: 4821", "1934")).toBe(false);
  });

  it("rejects a hidden or missing bio instead of linking the account", () => {
    expect(robloxBioContainsVerificationCode(undefined, "4821")).toBe(false);
    expect(robloxBioContainsVerificationCode(null, "4821")).toBe(false);
  });
});
