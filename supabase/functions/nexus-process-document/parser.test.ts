import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";
import { strToU8, zipSync } from "npm:fflate@0.8.2";
import { chunkText, extractDocument, sha256Hex } from "./parser.ts";

Deno.test("extrai TXT e preserva o conteúdo", async () => {
  const result = await extractDocument("guia.txt", "text/plain", new TextEncoder().encode("Suporte e resistência"));
  assertEquals(result.text, "Suporte e resistência");
  assertEquals(result.pageCount, null);
});

Deno.test("extrai Markdown e CSV sem alterar os dados", async () => {
  const markdown = await extractDocument("guia.md", "text/markdown", new TextEncoder().encode("# Tendência"));
  const csv = await extractDocument("dados.csv", "text/csv", new TextEncoder().encode("ativo,preço\nEURUSD,1.08"));
  assertEquals(markdown.text, "# Tendência");
  assertEquals(csv.text, "ativo,preço\nEURUSD,1.08");
});

Deno.test("extrai texto DOCX de parágrafos e tabelas", async () => {
  const bytes = zipSync({
    "word/document.xml": strToU8(`<?xml version="1.0"?><w:document xmlns:w="urn:w"><w:body><w:p><w:r><w:t>Estratégia</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Suporte</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`),
  });
  const result = await extractDocument("estudo.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes);
  assertEquals(result.text.includes("Estratégia"), true);
  assertEquals(result.text.includes("Suporte"), true);
});

Deno.test("extrai valores de células XLSX usando shared strings e inline strings", async () => {
  const bytes = zipSync({
    "xl/workbook.xml": strToU8(`<workbook xmlns:r="urn:r"><sheets><sheet name="Cotações" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`),
    "xl/sharedStrings.xml": strToU8(`<sst><si><t>EURUSD</t></si></sst>`),
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1"><v>1.08</v></c><c r="C1" t="inlineStr"><is><t>Alta</t></is></c></row></sheetData></worksheet>`),
  });
  const result = await extractDocument("mercado.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes);
  assertEquals(result.text.includes("Cotações"), true);
  assertEquals(result.text.includes("EURUSD"), true);
  assertEquals(result.text.includes("1.08"), true);
  assertEquals(result.text.includes("Alta"), true);
});

Deno.test("rejeita tipo incompatível, vazio e formatos ainda não suportados", async () => {
  await assertRejects(() => extractDocument("vazio.txt", "text/plain", new Uint8Array()));
  await assertRejects(() => extractDocument("texto.pdf", "text/plain", new TextEncoder().encode("x")));
  await assertRejects(() => extractDocument("imagem.png", "image/png", new Uint8Array([1])));
  assertThrows(() => chunkText("texto", 50, 10));
});

Deno.test("calcula hash SHA-256 estável", async () => {
  const hash = await sha256Hex(new TextEncoder().encode("abc"));
  assertEquals(hash, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
