// Conteúdo unificado (repositório estudos-conteudo): endereços, preparo do catálogo e extração de frases para leitura por voz.
// JS puro, espelhado em estudos-mobile/src/nucleo/conteudo.js.

export const URL_CONTEUDO = "https://jooemanoel.github.io/estudos-conteudo/";

const baseComBarra = (base = URL_CONTEUDO) => (base.endsWith("/") ? base : `${base}/`);

const urlDoCurso = (curso, caminho, hash, base = URL_CONTEUDO) =>
  `${baseComBarra(base)}cursos/${curso}/${caminho}${hash ? `?v=${hash}` : ""}`;

export const urlAudio = (caminho, hash, base = URL_CONTEUDO) => {
  if (!caminho) return null;
  if (/^https?:\/\//i.test(caminho)) return caminho;
  return `${baseComBarra(base)}${caminho}${hash ? `?v=${hash}` : ""}`;
};

export const urlCatalogo = (curso, base = URL_CONTEUDO) => `${baseComBarra(base)}cursos/${curso}/catalogo.json`;
export const urlCursos = (base = URL_CONTEUDO) => `${baseComBarra(base)}cursos.json`;
export const urlQuestoesDisciplina = (curso, qInfo, base = URL_CONTEUDO) =>
  urlDoCurso(curso, qInfo.arquivo, qInfo.hash, base);

/** Confere o formato mínimo de um catálogo publicado. */
export function catalogoValido(c) {
  return !!c && typeof c.curso === "string" && Array.isArray(c.aulas) && Array.isArray(c.topicos);
}

/** Catálogo publicado → catálogo usado no app (ids com o curso e endereços prontos). */
export function prepararCatalogo(c, base = URL_CONTEUDO) {
  const curso = c.curso ?? c.concurso;
  const porSecao = {};
  const rotulo = (a) => {
    if (c.numeracao !== "simples" || a.tipo) return {};
    porSecao[a.secao] = (porSecao[a.secao] ?? 0) + 1;
    return { rotulo: `Aula ${porSecao[a.secao]}` };
  };
  return {
    ...c,
    concurso: curso, // alias para manter compatibilidade interna
    aulas: c.aulas.map((a) => ({
      ...a,
      ...rotulo(a),
      id: `${curso}/${a.id}`,
      idLocal: a.id,
      curso,
      concurso: curso,
      itens: a.itens?.length ? a.itens : [a.item],
      urlTexto: a.texto ? urlDoCurso(curso, a.texto, a.textoHash, base) : null,
      urlResumo: a.resumo ? urlDoCurso(curso, a.resumo, a.resumoHash, base) : null,
      urlAudio: a.audio ? urlAudio(a.audio, a.audioHash, base) : null,
    })),
    questoes: (c.questoes ?? []).map((q) => ({
      ...q,
      url: urlQuestoesDisciplina(curso, q, base),
    })),
  };
}

/** Endereço do texto (aula.md) ou do resumo (resumo.md). */
export const urlArquivo = (aula, tipo = "texto") => (tipo === "resumo" ? aula.urlResumo : aula.urlTexto);

/** Nome do arquivo de texto guardado no aparelho: muda quando o publicado muda. */
export function nomeTexto(aula, tipo = "texto") {
  const hash = tipo === "resumo" ? aula.resumoHash : aula.textoHash;
  return `${aula.idLocal}.${tipo}${hash ? `.${hash}` : ""}.md`;
}

/**
 * Converte Markdown de aula em uma lista de frases limpas para leitura em voz alta (Web Speech / expo-speech).
 * Remove sintaxe Markdown (títulos, negrito, itálico, links, separadores, cercas de código) preservando o texto.
 */
export function extrairFrases(markdown) {
  if (!markdown) return [];
  const limpo = markdown
    .replace(/```[\s\S]*?```/g, " Trecho de código. ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^---+$/gm, "")
    .replace(/\|/g, ", ");

  const frases = [];
  for (const bloco of limpo.split(/\r?\n\s*\r?\n+/)) {
    const texto = bloco.replace(/\s+/g, " ").trim();
    if (!texto) continue;
    // Quebra blocos longos em frases por pontuação final (mantendo abreviações comuns como "art.", "nº", "§").
    const partes = texto.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9(])/);
    for (const p of partes) {
      const f = p.trim();
      if (f) frases.push(f);
    }
  }
  return frases;
}

/** True se a questão deve ser exibida como Certo ou Errado (curso C/E ou item com alternativas ["Certo", "Errado"]). */
export function ehCertoErrado(questao, formatoCurso) {
  if (formatoCurso === "certo-errado" && !questao?.alternativas?.length) return true;
  return Array.isArray(questao?.alternativas) && questao.alternativas.join("|") === "Certo|Errado";
}
