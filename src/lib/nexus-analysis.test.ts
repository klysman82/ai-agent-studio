import { describe, expect, it } from "vitest";
import { evaluateConfluences, type ConfluenceChecklist } from "@/lib/nexus-analysis";

const keys: Array<keyof ConfluenceChecklist> = [
  "trend",
  "structure",
  "liquidity",
  "zone",
  "trigger",
  "volume",
];

describe("NEXUS confluence rules", () => {
  it("returns AGUARDAR when any essential criterion is missing", () => {
    const result = evaluateConfluences({
      trend: true,
      structure: true,
      liquidity: true,
      zone: true,
      trigger: false,
      volume: true,
    });

    expect(result.status).toBe("wait");
    expect(result.essentialConfirmed).toBe(false);
    expect(result.missingEssentials).toContain("gatilho de execução M5/M1");
  });

  it("marks three confirmed essentials as observation, not an entry signal", () => {
    const result = evaluateConfluences({
      trend: true,
      structure: true,
      liquidity: false,
      zone: false,
      trigger: true,
      volume: false,
    });

    expect(result.status).toBe("watch");
    expect(result.summary).toContain("não tratar como sinal de entrada");
  });

  it("marks five or six criteria as high confluence only when essentials are present", () => {
    const result = evaluateConfluences({
      trend: true,
      structure: true,
      liquidity: true,
      zone: true,
      trigger: true,
      volume: false,
    });

    expect(result.status).toBe("strong");
    expect(result.count).toBe(5);
    expect(result.total).toBe(6);
    expect(result.summary).toContain("validação do gráfico");
  });

  it("covers all 64 possible checklist combinations consistently", () => {
    for (let mask = 0; mask < 64; mask += 1) {
      const checklist = Object.fromEntries(
        keys.map((key, index) => [key, Boolean(mask & (1 << index))]),
      ) as ConfluenceChecklist;
      const result = evaluateConfluences(checklist);
      const expectedCount = keys.filter((_, index) => Boolean(mask & (1 << index))).length;
      const essentialsPresent = checklist.trend && checklist.structure && checklist.trigger;

      expect(result.count).toBe(expectedCount);
      expect(result.total).toBe(6);
      expect(result.essentialConfirmed).toBe(essentialsPresent);
      if (!essentialsPresent) expect(result.status).toBe("wait");
      else if (expectedCount >= 5) expect(result.status).toBe("strong");
      else expect(result.status).toBe("watch");
    }
  });
});
