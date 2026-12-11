import { unzipSync, strFromU8 } from "fflate";
import { getDocument } from "pdfjs-dist";

export type ExtractedDocument = { text: string; pageCount: number | null };

const MAX_PDF_PAGES = 300;
const MAX_EXTRACTED_CHARS = 8_000_000;
const XML_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function xmlDocument(source: string): Document {
  const parsed = new DOMParser().parseFromString(source, "application/xml");
  if (parsed.querySelector("parsererror")) throw new Error("O arquivo Office contém XML inválido.");
  return parsed;
}

function extractDocx(bytes: Uint8Array): ExtractedDocument {
  const files = unzipSync(bytes);
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("O DOCX não contém o documento principal.");
  const doc = xmlDocument(strFromU8(xml));
  const paragraphs = Array.from(doc.getElementsByTagNameNS(XML_NS, "p"));
  const text = paragraphs.map((paragraph) =>
    Array.from(paragraph.getElementsByTagNameNS(XML_NS, "t"))
      .map((node) => node.textContent ?? "").join("")
  ).filter(Boolean).join("\n");
  return { text, pageCount: null };
}

function extractXlsx(bytes: Uint8Array): ExtractedDocument {
  const files = unzipSync(bytes);
  const workbook = files["xl/workbook.xml"];
  const sheetPath = Object.keys(files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name)).sort()[0];
  if (!workbook || !sheetPath) throw new Error("A planilha XLSX não contém uma aba legível.");
  const sharedStrings = files["xl/sharedStrings.xml"]
    ? Array.from(xmlDocument(strFromU8(files["xl/sharedStrings.xml"])).getElementsByTagName("si"))
        .map((item) => Array.from(item.getElementsByTagName("t")).map((node) => node.textContent ?? "").join(""))
    : [];
  const sheet = xmlDocument(strFromU8(files[sheetPath]!));
  const rows = Array.from(sheet.getElementsByTagName("row"));
  const text = rows.map((row) => Array.from(row.getElementsByTagName("c")).map((cell) => {
    const type = cell.getAttribute("t");
    if (type === "inlineStr") return Array.from(cell.getElementsByTagName("t")).map((node) => node.textContent ?? "").join("");
    const value = cell.getElementsByTagName("v")[0]?.textContent ?? "";
    if (type === "s") return sharedStrings[Number(value)] ?? "";
    return value;
  }).join("\t")).join("\n");
  return { text, pageCount: null };
}

async function extractPdf(bytes: Uint8Array): Promise<ExtractedDocument> {
  const pdf = await getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true }).promise;
  try {
    if (pdf.numPages > MAX_PDF_PAGES) throw new Error(`PDF acima do limite de ${MAX_PDF_PAGES} páginas.`);
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const line = content.items.map((item) => "str" in item ? item.str : "").filter(Boolean).join(" ");
      pages.push(line);
      if (pages.join("\n").length > MAX_EXTRACTED_CHARS) throw new Error("O texto extraído excede o limite de processamento.");
    }
    return { text: pages.join("\n\n"), pageCount: pdf.numPages };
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
    if (!["text/plain", "text/markdown", "text/csv"].includes(mimeType)) throw new Error("O tipo do arquivo não corresponde à extensão.");
    result = { text: decodeUtf8(bytes), pageCount: null };
  } else if (extension === "docx" && mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    result = extractDocx(bytes);
  } else if (extension === "xlsx" && mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
    result = extractXlsx(bytes);
  } else if (extension === "pdf" && mimeType === "application/pdf") {
    result = await extractPdf(bytes);
  } else {
    throw new Error("Este formato ainda não possui extração de texto. Imagens exigem OCR, que ainda não está habilitado.");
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
