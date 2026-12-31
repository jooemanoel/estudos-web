<script setup>
// Componente de exibição: só recebe dados (props) e mostra.
defineProps({
  acertos: { type: Number, required: true },
  erros: { type: Number, required: true },
  emBranco: { type: Number, default: 0 },
  // No resultado aparece também o total em branco
  mostrarEmBranco: { type: Boolean, default: false },
});
</script>

<template>
  <dl class="placar" :class="{ grande: mostrarEmBranco }">
    <div class="acerto">
      <dt>Acertos</dt>
      <dd>{{ acertos }}</dd>
    </div>
    <div class="erro">
      <dt>Erros</dt>
      <dd>{{ erros }}</dd>
    </div>
    <div v-if="mostrarEmBranco">
      <dt>Em branco</dt>
      <dd>{{ emBranco }}</dd>
    </div>
  </dl>
</template>
