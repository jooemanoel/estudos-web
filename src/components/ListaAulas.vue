<script setup>
// Aulas de uma disciplina, com a situação e o progresso de cada uma.
import { rotuloItem } from "../nucleo/formatos.js";

const props = defineProps({
  aulas: { type: Array, required: true },
  atual: { type: String, default: null },
  progresso: { type: Object, required: true },
});
defineEmits(["escolher"]);

function descrever(aula) {
  const p = props.progresso.aulas[aula.id];
  if (p?.concluida) return "Concluída";
  if (p?.frase > 0 && p.frases) return `Trecho ${p.frase} de ${p.frases}`;
  return "Não iniciada";
}
</script>

<template>
  <ul class="opcoes">
    <li v-for="a in aulas" :key="a.id">
      <button :class="{ atual: a.id === atual }" :aria-current="a.id === atual || undefined" @click="$emit('escolher', a)">
        <span class="corpo">
          <strong>{{ rotuloItem(a) }} · {{ a.titulo }}</strong>
          <span class="detalhe">{{ descrever(a) }}</span>
        </span>
        <span v-if="progresso.aulas[a.id]?.concluida" class="marca" aria-hidden="true">✓</span>
      </button>
    </li>
  </ul>
</template>
