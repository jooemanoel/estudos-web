<script setup>
// Barra inferior: tamanho do texto, tema, busca e navegação anterior/próxima (aula ou questão).
import Icone from "./Icone.vue";
import { FONTE_MAX, FONTE_MIN, alternarTema, aumentarFonte, diminuirFonte, tamanhoFonte, tema } from "../composables/usePreferencias.js";

defineProps({
  podeAnterior: { type: Boolean, default: false },
  podeProxima: { type: Boolean, default: false },
  rotuloAnterior: { type: String, default: "Anterior" },
  rotuloProxima: { type: String, default: "Próxima" },
});
defineEmits(["anterior", "proxima", "buscar"]);
</script>

<template>
  <footer class="barra barra-inferior">
    <div class="grupo">
      <button class="botao-icone" :disabled="tamanhoFonte <= FONTE_MIN" aria-label="Diminuir texto" title="Diminuir texto" @click="diminuirFonte">
        <Icone nome="fonteMenor" />
      </button>
      <button class="botao-icone" :disabled="tamanhoFonte >= FONTE_MAX" aria-label="Aumentar texto" title="Aumentar texto" @click="aumentarFonte">
        <Icone nome="fonteMaior" />
      </button>
    </div>
    <div class="grupo">
      <button
        class="botao-icone"
        :aria-label="tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'"
        :title="tema === 'escuro' ? 'Tema claro' : 'Tema escuro'"
        @click="alternarTema"
      >
        <Icone :nome="tema === 'escuro' ? 'temaClaro' : 'temaEscuro'" />
      </button>
      <button class="botao-icone" aria-label="Buscar" title="Buscar (/)" @click="$emit('buscar')">
        <Icone nome="buscar" />
      </button>
    </div>
    <div class="grupo">
      <button
        class="botao-icone"
        :disabled="!podeAnterior"
        :aria-label="rotuloAnterior"
        :title="podeAnterior ? rotuloAnterior : ''"
        @click="$emit('anterior')"
      >
        <Icone nome="anterior" />
      </button>
      <button
        class="botao-icone"
        :disabled="!podeProxima"
        :aria-label="rotuloProxima"
        :title="podeProxima ? rotuloProxima : ''"
        @click="$emit('proxima')"
      >
        <Icone nome="seguinte" />
      </button>
    </div>
  </footer>
</template>
