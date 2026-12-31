import assert from "node:assert/strict";
import { test } from "node:test";
import { avancar, criarSessao, encerrar, irPara, ordenarParaEstudo, primeiraEmBranco, puladas, responderNaSessao, resumoDaSessao, voltar } from "../src/nucleo/sessao.js";

const questoes = [
  { id: "a", gabarito: "C" },
  { id: "b", gabarito: "E" },
  { id: "c", gabarito: "C" },
];

test("responder conta uma vez só, mesmo voltando à questão", () => {
  let s = responderNaSessao(criarSessao(null, questoes), "C");
  s = voltar(avancar(s));
  assert.equal(s.indice, 0);
  assert.equal(responderNaSessao(s, "E"), s); // nada muda: quem chama sabe que não deve gravar
  assert.deepEqual(resumoDaSessao(s), { acertos: 1, erros: 0, emBranco: 2 });
});

test("pular deixa em branco, e a última leva ao resultado", () => {
  let s = avancar(criarSessao(null, questoes)); // pula "a"
  s = avancar(responderNaSessao(s, "C")); // erra "b"
  s = avancar(s); // pula "c"
  assert.equal(s.encerrada, true);
  assert.equal(s.indice, 2);
  assert.deepEqual(resumoDaSessao(s), { acertos: 0, erros: 1, emBranco: 2 });
  assert.deepEqual([...puladas(s)], ["a", "c"]);
  assert.equal(primeiraEmBranco(s), 0);
});

test("do resultado, anterior volta à questão em que estava", () => {
  const s = voltar(encerrar(irPara(criarSessao(null, questoes), 1)));
  assert.equal(s.encerrada, false);
  assert.equal(s.indice, 1);
});

test("a posição não sai da lista", () => {
  const s = criarSessao(null, questoes);
  assert.equal(voltar(s).indice, 0);
  assert.equal(irPara(s, 99).indice, 2);
});

test("questão ainda não vista não conta como pulada", () => {
  // Saltou de "a" para "c" pela lista de questões: "b" não chegou a aparecer.
  assert.deepEqual([...puladas(irPara(criarSessao(null, questoes), 2))], ["a", "c"]);
});

test("o histórico de antes da sessão não muda com as respostas", () => {
  const historico = { a: { vezes: 2, acertos: 1 } };
  const s = responderNaSessao(criarSessao(null, questoes, historico), "C");
  assert.deepEqual(s.antes, { a: { vezes: 2, acertos: 1 } });
});

test("as puladas abrem a sessão seguinte; depois, as nunca respondidas", () => {
  const ids = ordenarParaEstudo(questoes, { a: { vezes: 3 }, b: { vezes: 1 } }, new Set(["a"])).map((q) => q.id);
  assert.deepEqual(ids, ["a", "c", "b"]);
});
