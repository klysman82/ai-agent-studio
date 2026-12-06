import { describe, expect, it } from "vitest";
import {
  checkDependencyCompatibility,
  failureResult,
  successResult,
  validateModuleRegistry,
  type NexusModuleDescriptor,
} from "@/lib/integration/contracts";

const provider: NexusModuleDescriptor = {
  id: "market-data",
  version: "1.2.0",
  contractVersion: 2,
  status: "active",
  dependencies: [],
};

describe("NEXUS module integration contracts", () => {
  it("accepts a dependency within its declared contract range", () => {
    expect(
      checkDependencyCompatibility(
        "analysis",
        { moduleId: "market-data", minContractVersion: 1, maxContractVersion: 2 },
        provider,
      ),
    ).toEqual([]);
  });

  it("rejects a missing dependency without changing other modules", () => {
    const issues = validateModuleRegistry([
      {
        id: "analysis",
        version: "1.0.0",
        contractVersion: 1,
        status: "active",
        dependencies: [{ moduleId: "market-data", minContractVersion: 1 }],
      },
    ]);

    expect(issues).toHaveLength(1);
    expect(issues[0]?.code).toBe("missing_dependency");
    expect(issues[0]?.moduleId).toBe("analysis");
  });

  it("rejects incompatible contract versions", () => {
    const issues = checkDependencyCompatibility(
      "analysis",
      { moduleId: "market-data", minContractVersion: 3 },
      provider,
    );

    expect(issues[0]?.code).toBe("incompatible_contract_version");
    expect(issues[0]?.severity).toBe("error");
  });

  it("warns when a dependency is degraded and rejects a disabled dependency", () => {
    expect(
      checkDependencyCompatibility(
        "analysis",
        { moduleId: "market-data", minContractVersion: 1 },
        { ...provider, status: "degraded" },
      )[0]?.severity,
    ).toBe("warning");

    expect(
      checkDependencyCompatibility(
        "analysis",
        { moduleId: "market-data", minContractVersion: 1 },
        { ...provider, status: "disabled" },
      )[0]?.code,
    ).toBe("disabled_dependency");
  });

  it("detects duplicate module registrations and invalid versions", () => {
    const issues = validateModuleRegistry([
      { ...provider, contractVersion: 0 },
      provider,
    ]);

    expect(issues.map((issue) => issue.code)).toContain("invalid_contract_version");
    expect(issues.map((issue) => issue.code)).toContain("duplicate_module");
  });

  it("uses a discriminated result for successful and failed module calls", () => {
    const metadata = { correlationId: "trace-123", occurredAt: "2026-12-06T12:00:00.000Z" };
    const success = successResult({ candles: 10 }, metadata);
    const failure = failureResult({
      code: "TIMEOUT",
      message: "Market data provider timed out.",
      retryable: true,
      correlationId: metadata.correlationId,
    });

    expect(success.ok).toBe(true);
    expect(failure.ok).toBe(false);
    if (!failure.ok) expect(failure.error.retryable).toBe(true);
  });
});
