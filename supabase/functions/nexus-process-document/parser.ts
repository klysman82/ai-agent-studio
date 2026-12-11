import { getDocument } from "npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs";
import { unzipSync } from "npm:fflate@0.8.2";
import { XMLParser } from "npm:fast-xml-parser@5.2.5";

export type ExtractedDocument = {
  text: string;
  pageCount: number | null;
  pageTexts?: string[];
};

const MAX_PDF_PAGES = 300;
const MAX_EXTRACTED_CHARS = 300_000;
const MAX_ZIP_ENTRIES = 1_000;
const MAX_ZIP_EXPANDED_BYTES = 50 * 1024 * 1024;
const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  processEntities: true,
  allowBooleanAttributes: false,
});

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function textLeaves(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(textLeaves);
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== "@_")
      .flatMap(([, child]) => textLeaves(child));
  }
  return [];
}

/** Reject oversized ZIP central directories before expanding any archive. */
function validateZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const min = Math.max(0, bytes.length - 65_557);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= min; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error("Arquivo Office inválido ou ZIP incompleto.");
  const count = view.getUint16(eocd + 10, true);
  const directorySize = view.getUint32(eocd + 12, true);
  let cursor = view.getUint32(eocd + 16, true);
  if (count > MAX_ZIP_ENTRIES || cursor + directorySize > bytes.length) {
    throw new Error("Arquivo Office excede os limites de segurança.");
  }
  let expandedBytes = 0;
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Estrutura ZIP inválida.");
    }
    const flags = view.getUint16(cursor + 8, true);
    const uncompressed = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    if (flags & 1) throw new Error("Arquivos Office criptografados não são aceitos.");
    expandedBytes += uncompressed;
    if (expandedBytes > MAX_ZIP_EXPANDED_BYTES) throw new Error("Arquivo Office compactado excede o limite de expansão.");
    cursor += 46 + nameLength + extraLength + commentLength;
  }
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

function extractDocx(files: Record<string, Uint8Array>): string {
  const documentXml = files["word/document.xml"];
  if (!documentXml) throw new Error("O DOCX não contém o documento principal.");
  const parsed = xml.parse(decodeUtf8(documentXml));
  const collectParagraphs = (node: unknown): string[] => {
    if (Array.isArray(node)) return node.flatMap(collectParagraphs);
    if (!node || typeof node !== "object") return [];
    const record = node as Record<string, unknown>;
    const current = asArray(record["w:p"]).map((paragraph) => textLeaves(paragraph).join(""));
    const nested = Object.entries(record)
      .filter(([key]) => key !== "w:p")
      .flatMap(([, child]) => collectParagraphs(child));
    return [...current, ...nested];
  };
  const paragraphs = collectParagraphs(parsed?.["w:document"]?.["w:body"]);
  return paragraphs.join("\n") || textLeaves(parsed?.["w:document"]?.["w:body"]).join(" ");
}

function extractXlsx(files: Record<string, Uint8Array>): string {
  const workbookBytes = files["xl/workbook.xml"];
  const relsBytes = files["xl/_rels/workbook.xml.rels"];
  if (!workbookBytes || !relsBytes) throw new Error("O XLSX não contém a estrutura de planilha esperada.");
  const workbook = xml.parse(decodeUtf8(workbookBytes));
  const relationships = xml.parse(decodeUtf8(relsBytes));
  const relMap = new Map<string, string>();
  for (const rel of asArray(relationships?.Relationships?.Relationship)) {
    const target = String(rel?.["@_Target"] ?? "");
    if (rel?.["@_Id"] && target) {
      const normalized = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
      relMap.set(String(rel["@_Id"]), normalized.replace(/^xl\/\.\.\//, ""));
    }
  }
  const sharedBytes = files["xl/sharedStrings.xml"];
  const sharedParsed = sharedBytes ? xml.parse(decodeUtf8(sharedBytes)) : null;
  const sharedStrings = asArray(sharedParsed?.sst?.si).map((item) => textLeaves(item).join(""));
  const sheetNames: string[] = [];
  for (const sheet of asArray(workbook?.workbook?.sheets?.sheet)) {
    const path = relMap.get(String(sheet?.["@_r:id"] ?? ""));
    if (!path || !files[path]) continue;
    const parsed = xml.parse(decodeUtf8(files[path]));
    const rows = asArray(parsed?.worksheet?.sheetData?.row);
    const rowTexts = rows.map((row) => asArray(row?.c).map((cell) => {
      const value = cell?.v === undefined ? "" : String(cell.v);
      if (cell?.["@_t"] === "s") return sharedStrings[Number(value)] ?? "";
      if (cell?.["@_t"] === "inlineStr") return textLeaves(cell?.is).join("");
      return value;
    }).filter(Boolean).join(" | "));
    sheetNames.push(`## ${String(sheet?.["@_name"] ?? "Planilha")}\n${rowTexts.join("\n")}`);
  }
  return sheetNames.join("\n\n");
}

function extractOffice(bytes: Uint8Array, extension: "docx" | "xlsx"): string {
  validateZip(bytes);
  const files = unzipSync(bytes);
  const expanded = Object.values(files).reduce((total, file) => total + file.byteLength, 0);
  if (expanded > MAX_ZIP_EXPANDED_BYTES) throw new Error("Arquivo Office excede o limite de expansão.");
  return extension === "docx" ? extractDocx(files) : extractXlsx(files);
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
  } else if (extension === "docx" && mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    result = { text: extractOffice(bytes, "docx"), pageCount: null };
  } else if (extension === "xlsx" && mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
    result = { text: extractOffice(bytes, "xlsx"), pageCount: null };
  } else {
    throw new Error("Formato não suportado para extração. São aceitos PDF com texto, DOCX, XLSX, TXT, Markdown e CSV. OCR de imagens e PDFs digitalizados ainda não está habilitado.");
  }
  const text = result.text.replace(/\u0000/g, "").trim();
  if (!text) throw new Error("Nenhum texto foi encontrado. PDFs digitalizados e imagens podem exigir OCR.");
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
