import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";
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

Deno.test("divide texto em blocos com sobreposição", () => {
  const chunks = chunkText("A".repeat(2600), 1200, 150);
  assertEquals(chunks.length, 3);
  assertEquals(chunks[0]?.length, 1200);
  assertEquals(chunks[1]?.length, 1200);
});

Deno.test("rejeita tipo incompatível, vazio e formatos ainda não suportados", async () => {
  await assertRejects(() => extractDocument("vazio.txt", "text/plain", new Uint8Array()));
  await assertRejects(() => extractDocument("texto.pdf", "text/plain", new TextEncoder().encode("x")));
  await assertRejects(() => extractDocument("arquivo.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", new Uint8Array([1])));
  assertThrows(() => chunkText("texto", 50, 10));
});

Deno.test("calcula hash SHA-256 estável", async () => {
  const hash = await sha256Hex(new TextEncoder().encode("abc"));
  assertEquals(hash, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
