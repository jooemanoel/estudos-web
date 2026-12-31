<script setup>
// Mini player fino acima da barra inferior para a leitura em voz alta do aula.md.
import { alternar, aulaAtual, frases, indiceFrase, tocando } from "../composables/useLeitor.js";
import { rotuloItem } from "../nucleo/formatos.js";

defineEmits(["abrir"]);
</script>

<template>
  <div v-if="aulaAtual" class="mini-player">
    <button class="corpo" @click="$emit('abrir', aulaAtual)">
      <span class="titulo-aula reticencias" style="display: block">{{ rotuloItem(aulaAtual) }} · {{ aulaAtual.titulo }}</span>
      <span class="detalhe">Trecho {{ Math.min(indiceFrase + 1, frases.length) }} de {{ frases.length }}</span>
    </button>
    <button class="tocar" :aria-label="tocando ? 'Pausar' : 'Ouvir'" @click="alternar()">{{ tocando ? "❚❚" : "▶" }}</button>
  </div>
</template>
