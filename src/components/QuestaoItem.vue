<script setup>
import { computed, ref, watch } from "vue";
import { letra } from "../services/api.js";
import { ehCertoErrado } from "../nucleo/conteudo.js";

const props = defineProps({
  questao: { type: Object, required: true },
  formatoCurso: { type: String, default: "multipla-escolha" },
  topico: { type: Object, default: null },
  historico: { type: Object, default: null },
  respostaDada: { type: String, default: null },
  bloqueada: { type: Boolean, default: false },
});

const emit = defineEmits(["responder"]);

const topicoExpandido = ref(false);
watch(() => props.questao.id, () => {
  topicoExpandido.value = false;
});

const modoCE = computed(() => ehCertoErrado(props.questao, props.formatoCurso));
// Em curso de múltipla escolha, itens C/E usam gabarito "A" (Certo) e "B" (Errado).
const valorCerto = computed(() => (props.questao.alternativas?.length ? "A" : "C"));
const valorErrado = computed(() => (props.questao.alternativas?.length ? "B" : "E"));

const avisoJaRespondida = computed(() => {
  const h = props.historico;
  if (!h?.vezes) return "";
  const vezes = h.vezes === 1 ? "1 vez" : `${h.vezes} vezes`;
  const acertos = h.acertos === 1 ? "1 acerto" : `${h.acertos} acertos`;
  const data = h.ultima ? `, em ${new Date(h.ultima).toLocaleDateString("pt-BR")}` : "";
  return `Respondida ${vezes} (${acertos}${data}).`;
});

function classesDaOpcao(valor) {
  return {
    escolhida: props.respostaDada === valor,
    correta: props.bloqueada && valor === props.questao.gabarito,
    incorreta: props.bloqueada && props.respostaDada === valor && valor !== props.questao.gabarito,
  };
}
</script>

<template>
  <article class="questao">
    <button
      v-if="topico"
      type="button"
      class="topico-btn"
      :class="{ expandido: topicoExpandido }"
      :aria-expanded="topicoExpandido"
      @click="topicoExpandido = !topicoExpandido"
    >
      <span v-if="topico.disciplina">{{ topico.disciplina }} › </span>
      <strong>{{ topico.id }}</strong> {{ topico.titulo }}
    </button>

    <p v-if="avisoJaRespondida" class="ja-respondida">{{ avisoJaRespondida }}</p>

    <blockquote v-if="questao.textoBase" class="texto-base">{{ questao.textoBase }}</blockquote>
    <pre v-if="questao.codigo" class="codigo"><code>{{ questao.codigo }}</code></pre>
    <p class="enunciado">{{ questao.enunciado }}</p>

    <div v-if="modoCE" class="certo-errado">
      <button
        type="button"
        class="opcao certo"
        :class="classesDaOpcao(valorCerto)"
        :disabled="bloqueada"
        @click="emit('responder', valorCerto)"
      >
        Certo <kbd>C</kbd>
      </button>
      <button
        type="button"
        class="opcao errado"
        :class="classesDaOpcao(valorErrado)"
        :disabled="bloqueada"
        @click="emit('responder', valorErrado)"
      >
        Errado <kbd>E</kbd>
      </button>
    </div>

    <ol v-else class="alternativas">
      <li v-for="(texto, i) in questao.alternativas" :key="i">
        <button
          type="button"
          class="alternativa"
          :class="classesDaOpcao(letra(i))"
          :disabled="bloqueada"
          :aria-label="`Alternativa ${letra(i)}: ${texto}`"
          @click="emit('responder', letra(i))"
        >
          <span class="letra">{{ letra(i) }}</span>
          <span class="texto">{{ texto }}</span>
        </button>
      </li>
    </ol>
  </article>
</template>
