// Mescla do progresso local com o da estudos-api. JS puro, espelhado em estudos-mobile.
const maisNova = (a, b) => (!a ? b : !b ? a : (b.atualizadoEm ?? 0) > (a.atualizadoEm ?? 0) ? b : a);

export function mesclar(a, b) {
  const aulas = { ...(a?.aulas ?? {}) };
  for (const [id, p] of Object.entries(b?.aulas ?? {})) aulas[id] = maisNova(aulas[id], p);
  return { aulas, geral: maisNova(a?.geral ?? null, b?.geral ?? null) };
}

export function trazNovidade(a, b) {
  if (b?.geral && (b.geral.atualizadoEm ?? 0) > (a?.geral?.atualizadoEm ?? 0)) return true;
  return Object.entries(b?.aulas ?? {}).some(([id, p]) => (p.atualizadoEm ?? 0) > (a?.aulas?.[id]?.atualizadoEm ?? 0));
}

const CAMPOS_AULA = ["posicao", "total", "concluida", "paragrafo", "paragrafos", "frase", "frases", "modo", "atualizadoEm"];

function limparAula(p) {
  const limpa = {};
  for (const c of CAMPOS_AULA) if (p[c] != null) limpa[c] = p[c];
  return limpa;
}

export function paraEnvio(progresso, desde = 0) {
  const aulas = {};
  for (const [id, p] of Object.entries(progresso.aulas ?? {})) {
    if (p?.atualizadoEm > desde) aulas[id] = limparAula(p);
  }
  const geralEm = progresso.geralEm ?? 0;
  const curso = progresso.curso ?? progresso.concurso;
  const geral =
    geralEm > desde
      ? {
          atualizadoEm: geralEm,
          velocidade: progresso.velocidade ?? 1,
          ...(progresso.ultima ? { ultima: progresso.ultima } : {}),
          ...(curso ? { curso } : {}),
        }
      : null;
  return { aulas, geral };
}

export function temPendencias(progresso, desde = 0) {
  const { aulas, geral } = paraEnvio(progresso, desde);
  return geral != null || Object.keys(aulas).length > 0;
}

export function aplicarRecebido(progresso, recebido) {
  const cursoLocal = progresso.curso ?? progresso.concurso;
  const local = {
    aulas: progresso.aulas ?? {},
    geral: progresso.geralEm
      ? { atualizadoEm: progresso.geralEm, ultima: progresso.ultima, curso: cursoLocal, velocidade: progresso.velocidade }
      : null,
  };
  if (!trazNovidade(local, recebido)) return progresso;
  const { aulas, geral } = mesclar(local, recebido);
  const novo = { ...progresso, aulas };
  if (geral && geral !== local.geral) {
    novo.geralEm = geral.atualizadoEm;
    if (geral.ultima) novo.ultima = geral.ultima;
    if (geral.velocidade) novo.velocidade = geral.velocidade;
    const c = geral.curso ?? geral.concurso;
    if (c) {
      novo.curso = c;
      novo.concurso = c;
    }
  }
  return novo;
}
