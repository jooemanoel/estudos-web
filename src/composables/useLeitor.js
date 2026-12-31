// Leitor em voz alta (Web Speech API) para as aulas em Markdown.
// Lê frase a frase a partir do aula.md (sem MP3 e sem roteiro.txt).
// Abrir uma aula sem dar play NÃO grava posição, preservando progresso de outro aparelho.
import { ref } from "vue";
import { extrairFrases } from "../nucleo/conteudo.js";
import { atualizarAula, atualizarGeral, progresso } from "./useProgresso.js";

export const suportado = typeof window !== "undefined" && "speechSynthesis" in window;
export const aulaAtual = ref(null);
export const frases = ref([]);
export const indiceFrase = ref(0);
export const tocando = ref(false);
export const velocidade = ref(progresso.value.velocidade ?? 1);
export const erroVoz = ref(null);

let geracao = 0;

function escolherVozPt() {
  if (!suportado) return null;
  const vozes = window.speechSynthesis.getVoices();
  return vozes.find((v) => /^pt[-_]BR/i.test(v.lang)) ?? vozes.find((v) => /^pt/i.test(v.lang)) ?? null;
}

function salvarPosicao(indice, concluida = false) {
  const a = aulaAtual.value;
  if (!a || !frases.value.length) return;
  atualizarAula(a.id, {
    frase: indice,
    frases: frases.value.length,
    modo: "voz",
    ...(concluida ? { concluida: true } : {}),
  });
}

function falarAtual(tokenGeracao) {
  if (!suportado || tokenGeracao !== geracao || !tocando.value) return;
  const lista = frases.value;
  const i = indiceFrase.value;
  if (i >= lista.length) {
    tocando.value = false;
    salvarPosicao(lista.length, true);
    return;
  }

  const fala = new SpeechSynthesisUtterance(lista[i]);
  fala.lang = "pt-BR";
  fala.rate = velocidade.value;
  const voz = escolherVozPt();
  if (voz) fala.voice = voz;

  fala.onend = () => {
    if (tokenGeracao !== geracao || !tocando.value) return;
    indiceFrase.value = i + 1;
    salvarPosicao(indiceFrase.value, indiceFrase.value >= lista.length);
    falarAtual(tokenGeracao);
  };
  fala.onerror = (e) => {
    if (tokenGeracao !== geracao) return;
    if (e.error === "canceled" || e.error === "interrupted") return;
    tocando.value = false;
    erroVoz.value = "Não foi possível ler em voz alta neste navegador.";
  };

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(fala);
}

export function preparar(aula, markdown, { tocar = false } = {}) {
  const lista = extrairFrases(markdown);
  const mesma = aulaAtual.value?.id === aula.id;
  if (!mesma) {
    parar();
    aulaAtual.value = aula;
    frases.value = lista;
    const salvo = progresso.value.aulas[aula.id]?.frase ?? 0;
    indiceFrase.value = salvo >= lista.length ? 0 : salvo;
    erroVoz.value = null;
  } else if (lista.length && !frases.value.length) {
    frases.value = lista;
  }
  if (tocar) iniciar();
}

export function iniciar() {
  if (!suportado) {
    erroVoz.value = "Seu navegador não oferece leitura em voz alta.";
    return;
  }
  if (!frases.value.length) return;
  if (indiceFrase.value >= frases.value.length) indiceFrase.value = 0;
  erroVoz.value = null;
  tocando.value = true;
  salvarPosicao(indiceFrase.value);
  falarAtual(++geracao);
}

export function pausar() {
  geracao++;
  tocando.value = false;
  if (suportado) window.speechSynthesis.cancel();
}

export function parar() {
  pausar();
  aulaAtual.value = null;
  frases.value = [];
  indiceFrase.value = 0;
}

export function alternar() {
  if (tocando.value) pausar();
  else iniciar();
}

export function irParaFrase(i) {
  const limite = Math.max(0, frases.value.length - 1);
  indiceFrase.value = Math.max(0, Math.min(i, limite));
  salvarPosicao(indiceFrase.value);
  if (tocando.value) falarAtual(++geracao);
}

export function pularFrases(delta) {
  irParaFrase(indiceFrase.value + delta);
}

export function mudarVelocidade(v) {
  velocidade.value = v;
  atualizarGeral({ velocidade: v });
  if (tocando.value) falarAtual(++geracao);
}

export function aplicarVelocidade(v) {
  if (v && v !== velocidade.value) velocidade.value = v;
}
