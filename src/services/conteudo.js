// Conteúdo unificado lido do GitHub Pages do estudos-conteudo.
// Guarda a última lista de cursos, catálogos e questões no localStorage para abrir sem internet.
import { catalogoValido, prepararCatalogo, URL_CONTEUDO, urlArquivo, urlCatalogo, urlCursos } from "../nucleo/conteudo.js";
import { gravarLocal, lerLocal } from "./armazenamento.js";

const BASE = import.meta.env.VITE_CONTEUDO_URL || URL_CONTEUDO;

async function buscar(url, tipo = "json") {
  const resposta = await fetch(url, { cache: "no-cache" });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return tipo === "json" ? resposta.json() : resposta.text();
}

export const cursosLocal = () => lerLocal("cursos")?.cursos ?? [];

export async function atualizarCursos() {
  const dados = await buscar(urlCursos(BASE));
  if (!Array.isArray(dados?.cursos)) throw new Error("A lista de cursos recebida é inválida.");
  gravarLocal("cursos", dados);
  return dados.cursos;
}

export function catalogoLocal(curso) {
  const salvo = lerLocal(`catalogo:${curso}`);
  return catalogoValido(salvo) ? prepararCatalogo(salvo, BASE) : null;
}

export async function atualizarCatalogo(curso) {
  let catalogo;
  try {
    catalogo = await buscar(urlCatalogo(curso, BASE));
  } catch (erro) {
    throw new Error(`Não consegui buscar o catálogo (${erro?.message || erro}).`);
  }
  if (!catalogoValido(catalogo) || catalogo.curso !== curso) throw new Error("O catálogo recebido é inválido.");
  gravarLocal(`catalogo:${curso}`, catalogo);
  return prepararCatalogo(catalogo, BASE);
}

/** Texto formatado (aula.md) ou resumo (resumo.md). */
export async function textoDaAula(aula, tipo = "texto") {
  const url = urlArquivo(aula, tipo);
  if (!url) throw new Error(`Esta aula não tem ${tipo}.`);
  try {
    return await buscar(url, "texto");
  } catch (erro) {
    throw new Error(`Não consegui baixar o ${tipo === "resumo" ? "resumo" : "texto"} da aula (${erro?.message || erro}).`);
  }
}

/** Carrega todas as questões de um curso (usa cache local por disciplina + hash). */
export async function carregarQuestoesCurso(catalogo) {
  if (!catalogo?.questoes?.length) return [];
  const listas = await Promise.all(
    catalogo.questoes.map(async (qInfo) => {
      const chave = `questoes:${catalogo.curso}:${qInfo.disciplina}`;
      const salvo = lerLocal(chave);
      if (salvo?.hash === qInfo.hash && Array.isArray(salvo.itens)) return salvo.itens;
      try {
        const itens = await buscar(qInfo.url, "json");
        gravarLocal(chave, { hash: qInfo.hash, itens });
        return itens;
      } catch (erro) {
        if (Array.isArray(salvo?.itens)) return salvo.itens;
        throw erro;
      }
    })
  );
  return listas.flat();
}
