// Player de áudio HTML5 para aulas em podcast/áudio (com Media Session API e sincronia de progresso).
// Abrir uma aula sem dar play NÃO grava posição, preservando progresso de outro aparelho.
import { ref } from "vue";
import { atualizarAula, atualizarGeral, progresso } from "./useProgresso.js";

export const aulaAtual = ref(null);
export const tocando = ref(false);
export const carregando = ref(false);
export const posicao = ref(0);
export const duracao = ref(0);
export const velocidade = ref(progresso.value.velocidade ?? 1);
export const erroAudio = ref(null);

let elemento = null;
let ultimoSalvoEm = 0;
let pendenteSeek = null;

function garantirElemento() {
  if (elemento || typeof Audio === "undefined") return elemento;
  const el = new Audio();
  el.preload = "metadata";

  el.addEventListener("loadstart", () => {
    carregando.value = true;
    erroAudio.value = null;
  });

  el.addEventListener("loadedmetadata", () => {
    carregando.value = false;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      duracao.value = Math.floor(el.duration);
    }
    if (pendenteSeek != null && duracao.value > 0) {
      el.currentTime = Math.min(pendenteSeek, Math.max(0, duracao.value - 2));
      posicao.value = Math.floor(el.currentTime);
      pendenteSeek = null;
    }
    el.playbackRate = velocidade.value;
    atualizarMediaSession();
  });

  el.addEventListener("canplay", () => {
    carregando.value = false;
  });

  el.addEventListener("play", () => {
    tocando.value = true;
    erroAudio.value = null;
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
  });

  el.addEventListener("pause", () => {
    tocando.value = false;
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
    salvarPosicao(true);
  });

  el.addEventListener("timeupdate", () => {
    posicao.value = Math.floor(el.currentTime || 0);
    if (Number.isFinite(el.duration) && el.duration > 0) {
      duracao.value = Math.floor(el.duration);
    }
    const agora = Date.now();
    if (agora - ultimoSalvoEm >= 5000) salvarPosicao(false);
  });

  el.addEventListener("ended", () => {
    tocando.value = false;
    const total = duracao.value || Math.floor(el.duration || 0);
    posicao.value = total;
    salvarPosicao(true, true);
  });

  el.addEventListener("error", () => {
    carregando.value = false;
    tocando.value = false;
    erroAudio.value = "Não foi possível carregar o áudio. Verifique sua conexão e tente novamente.";
  });

  elemento = el;
  return elemento;
}

function salvarPosicao(forcar = false, concluiuAgora = false) {
  const a = aulaAtual.value;
  const total = duracao.value || a?.duracao || 0;
  if (!a || total <= 0) return;
  const pos = Math.max(0, Math.min(posicao.value, total));
  const concluida = concluiuAgora || pos / total >= 0.95;
  if (!forcar && !concluida && pos === 0) return;
  ultimoSalvoEm = Date.now();
  atualizarAula(a.id, {
    modo: "audio",
    posicao: pos,
    total,
    ...(concluida ? { concluida: true } : {}),
  });
}

function atualizarMediaSession() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const a = aulaAtual.value;
  if (!a) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: a.titulo,
      artist: a.curso || "Estudos",
    });
    navigator.mediaSession.setActionHandler("play", () => iniciar());
    navigator.mediaSession.setActionHandler("pause", () => pausar());
    navigator.mediaSession.setActionHandler("seekbackward", () => pularSegundos(-15));
    navigator.mediaSession.setActionHandler("seekforward", () => pularSegundos(15));
    navigator.mediaSession.setActionHandler("seekto", (d) => {
      if (d.seekTime != null) irParaTempo(d.seekTime);
    });
  } catch {
    // Alguns navegadores não aceitam todos os handlers.
  }
}

export function prepararAudio(aula, { tocar = false } = {}) {
  if (!aula?.urlAudio) return;
  const el = garantirElemento();
  if (!el) return;

  const mesma = aulaAtual.value?.id === aula.id;
  if (!mesma) {
    el.pause();
    aulaAtual.value = aula;
    erroAudio.value = null;
    const salvo = progresso.value.aulas[aula.id];
    const total = salvo?.total || aula.duracao || 0;
    const inicio = salvo?.modo === "audio" && salvo.posicao > 0 && (total === 0 || salvo.posicao < total - 3)
      ? salvo.posicao
      : 0;
    duracao.value = total;
    posicao.value = inicio;
    pendenteSeek = inicio > 0 ? inicio : null;
    el.src = aula.urlAudio;
    el.playbackRate = velocidade.value;
    el.load();
    atualizarMediaSession();
  }
  if (tocar) iniciar();
}

export function iniciar() {
  const el = garantirElemento();
  if (!el || !aulaAtual.value) return;
  if (duracao.value > 0 && posicao.value >= duracao.value - 1) {
    el.currentTime = 0;
    posicao.value = 0;
  }
  el.playbackRate = velocidade.value;
  el.play().catch(() => {
    tocando.value = false;
    erroAudio.value = "Toque novamente para iniciar a reprodução do áudio.";
  });
}

export function pausar() {
  if (elemento) elemento.pause();
  tocando.value = false;
}

export function parar() {
  if (elemento) {
    elemento.pause();
    elemento.removeAttribute("src");
    elemento.load();
  }
  tocando.value = false;
  carregando.value = false;
  aulaAtual.value = null;
  posicao.value = 0;
  duracao.value = 0;
  erroAudio.value = null;
}

export function alternar() {
  if (tocando.value) pausar();
  else iniciar();
}

export function irParaTempo(segundos) {
  const el = garantirElemento();
  const total = duracao.value || aulaAtual.value?.duracao || 0;
  const alvo = Math.max(0, total > 0 ? Math.min(segundos, total) : segundos);
  posicao.value = Math.floor(alvo);
  if (el && el.readyState >= 1) {
    el.currentTime = alvo;
  } else {
    pendenteSeek = alvo;
  }
  salvarPosicao(true);
}

export function pularSegundos(delta) {
  irParaTempo(posicao.value + delta);
}

export function mudarVelocidade(v) {
  velocidade.value = v;
  atualizarGeral({ velocidade: v });
  if (elemento) elemento.playbackRate = v;
}

export function aplicarVelocidade(v) {
  if (v && v !== velocidade.value) {
    velocidade.value = v;
    if (elemento) elemento.playbackRate = v;
  }
}
