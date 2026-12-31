// Conta única (contas-api) e sincronização unificada (estudos-api).
import { precisaRenovar, renovarToken, token as tokenAtual } from "../composables/useConta.js";

const CONTAS_URL = import.meta.env.VITE_CONTAS_URL || "https://contas-api-jooemanoel.vercel.app";
const API_URL = import.meta.env.VITE_API_URL || "https://estudos-api-snowy.vercel.app";

const TEMPO_LIMITE_MS = 15000;

export class ErroApi extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status; // 0 = sem conexão
  }
}

/** 0 -> "A", 1 -> "B", ... */
export const letra = (indice) => String.fromCharCode(65 + indice);

async function enviarJson(url, corpo, token) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  let resposta;
  try {
    resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
      signal: controle.signal,
    });
  } catch {
    throw new ErroApi(0, "Sem conexão com o servidor. Verifique a internet.");
  } finally {
    clearTimeout(temporizador);
  }
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) throw new ErroApi(resposta.status, dados?.erro || `Erro inesperado (HTTP ${resposta.status})`);
  return dados;
}

export const entrar = (nome, senha) => enviarJson(`${CONTAS_URL}/auth/login`, { nome, senha });
export const cadastrar = (nome, senha) => enviarJson(`${CONTAS_URL}/auth/cadastro`, { nome, senha });

let ultimaRenovacao = 0;
function renovarSePreciso(usado) {
  if (!precisaRenovar() || Date.now() - ultimaRenovacao < 60 * 60_000) return;
  ultimaRenovacao = Date.now();
  enviarJson(`${CONTAS_URL}/auth/renovar`, {}, usado)
    .then((r) => r?.token && tokenAtual.value === usado && renovarToken(r.token))
    .catch(() => {});
}

/** POST /progresso { aulas, geral } -> { aulas, geral } */
export async function sincronizarProgresso(corpo, token) {
  const dados = await enviarJson(`${API_URL}/progresso`, corpo, token);
  if (token === tokenAtual.value) renovarSePreciso(token);
  return dados;
}

/** POST /historico/:curso { lote } -> { questoes, zeradoEm } */
export async function enviarHistorico(cursoId, corpo, token) {
  const dados = await enviarJson(`${API_URL}/historico/${encodeURIComponent(cursoId)}`, corpo, token);
  if (token === tokenAtual.value) renovarSePreciso(token);
  return dados;
}
