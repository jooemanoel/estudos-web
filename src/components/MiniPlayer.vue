<script setup>
// Mini player fino acima da barra inferior para aulas em áudio/podcast.
import { alternar, aulaAtual, duracao, posicao, tocando } from "../composables/useLeitor.js";
import { formatarTempo, rotuloItem } from "../nucleo/formatos.js";

defineEmits(["abrir"]);
</script>

<template>
  <div v-if="aulaAtual" class="mini-player">
    <button class="corpo" @click="$emit('abrir', aulaAtual)">
      <span class="titulo-aula reticencias" style="display: block">{{ rotuloItem(aulaAtual) }} · {{ aulaAtual.titulo }}</span>
      <span class="detalhe">
        {{ formatarTempo(posicao) }}<template v-if="duracao"> / {{ formatarTempo(duracao) }}</template>
      </span>
    </button>
    <button class="tocar" :aria-label="tocando ? 'Pausar' : 'Ouvir'" @click="alternar()">{{ tocando ? "❚❚" : "▶" }}</button>
  </div>
</template>
