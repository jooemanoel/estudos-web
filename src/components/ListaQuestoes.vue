<script setup>
// Questões da sessão, numa grade de números (como a dos versículos no app da Bíblia), com a
// situação de cada uma: acerto, erro, pulada ou ainda não vista.
import { computed } from "vue";
import { puladas } from "../services/sessao.js";

const props = defineProps({
  sessao: { type: Object, required: true },
  resumo: { type: Object, required: true }, // { acertos, erros, emBranco }
});
defineEmits(["escolher", "resultado", "recomecar"]);

const MARCAS = { acerto: "✓", erro: "✗", pulada: "–" };

const itens = computed(() => {
  const semResposta = puladas(props.sessao);
  return props.sessao.questoes.map((q, indice) => {
    const resposta = props.sessao.respostas[q.id];
    const atual = !props.sessao.encerrada && indice === props.sessao.indice;
    let situacao = "";
    if (resposta) situacao = resposta.acertou ? "acerto" : "erro";
    else if (semResposta.has(q.id) && !atual) situacao = "pulada";
    return { id: q.id, indice, situacao, atual };
  });
});
</script>

<template>
  <div class="lista-questoes">
    <p class="detalhe">
      <span class="legenda acerto">✓ {{ resumo.acertos }} {{ resumo.acertos === 1 ? "acerto" : "acertos" }}</span>
      <span class="legenda erro">✗ {{ resumo.erros }} {{ resumo.erros === 1 ? "erro" : "erros" }}</span>
      <span class="legenda">{{ resumo.emBranco }} em branco (– pulada)</span>
    </p>
    <ol class="grade-questoes">
      <li v-for="item in itens" :key="item.id">
        <button
          type="button"
          :class="[item.situacao, { atual: item.atual }]"
          :aria-current="item.atual || undefined"
          :aria-label="`Questão ${item.indice + 1}${item.situacao ? `, ${item.situacao}` : ''}`"
          @click="$emit('escolher', item.indice)"
        >
          {{ item.indice + 1 }}<span v-if="item.situacao" class="marca">{{ MARCAS[item.situacao] }}</span>
        </button>
      </li>
    </ol>
    <div class="acoes acoes-janela">
      <button v-if="!sessao.encerrada" type="button" class="botao-pilula secundario" @click="$emit('resultado')">Ver resultado</button>
      <button type="button" class="botao-pilula texto" @click="$emit('recomecar')">Começar outra sessão</button>
    </div>
  </div>
</template>
