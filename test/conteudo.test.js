import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogoValido, ehCertoErrado, extrairFrases, nomeTexto, prepararCatalogo, urlArquivo, urlCatalogo } from "../src/nucleo/conteudo.js";

test("catalogoValido e prepararCatalogo com aulas e questões", () => {
  const bruto = {
    curso: "conhecimentos",
    versao: "2026-12-30T00:00:00.000Z",
    formato: "multipla-escolha",
    numeracao: "simples",
    grupos: { 1: "Conhecimentos", "1.1": "Direito constitucional" },
    topicos: [{ id: "1", parentId: null, nivel: 1, ordem: 1, titulo: "CONHECIMENTOS" }],
    aulas: [
      {
        id: "1.1.1",
        item: "1.1.1",
        parte: null,
        titulo: "Princípios",
        itens: ["1.1.1"],
        modulo: "1",
        secao: "1.1",
        texto: "aulas/1.1.1/aula.md",
        textoHash: "abcdef123456",
        resumo: null,
        resumoHash: null,
      },
    ],
    questoes: [{ disciplina: "1.1", arquivo: "questoes/1.1.json", hash: "123456abcdef", total: 10, porTopico: { "1.1.1": 10 } }],
  };
  assert.equal(catalogoValido(bruto), true);
  assert.equal(catalogoValido({}), false);
  const cat = prepararCatalogo(bruto);
  assert.equal(cat.aulas[0].id, "conhecimentos/1.1.1");
  assert.equal(cat.aulas[0].rotulo, "Aula 1");
  assert.match(urlArquivo(cat.aulas[0], "texto"), /cursos\/conhecimentos\/aulas\/1\.1\.1\/aula\.md\?v=abcdef123456$/);
  assert.match(cat.questoes[0].url, /cursos\/conhecimentos\/questoes\/1\.1\.json\?v=123456abcdef$/);
  assert.equal(nomeTexto(cat.aulas[0], "texto"), "1.1.1.texto.abcdef123456.md");
  assert.match(urlCatalogo("conhecimentos"), /cursos\/conhecimentos\/catalogo\.json$/);
});

test("extrairFrases limpa markdown e separa frases", () => {
  const md = "# 1.1.1 Título\n\nPrimeiro parágrafo com **negrito** e [link](https://ex.com). Segunda frase!\n\n- Item um\n";
  const frases = extrairFrases(md);
  assert.ok(frases.length >= 3);
  assert.equal(frases[0], "1.1.1 Título");
  assert.ok(frases.some((f) => f.includes("Primeiro parágrafo com negrito e link.")));
});

test("ehCertoErrado identifica curso C/E e itens C/E dentro de múltipla escolha", () => {
  assert.equal(ehCertoErrado({ gabarito: "C" }, "certo-errado"), true);
  assert.equal(ehCertoErrado({ alternativas: ["Certo", "Errado"], gabarito: "A" }, "multipla-escolha"), true);
  assert.equal(ehCertoErrado({ alternativas: ["a", "b", "c"], gabarito: "A" }, "multipla-escolha"), false);
});
