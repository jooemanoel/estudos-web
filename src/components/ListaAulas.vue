<script setup>
// Aulas de uma disciplina, com a situação e o progresso de cada uma.
import { formatarTempo, rotuloItem } from "../nucleo/formatos.js";

const props = defineProps({
  aulas: { type: Array, required: true },
  atual: { type: String, default: null },
  progresso: { type: Object, required: true },
});
defineEmits(["escolher"]);

function descrever(aula) {
  const p = props.progresso.aulas[aula.id];
  const prefixo = aula.urlAudio ? "🎧 " : "";
  if (p?.concluida) return `${prefixo}Concluída`;
  if (p?.modo === "audio" && p.posicao > 0 && (p.total || aula.duracao)) {
    return `${prefixo}${formatarTempo(p.posicao)} de ${formatarTempo(p.total || aula.duracao)}`;
  }
  if (p?.frase > 0 && p.frases) return `Trecho ${p.frase} de ${p.frases}`;
  if (aula.urlAudio && aula.duracao) return `${prefixo}Áudio · ${formatarTempo(aula.duracao)}`;
  if (aula.urlAudio) return `${prefixo}Áudio`;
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
