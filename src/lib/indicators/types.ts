/**
 * Pluggable technical-indicator contracts.
 * Never execute imported user scripts with eval/new Function in the browser.
 */
export type IndicatorParameter = {
  key: string;
  label: string;
  type: "number" | "boolean" | "select";
  defaultValue: number | boolean | string;
  min?: number;
  max?: number;
  options?: string[];
};

export type IndicatorManifest = {
  id: string;
  name: string;
  description: string;
  version: string;
  author?: string;
  source: "builtin" | "imported" | "custom";
  language: "typescript" | "pine" | "external";
  parameters: IndicatorParameter[];
  outputs: Array<{ key: string; label: string; kind: "line" | "histogram" | "marker" }>;
  status: "draft" | "validated" | "active" | "disabled" | "error";
};

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type IndicatorOutput = {
  time: number;
  values: Record<string, number | null>;
};

export type IndicatorEngineAdapter = {
  validate(
    source: string,
    language: IndicatorManifest["language"],
  ): Promise<{ valid: boolean; errors: string[] }>;
  calculate(input: {
    manifest: IndicatorManifest;
    candles: Candle[];
    parameters: Record<string, number | boolean | string>;
  }): Promise<IndicatorOutput[]>;
};

/** Registry contract allows an implementation to be upgraded or replaced. */
export type IndicatorRegistry = {
  list(): Promise<IndicatorManifest[]>;
  register(manifest: IndicatorManifest): Promise<void>;
  setStatus(id: string, status: IndicatorManifest["status"]): Promise<void>;
  remove(id: string): Promise<void>;
};
