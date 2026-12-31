<script>
// O termo fica guardado enquanto o app está aberto: ao voltar à busca depois de abrir um
// resultado, a lista continua lá.
import { ref } from "vue";
const termo = ref("");
</script>

<script setup>
// Busca nas questões do concurso aberto. Não mostra o gabarito nem procura no comentário.
import { computed, onUnmounted } from "vue";
import { buscar, consultaValida, indexar, trecho } from "../nucleo/buscaQuestoes.js";
import { disciplinaDe } from "../nucleo/selecao.js";
import { tituloCurto, tituloLegivel } from "../nucleo/titulos.js";

const props = defineProps({
  questoes: { type: Array, required: true },
  topicosPorId: { type: Map, required: true },
});
const emit = defineEmits(["escolher"]);

const POR_VEZ = 50;

const consulta = ref(termo.value); // o que foi buscado (com um pequeno atraso)
const limite = ref(POR_VEZ);
let espera = null;

const titulo = (id) => props.topicosPorId.get(id)?.titulo ?? "";
const indice = computed(() => indexar(props.questoes, titulo));
const valida = computed(() => consultaValida(consulta.value));
const resultado = computed(() => buscar(indice.value, consulta.value));

// Os trechos são cortados e marcados só quando aparecem.
const visiveis = computed(() =>
  resultado.value.itens.slice(0, limite.value).map(({ questao, texto }) => ({
    questao,
    onde: [tituloLegivel(tituloCurto(titulo(disciplinaDe(questao.topicoId)))), titulo(questao.topicoId)]
      .filter((t, i, todos) => t && todos.indexOf(t) === i)
      .join(" › "),
    partes: trecho(texto, resultado.value.termos),
  }))
);
const restantes = computed(() => resultado.value.itens.length - visiveis.value.length);

function aplicar() {
  clearTimeout(espera);
  if (consulta.value === termo.value) return;
  consulta.value = termo.value;
  limite.value = POR_VEZ;
}
function aoDigitar() {
  clearTimeout(espera);
  espera = setTimeout(aplicar, 200);
}
onUnmounted(() => clearTimeout(espera));
</script>

<template>
  <div class="busca">
    <form class="campo-busca" role="search" @submit.prevent="aplicar">
      <input
        v-model="termo"
        data-foco
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        spellcheck="false"
        placeholder="Buscar nas questões…"
        aria-label="Texto a buscar"
        @input="aoDigitar"
      />
    </form>

    <p class="estado-busca" role="status">
      <template v-if="!valida">
        Digite uma palavra, uma expressão ou uma lei, como “art. 37” ou “8.112”. Acentos e maiúsculas são ignorados.
      </template>
      <template v-else-if="!resultado.itens.length">Nada encontrado nas questões deste concurso.</template>
      <template v-else>
        {{ resultado.itens.length.toLocaleString("pt-BR") }}
        {{ resultado.itens.length === 1 ? "questão" : "questões" }}<template v-if="resultado.separadas">.
          A expressão inteira não aparece: estas têm todas as palavras</template>
      </template>
    </p>

    <ul class="resultados">
      <li v-for="item in visiveis" :key="item.questao.id">
        <button type="button" @click="emit('escolher', item.questao)">
          <span class="onde">{{ item.onde }}</span>
          <template v-for="(p, i) in item.partes" :key="i"
            ><mark v-if="p[1]">{{ p[0] }}</mark
            ><template v-else>{{ p[0] }}</template></template
          >
        </button>
      </li>
    </ul>
    <button v-if="restantes > 0" type="button" class="botao-texto" @click="limite += POR_VEZ">
      Mostrar mais ({{ restantes.toLocaleString("pt-BR") }} restantes)
    </button>
  </div>
</template>
