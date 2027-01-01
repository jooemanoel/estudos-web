<script setup>
// Uma aula em texto formatado (aula.md) e/ou áudio (podcast), com resumo opcional e próxima aula.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { formatarBytes, formatarTempo, rotuloItem } from "../nucleo/formatos.js";
import { textoDaAula } from "../services/conteudo.js";
import {
  alternar,
  aulaAtual,
  carregando,
  duracao,
  erroAudio,
  irParaTempo,
  mudarVelocidade,
  posicao,
  prepararAudio,
  pularSegundos,
  tocando,
  velocidade,
} from "../composables/useLeitor.js";
import Resumo from "./Resumo.vue";

const props = defineProps({
  aula: { type: Object, required: true },
  disciplina: { type: String, default: "" },
  p: { type: Object, default: null },
  proxima: { type: Object, default: null },
  destino: { type: Object, default: null },
});
const emit = defineEmits(["concluida", "proxima", "player-visivel"]);

const VELOCIDADES = [0.8, 1, 1.25, 1.5, 1.75, 2];
const ativa = computed(() => aulaAtual.value?.id === props.aula.id);
const temTexto = computed(() => !!props.aula.urlTexto);
const temResumo = computed(() => !!props.aula.urlResumo);
const temAudio = computed(() => !!props.aula.urlAudio);

const aba = ref(props.aula.urlTexto ? "texto" : props.aula.urlResumo ? "resumo" : null);
let rolado = null;
const textos = ref({ texto: null, resumo: null });
const erros = ref({ texto: null, resumo: null });

const posExibida = computed(() => {
  if (ativa.value) return posicao.value;
  if (props.p?.modo === "audio" && props.p.posicao > 0) return props.p.posicao;
  return 0;
});

const durExibida = computed(() => {
  if (ativa.value && duracao.value > 0) return duracao.value;
  return props.p?.total || props.aula.duracao || 0;
});

watch(
  aba,
  async (qual) => {
    if (!qual || textos.value[qual] != null) return;
    if (qual === "texto" && !temTexto.value) return;
    if (qual === "resumo" && !temResumo.value) return;
    try {
      textos.value[qual] = await textoDaAula(props.aula, qual);
    } catch (erro) {
      erros.value[qual] = erro.message;
    }
  },
  { immediate: true }
);

const raiz = ref(null);
watch(
  () => [props.destino, props.destino && textos.value.texto],
  async ([destino, texto]) => {
    raiz.value?.querySelector(".destacado")?.classList.remove("destacado");
    if (!destino || !temTexto.value) return;
    aba.value = "texto";
    if (texto == null || rolado === destino) return;
    rolado = destino;
    await nextTick();
    const el = raiz.value?.querySelector(`[data-bloco="${destino.bloco}"]`);
    if (!el) return;
    el.classList.add("destacado");
    el.scrollIntoView({ block: "start" });
  },
  { immediate: true, flush: "post" }
);

const elPlayer = ref(null);
const playerNaVista = ref(true);
let observador = null;
onMounted(() => {
  if (!elPlayer.value) return;
  observador = new IntersectionObserver(([e]) => (playerNaVista.value = e.isIntersecting), { rootMargin: "-56px 0px -120px 0px" });
  observador.observe(elPlayer.value);
});
onUnmounted(() => observador?.disconnect());
watch(
  () => ativa.value && playerNaVista.value,
  (v) => emit("player-visivel", v),
  { immediate: true }
);

function ouvir() {
  if (!temAudio.value) return;
  if (ativa.value) alternar();
  else prepararAudio(props.aula, { tocar: true });
}

function aoBuscarTempo(ev) {
  const seg = Number(ev.target.value);
  if (!ativa.value) prepararAudio(props.aula, { tocar: false });
  irParaTempo(seg);
}
</script>

<template>
  <section ref="raiz">
    <p class="detalhe disciplina-aula">{{ disciplina }}</p>
    <h2 class="titulo-aula-tela">{{ rotuloItem(aula) }} · {{ aula.titulo }}</h2>
    <p v-if="aula.descricao" class="detalhe" style="margin: 0 0 12px">{{ aula.descricao }}</p>

    <div v-if="temAudio" ref="elPlayer" class="cartao-base player">
      <div class="tempos">
        <span>{{ formatarTempo(posExibida) }}</span>
        <span>
          <template v-if="durExibida">{{ formatarTempo(durExibida) }}</template>
          <template v-if="aula.audioBytes"> · {{ formatarBytes(aula.audioBytes) }}</template>
        </span>
      </div>
      <input
        type="range"
        min="0"
        :max="durExibida || 100"
        :value="posExibida"
        :disabled="!durExibida"
        aria-label="Posição do áudio"
        @input="aoBuscarTempo"
      />
      <div class="controles">
        <button class="pular" :disabled="!ativa" aria-label="Voltar 15 segundos" @click="pularSegundos(-15)">−15s</button>
        <button class="tocar" :aria-label="ativa && tocando ? 'Pausar áudio' : 'Ouvir áudio'" @click="ouvir">
          {{ ativa && carregando ? "…" : ativa && tocando ? "❚❚" : "▶" }}
        </button>
        <button class="pular" :disabled="!ativa" aria-label="Avançar 15 segundos" @click="pularSegundos(15)">+15s</button>
      </div>
      <div class="velocidades" role="group" aria-label="Velocidade">
        <button v-for="v in VELOCIDADES" :key="v" :class="{ ativo: velocidade === v }" @click="mudarVelocidade(v)">
          {{ String(v).replace(".", ",") }}x
        </button>
      </div>
      <p v-if="ativa && erroAudio" class="detalhe" role="alert" style="margin-top: 10px">{{ erroAudio }}</p>
    </div>

    <div v-if="temTexto && temResumo" class="abas">
      <button :class="{ ativo: aba === 'texto' }" @click="aba = 'texto'">Aula</button>
      <button :class="{ ativo: aba === 'resumo' }" @click="aba = 'resumo'">Resumo</button>
    </div>

    <template v-if="aba">
      <p v-if="erros[aba]" class="aviso erro">{{ erros[aba] }}</p>
      <p v-else-if="textos[aba] == null" class="detalhe">Carregando…</p>
      <div v-else class="conteudo-aula"><Resumo :markdown="textos[aba]" /></div>
    </template>

    <div class="acoes-aula">
      <button v-if="!p?.concluida" class="botao-secundario" @click="emit('concluida', true)">Marcar como concluída</button>
      <button v-else class="botao-secundario" @click="emit('concluida', false)">Concluída ✓ · desfazer</button>
    </div>

    <button v-if="proxima" class="cartao-base proxima-aula" @click="emit('proxima')">
      <span class="rotulo">Próxima aula</span>
      <span class="titulo-proxima">{{ rotuloItem(proxima) }} · {{ proxima.titulo }}</span>
      <span class="seta" aria-hidden="true">›</span>
    </button>
  </section>
</template>
