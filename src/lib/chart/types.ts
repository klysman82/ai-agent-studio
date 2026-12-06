/**
 * Chart annotations use candle timestamps and prices, not screen pixels.
 * This keeps drawings stable when zooming, resizing or changing chart layout.
 */
export type ChartPoint = { time: number; price: number };

export type AnnotationKind =
  | "horizontal_line"
  | "trend_line"
  | "ray"
  | "channel"
  | "rectangle"
  | "support_zone"
  | "resistance_zone"
  | "fibonacci"
  | "text"
  | "bos"
  | "choch"
  | "mss"
  | "order_block"
  | "fair_value_gap"
  | "liquidity";

export type AnnotationOrigin = "manual" | "detected" | "imported";

export type ChartAnnotation = {
  id: string;
  chartId: string;
  symbol: string;
  timeframe: string;
  kind: AnnotationKind;
  points: ChartPoint[];
  label?: string;
  color?: string;
  visible: boolean;
  locked: boolean;
  origin: AnnotationOrigin;
  confidence?: number;
  createdAt: string;
  updatedAt: string;
};

export type AnnotationRepository = {
  list(chartId: string): Promise< ChartAnnotation[]>;
  save(annotation: ChartAnnotation): Promise<void>;
  remove(annotationId: string): Promise<void>;
  duplicate(annotationId: string): Promise<ChartAnnotation>;
};

/** Detection engines propose drawings; the user remains able to edit/accept them. */
export type StructureDetectionAdapter = {
  detect(input: {
    symbol: string;
    timeframe: string;
    candles: import("@/lib/indicators/types").Candle[];
  }): Promise<ChartAnnotation[]>;
};
