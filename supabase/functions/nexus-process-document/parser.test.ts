import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { strToU8, zipSync } from "fflate";
import { chunkText, extractDocument, sha256Hex } from "./parser.ts";

Deno.test("extrai TXT e preserva o conteúdo", async () => {
  const result = await extractDocument("guia.txt", "text/plain", new TextEncoder().encode("Suporte e resistência"));
  assertEquals(result.text, "Suporte e resistência");
  assertEquals(result.pageCount, null);
});

Deno.test("extrai texto dos parágrafos DOCX", async () => {
  const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Mercado</w:t></w:r></w:p><w:p><w:r><w:t>Financeiro</w:t></w:r></w:p></w:body></w:document>';
  const bytes = zipSync({ "word/document.xml": strToU8(xml) });
  const result = await extractDocument("livro.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes);
  assertEquals(result.text, "Mercado\nFinanceiro");
});

Deno.test("extrai valores de planilha XLSX", async () => {
  const workbook = '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Dados" sheetId="1" r:id="rId1"/></sheets></workbook>';
  const sheet = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Ativo</t></is></c><c r="B1"><v>42</v></c></row></sheetData></worksheet>';
  const bytes = zipSync({ "xl/workbook.xml": strToU8(workbook), "xl/worksheets/sheet1.xml": strToU8(sheet) });
  const result = await extractDocument("dados.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes);
  assertEquals(result.text, "Ativo\t42");
});

Deno.test("divide texto em blocos com sobreposição", () => {
  const chunks = chunkText("A".repeat(2600), 1200, 150);
  assertEquals(chunks.length, 3);
  assertEquals(chunks[0]?.length, 1200);
});

Deno.test("rejeita arquivo vazio e extensão incompatível", async () => {
  await Promise.all([
    extractDocument("vazio.txt", "text/plain", new Uint8Array()).then(() => { throw new Error("deveria falhar"); }, () => undefined),
    extractDocument("texto.pdf", "text/plain", new TextEncoder().encode("x")).then(() => { throw new Error("deveria falhar"); }, () => undefined),
  ]);
  assertThrows(() => chunkText("texto", 50, 10));
});

Deno.test("calcula hash SHA-256 estável", async () => {
  const hash = await sha256Hex(new TextEncoder().encode("abc"));
  assertEquals(hash, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
