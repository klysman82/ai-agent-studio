import { getDocument } from "npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs";

export type ExtractedDocument = {
  text: string;
  pageCount: number | null;
  pageTexts?: string[];
};

const MAX_PDF_PAGES = 300;
const MAX_EXTRACTED_CHARS = 8_000_000;

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function extractPdf(bytes: Uint8Array): Promise<ExtractedDocument> {
  const pdf = await getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true }).promise;
  try {
    if (pdf.numPages > MAX_PDF_PAGES) throw new Error(`PDF acima do limite de ${MAX_PDF_PAGES} páginas.`);
    const pageTexts: string[] = [];
    let totalChars = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const line = content.items.map((item) => "str" in item ? item.str : "").filter(Boolean).join(" ");
      totalChars += line.length;
      if (totalChars > MAX_EXTRACTED_CHARS) throw new Error("O texto extraído excede o limite de processamento.");
      pageTexts.push(line);
    }
    return { text: pageTexts.join("\n\n"), pageCount: pdf.numPages, pageTexts };
  } finally {
    await pdf.destroy();
  }
}

export async function extractDocument(
  filename: string,
  mimeType: string,
  bytes: Uint8Array,
): Promise<ExtractedDocument> {
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  let result: ExtractedDocument;
  if (["txt", "md", "csv"].includes(extension)) {
    const expectedMime = extension === "txt" ? "text/plain" : extension === "md" ? "text/markdown" : "text/csv";
    if (mimeType !== expectedMime) throw new Error("O tipo do arquivo não corresponde à extensão.");
    result = { text: decodeUtf8(bytes), pageCount: null };
  } else if (extension === "pdf" && mimeType === "application/pdf") {
    result = await extractPdf(bytes);
  } else {
    throw new Error("A extração está habilitada para PDF, TXT, Markdown e CSV. DOCX, XLSX e imagens ainda aguardam processadores específicos; OCR não está habilitado.");
  }
  const text = result.text.replace(/\u0000/g, "").trim();
  if (!text) throw new Error("Nenhum texto foi encontrado. PDFs digitalizados podem exigir OCR.");
  if (text.length > MAX_EXTRACTED_CHARS) throw new Error("O texto extraído excede o limite de processamento.");
  return { ...result, text };
}

export function chunkText(source: string, chunkSize = 1200, overlap = 150): string[] {
  if (chunkSize < 100 || overlap < 0 || overlap >= chunkSize) throw new Error("Parâmetros de divisão inválidos.");
  const text = source.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);
    if (end < text.length) {
      const boundary = Math.max(text.lastIndexOf("\n", end), text.lastIndexOf(". ", end), text.lastIndexOf(" ", end - 100));
      if (boundary > start + Math.floor(chunkSize * 0.6)) end = boundary + 1;
    }
    const part = text.slice(start, end).trim();
    if (part) chunks.push(part);
    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
