/**
 * NEXUS Knowledge Library contracts.
 * These are domain types only; file storage, OCR, embeddings and retrieval
 * require separately configured server-side providers.
 */
export type KnowledgeFileKind =
  | "pdf"
  | "docx"
  | "txt"
  | "md"
  | "csv"
  | "xlsx"
  | "image"
  | "other";
export type KnowledgeProcessingStatus = "uploaded" | "extracting" | "needs_ocr" | "indexing" | "ready" | "failed";

export type KnowledgeSource = {
  id: string;
  title: string;
  originalFileName: string;
  mimeType: string;
  kind: KnowledgeFileKind;
  sizeBytes: number;
  status: KnowledgeProcessingStatus;
  pageCount?: number;
  language?: string;
  checksum: string;
  createdAt: string;
  processedAt?: string;
  errorMessage?: string;
};

export type KnowledgePassage = {
  id: string;
  sourceId: string;
  text: string;
  pageNumber?: number;
  sectionTitle?: string;
  chunkIndex: number;
  embeddingRef?: string;
};

export type KnowledgeCitation = {
  sourceId: string;
  title: string;
  pageNumber?: number;
  passageId: string;
  excerpt: string;
};

export type KnowledgeSearchResult = {
  answerContext: string;
  citations: KnowledgeCitation[];
  confidence: "high" | "medium" | "low";
  missingEvidence: boolean;
};

export type KnowledgeIngestionAdapter = {
  supports(mimeType: string, extension: string): boolean;
  extract(input: { file: Blob; fileName: string; mimeType: string }): Promise<{
    text: string;
    pages?: Array<{ pageNumber: number; text: string }>;
    needsOcr?: boolean;
  }>;
};

export type KnowledgeRetrievalAdapter = {
  index(source: KnowledgeSource, passages: KnowledgePassage[]): Promise<void>;
  search(
    query: string,
    options?: { limit?: number; sourceIds?: string[] },
  ): Promise<KnowledgeSearchResult>;
  remove(sourceId: string): Promise<void>;
};
