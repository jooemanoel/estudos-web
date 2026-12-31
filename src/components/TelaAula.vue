<script setup>
// Uma aula em texto formatado (aula.md) com leitor por voz do navegador (Web Speech API), resumo opcional e próxima aula.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { rotuloItem } from "../nucleo/formatos.js";
import { textoDaAula } from "../services/conteudo.js";
import {
  alternar,
  aulaAtual,
  erroVoz,
  frases,
  indiceFrase,
  mudarVelocidade,
  preparar,
  pularFrases,
  suportado,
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
// Leitura por voz desativada por enquanto (componentes mantidos para futuros podcasts).
const LEITURA_POR_VOZ_ATIVA = false;
const ativa = computed(() => aulaAtual.value?.id === props.aula.id);
const aba = ref("texto"); // "texto" | "resumo"
let rolado = null;
const textos = ref({ texto: null, resumo: null });
const erros = ref({ texto: null, resumo: null });

watch(
  aba,
  async (qual) => {
    if (!qual || textos.value[qual] != null) return;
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
    if (!destino) return;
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
  if (!textos.value.texto) return;
  if (ativa.value) alternar();
  else preparar(props.aula, textos.value.texto, { tocar: true });
}
</script>

<template>
  <section ref="raiz">
    <p class="detalhe disciplina-aula">{{ disciplina }}</p>
    <h2 class="titulo-aula-tela">{{ rotuloItem(aula) }} · {{ aula.titulo }}</h2>

    <div v-if="LEITURA_POR_VOZ_ATIVA && suportado && textos.texto" ref="elPlayer" class="cartao-base player">
      <div class="controles">
        <button class="pular" :disabled="!ativa" aria-label="Frase anterior" @click="pularFrases(-1)">‹ Anterior</button>
        <button class="tocar" :aria-label="ativa && tocando ? 'Pausar leitura' : 'Ouvir aula'" @click="ouvir">
          {{ ativa && tocando ? "❚❚" : "▶" }}
        </button>
        <button class="pular" :disabled="!ativa" aria-label="Próxima frase" @click="pularFrases(1)">Próxima ›</button>
      </div>
      <div v-if="ativa && frases.length" class="tempos">
        <span>Trecho {{ Math.min(indiceFrase + 1, frases.length) }} de {{ frases.length }}</span>
        <span>Voz do aparelho</span>
      </div>
      <div class="velocidades" role="group" aria-label="Velocidade">
        <button v-for="v in VELOCIDADES" :key="v" :class="{ ativo: velocidade === v }" @click="mudarVelocidade(v)">
          {{ String(v).replace(".", ",") }}x
        </button>
      </div>
      <p v-if="ativa && erroVoz" class="detalhe" role="alert">{{ erroVoz }}</p>
    </div>

    <div v-if="aula.resumo" class="abas">
      <button :class="{ ativo: aba === 'texto' }" @click="aba = 'texto'">Aula</button>
      <button :class="{ ativo: aba === 'resumo' }" @click="aba = 'resumo'">Resumo</button>
    </div>

    <p v-if="erros[aba]" class="aviso erro">{{ erros[aba] }}</p>
    <p v-else-if="textos[aba] == null" class="detalhe">Carregando…</p>
    <div v-else class="cartao-base"><Resumo :markdown="textos[aba]" /></div>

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
