import assert from "node:assert/strict";
import { test } from "node:test";
import { buscar, consultaValida, indexar, trecho } from "../src/nucleo/buscaQuestoes.js";
import { tituloLegivel } from "../src/nucleo/titulos.js";

const indice = indexar(
  [
    { id: "1", topicoId: "t1", enunciado: "Nos termos da Lei nº 8.112/1990, é dever do servidor…", comentario: "segredo", alternativas: [] },
    { id: "2", topicoId: "t2", enunciado: "Os atos administrativos têm presunção de legitimidade.", alternativas: ["Certo", "Errado"] },
    { id: "3", topicoId: "t2", enunciado: "O contrato pode ser prorrogado.", textoBase: "Um órgão firmou contrato.", alternativas: ["até 5 anos", "até 10 anos"] },
  ],
  (t) => (t === "t1" ? "Agentes públicos" : "Licitações")
);
const ids = (consulta) => buscar(indice, consulta).itens.map((i) => i.questao.id);

test("ignora acentos e maiúsculas e começa pelo início da palavra", () => {
  assert.deepEqual(ids("PRESUNCAO"), ["2"]);
  assert.deepEqual(ids("ato"), ["2"]); // não acha "contrato"
});
test("número com ou sem ponto de milhar, sem pedaço de número", () => {
  assert.deepEqual(ids("8112"), ["1"]);
  assert.deepEqual(ids("lei 8.112"), ["1"]); // palavras soltas: no texto há "nº" no meio
  assert.deepEqual(ids("811"), []);
  assert.deepEqual(ids("5"), ["3"]);
});
test("procura nas alternativas, no texto de apoio e no tópico, mas não no comentário", () => {
  assert.deepEqual(ids("10 anos"), ["3"]);
  assert.deepEqual(ids("órgão firmou"), ["3"]);
  assert.deepEqual(ids("licitações"), ["2", "3"]);
  assert.deepEqual(ids("segredo"), []);
});
test("sem a expressão inteira, procura as palavras soltas", () => {
  const r = buscar(indice, "legitimidade atos");
  assert.equal(r.separadas, true);
  assert.deepEqual(r.itens.map((i) => i.questao.id), ["2"]);
});
test("consulta curta ou só com pontuação não busca", () => {
  assert.equal(consultaValida("a"), false);
  assert.equal(consultaValida("(*"), false);
  assert.deepEqual(ids("(*"), []);
});
test("trecho longo é cortado em volta da ocorrência marcada", () => {
  const texto = `${"palavra ".repeat(60)}Licitação ${"outra ".repeat(60)}`;
  const partes = trecho(texto, buscar(indice, "licitacao").termos);
  assert.deepEqual(partes.find((p) => p[1]), ["Licitação", true]);
  assert.ok(partes.map((p) => p[0]).join("").length < 220);
});
test("títulos do edital ficam legíveis", () => {
  assert.equal(tituloLegivel("LEGISLAÇÃO FEDERAL DO SUS"), "Legislação Federal do SUS");
  assert.equal(tituloLegivel("PRIMEIRO ANO"), "Primeiro ano");
});
