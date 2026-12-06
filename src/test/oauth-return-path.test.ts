import { describe, expect, it } from "vitest";
import { oauthReturnPath } from "@/lib/oauth-return-path";

describe("OAuth return destination", () => {
  it("preserves the authorization ID and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=request-123#decision")).toBe("/.lovable/oauth/consent?authorization_id=request-123#decision");
  });
  it("rejects external redirects", () => {
    for (const value of ["https://outside.invalid", "//outside.invalid", "/\\outside.invalid", "/\ninvalid", null]) {
      expect(oauthReturnPath(value)).toBe("/");
    }
  });
});