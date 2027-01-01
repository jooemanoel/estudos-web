<script setup>
// Componente raiz unificado do Estudos: barra superior (curso, disciplina, aula/tópico e conta),
// abas Aula | Questões no meio (com Simulado e Caderno no nível do curso), mini player de voz
// e barra inferior (texto, tema, busca unificada, anterior e próxima).
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import BarraInferior from "./components/BarraInferior.vue";
import BarraSuperior from "./components/BarraSuperior.vue";
import BuscaQuestoes from "./components/BuscaQuestoes.vue";
import BuscaTexto from "./components/BuscaTexto.vue";
import CadernoImpressao from "./components/CadernoImpressao.vue";
import CriticaQuestao from "./components/CriticaQuestao.vue";
import Janela from "./components/Janela.vue";
import ListaAulas from "./components/ListaAulas.vue";
import ListaCursos from "./components/ListaCursos.vue";
import ListaDisciplinas from "./components/ListaDisciplinas.vue";
import MiniPlayer from "./components/MiniPlayer.vue";
import PainelConta from "./components/PainelConta.vue";
import PlacarSessao from "./components/PlacarSessao.vue";
import QuestaoItem from "./components/QuestaoItem.vue";
import TelaAula from "./components/TelaAula.vue";
import TelaLogin from "./components/TelaLogin.vue";
import { aviso, avisar } from "./composables/useAviso.js";
import { encerrarSessao, usuario } from "./composables/useConta.js";
import { aplicarVelocidade, aulaAtual } from "./composables/useLeitor.js";
import { atualizarAula, atualizarGeral, progresso, sincronizacao, sincronizar } from "./composables/useProgresso.js";
import { ID_SIMULADO, MAXIMO_NO_CADERNO, useQuestoes } from "./composables/useQuestoes.js";
import { ehCertoErrado } from "./nucleo/conteudo.js";
import { rotuloItem } from "./nucleo/formatos.js";
import { aulaInicial, cursoDaAula, macrotemas as agrupar, rotuloCurto, siglaCurso } from "./nucleo/navegacao.js";
import { gravarLocal, lerLocal } from "./services/armazenamento.js";
import { atualizarCatalogo, atualizarCursos, catalogoLocal, cursosLocal } from "./services/conteudo.js";

const cursos = ref(cursosLocal());
const catalogo = ref(null);
const atualizando = ref(false);
const entrando = ref(false);
const aberta = ref(null);
const playerNaTela = ref(false);

/** Modo dentro do curso: "aula" | "questoes" */
const abaEstudo = ref("aula");
/** Aba dentro da janela de busca: "aulas" | "questoes" */
const abaBusca = ref("aulas");
/** Janela aberta: "curso", "disciplina", "aula", "busca", "conta" ou null. */
const janela = ref(null);
const disciplinaVista = ref(null);
const destino = ref(null);

// ---------- Curso, disciplina e aula atuais ----------

const cursoId = computed(() => progresso.value.curso ?? progresso.value.concurso ?? (cursos.value.length === 1 ? cursos.value[0].id : null));
const curso = computed(
  () => cursos.value.find((c) => c.id === cursoId.value) ?? (cursoId.value ? { id: cursoId.value, nome: cursoId.value } : null)
);

const ultimas = ref(lerLocal("ultimas", {}));
watch(
  () => progresso.value.ultima,
  (id) => {
    if (!id) return;
    ultimas.value = { ...ultimas.value, [cursoDaAula(id)]: id };
    gravarLocal("ultimas", ultimas.value);
  },
  { immediate: true, flush: "sync" }
);

const aulas = computed(() => catalogo.value?.aulas ?? []);
const aula = computed(
  () => aulas.value.find((a) => a.id === aberta.value) ?? aulaInicial(catalogo.value, progresso.value, ultimas.value)
);
const indice = computed(() => aulas.value.indexOf(aula.value));
const anterior = computed(() => aulas.value[indice.value - 1] ?? null);
const proxima = computed(() => (indice.value >= 0 ? (aulas.value[indice.value + 1] ?? null) : null));

const macrotemas = computed(() => (catalogo.value ? agrupar(catalogo.value) : []));
const disciplinas = computed(() => macrotemas.value.flatMap((m) => m.disciplinas));
const disciplina = computed(() => disciplinas.value.find((d) => d.secao === aula.value?.secao) ?? null);
const disciplinaDaJanela = computed(() => disciplinas.value.find((d) => d.secao === disciplinaVista.value) ?? disciplina.value);

// Questões unificadas do curso
const q = useQuestoes(curso, catalogo);

const sincronizou = ref(false);
watch(
  () => sincronizacao.value.estado,
  (_, antes) => {
    if (antes === "sincronizando") sincronizou.value = true;
  }
);
watch(
  () => usuario.value?.id,
  () => (sincronizou.value = false)
);
watch(
  () => (aberta.value === null && (!usuario.value || sincronizou.value) ? (aula.value?.id ?? null) : null),
  (id) => {
    if (!id) return;
    aberta.value = id;
    history.replaceState({ aula: id }, "");
  },
  { immediate: true }
);

const opcoesFiltroQuestoes = computed(() => {
  const lista = [];
  if (qtdQuestoesAula.value > 0) {
    lista.push({
      chave: "aula",
      curto: "Aula",
      rotulo: `Desta aula (${qtdQuestoesAula.value})`,
      ativo: Array.isArray(q.sessao.value?.idTopico),
      acao: () => q.iniciar(filtroQuestoesDaAula.value),
    });
  }
  if (disciplina.value) {
    lista.push({
      chave: "disciplina",
      curto: "Disciplina",
      rotulo: `Disciplina (${q.contarQuestoes(disciplina.value.secao)})`,
      ativo: q.sessao.value?.idTopico === disciplina.value.secao,
      acao: () => q.iniciar(disciplina.value.secao),
    });
  }
  lista.push({
    chave: "todas",
    curto: "Todas",
    rotulo: `Todas (${q.todasQuestoes.value.length})`,
    ativo: q.sessao.value?.idTopico === null,
    acao: () => q.iniciar(null),
  });
  if (q.totalSimulado.value > 0) {
    lista.push({
      chave: "simulado",
      curto: "Simulado",
      rotulo: `Simulado (${q.totalSimulado.value})`,
      ativo: q.sessao.value?.idTopico === ID_SIMULADO,
      acao: () => abrirSimulado(),
    });
  }
  return lista;
});

const rotuloFiltroAtual = computed(
  () => opcoesFiltroQuestoes.value.find((o) => o.ativo)?.curto ?? "Todas"
);

function escolherFiltroQuestoes(opcao) {
  fecharJanela();
  opcao.acao();
}

const emQuestoesAtivas = computed(
  () => abaEstudo.value === "questoes" && !!q.questaoAtual.value && !q.sessao.value?.encerrada
);
const podeAnteriorBarra = computed(() => (abaEstudo.value === "questoes" ? emQuestoesAtivas.value && q.temAnterior.value : !!anterior.value));
const podeProximaBarra = computed(() => (abaEstudo.value === "questoes" ? emQuestoesAtivas.value : !!proxima.value));
const rotuloAnteriorBarra = computed(() => {
  if (abaEstudo.value === "questoes") return "Questão anterior";
  return anterior.value ? `Anterior: ${rotuloItem(anterior.value)} · ${anterior.value.titulo}` : "Aula anterior";
});
const rotuloProximaBarra = computed(() => {
  if (abaEstudo.value === "questoes") return q.ehUltimaQuestao.value ? "Encerrar sessão" : "Próxima questão";
  return proxima.value ? `Próxima: ${rotuloItem(proxima.value)} · ${proxima.value.titulo}` : "Próxima aula";
});
function irAnteriorBarra() {
  if (abaEstudo.value === "questoes") {
    if (emQuestoesAtivas.value && q.temAnterior.value) q.anterior();
  } else if (anterior.value) {
    abrirAula(anterior.value);
  }
}
function irProximaBarra() {
  if (abaEstudo.value === "questoes") {
    if (emQuestoesAtivas.value) q.proxima();
  } else if (proxima.value) {
    abrirAula(proxima.value);
  }
}

const emLeitura = computed(() => !entrando.value && !!cursoId.value && !q.caderno.value);
const mostrarMiniPlayer = computed(
  () => !!aulaAtual.value && emLeitura.value && !(abaEstudo.value === "aula" && aulaAtual.value.id === aula.value?.id && playerNaTela.value)
);

// Sincronia combinada (mostra estado de erro/sincronizando se qualquer uma estiver ativa)
const sincronizacaoGeral = computed(() => {
  if (sincronizacao.value.estado === "sincronizando" || q.sincronizacao.value.estado === "sincronizando") {
    return { estado: "sincronizando", mensagem: null };
  }
  if (sincronizacao.value.estado === "erro") return sincronizacao.value;
  if (q.sincronizacao.value.estado === "erro") return q.sincronizacao.value;
  if (sincronizacao.value.estado === "pendente" || q.sincronizacao.value.estado === "pendente") {
    return { estado: "pendente", mensagem: null };
  }
  return { estado: "ocioso", mensagem: null };
});

watch(
  () => [aula.value?.id, abaEstudo.value, entrando.value],
  () => {
    window.scrollTo(0, 0);
    if (!emLeitura.value) {
      document.title = "Estudos";
    } else if (abaEstudo.value === "questoes") {
      document.title = `${siglaCurso(curso.value)} · Questões · Estudos`;
    } else if (aula.value) {
      document.title = `${rotuloCurto(aula.value)} ${aula.value.titulo} · Estudos`;
    } else {
      document.title = `${siglaCurso(curso.value)} · Estudos`;
    }
  },
  { flush: "post", immediate: true }
);
watch(usuario, (u) => {
  if (u) entrando.value = false;
});

// ---------- Conteúdo ----------

async function carregarCatalogo(id, { manual = false } = {}) {
  try {
    const novo = await atualizarCatalogo(id);
    if (cursoId.value !== id) return;
    const novas = catalogo.value ? novo.aulas.length - catalogo.value.aulas.length : 0;
    catalogo.value = novo;
    if (novas > 0) avisar(novas === 1 ? "1 aula nova na lista." : `${novas} aulas novas na lista.`);
    else if (manual) avisar("O catálogo já está atualizado.");
  } catch (erro) {
    if (cursoId.value === id && (manual || !catalogo.value)) avisar(`Sem conexão? ${erro.message}`, "erro");
  }
}

watch(
  cursoId,
  (id) => {
    catalogo.value = id ? catalogoLocal(id) : null;
    if (id) carregarCatalogo(id);
  },
  { immediate: true, flush: "sync" }
);

async function atualizarManual() {
  atualizando.value = true;
  const lista = atualizarCursos()
    .then((c) => (cursos.value = c))
    .catch(() => {});
  if (cursoId.value) await carregarCatalogo(cursoId.value, { manual: true });
  await lista;
  atualizando.value = false;
}

// ---------- Questões no tópico / disciplina / simulado ----------

const filtroQuestoesDaAula = computed(() => {
  if (!aula.value) return null;
  if (aula.value.relacionados?.length) return aula.value.relacionados;
  return aula.value.itens?.length ? aula.value.itens : null;
});

const qtdQuestoesAula = computed(() => (filtroQuestoesDaAula.value ? q.contarQuestoes(filtroQuestoesDaAula.value) : 0));

function abrirAbaQuestoes(filtroEspecifico) {
  abaEstudo.value = "questoes";
  if (filtroEspecifico !== undefined) {
    q.iniciar(filtroEspecifico);
  } else if (!q.sessao.value) {
    const filtro = qtdQuestoesAula.value > 0 ? filtroQuestoesDaAula.value : (disciplina.value?.secao ?? null);
    q.iniciar(filtro);
  }
}

function abrirSimulado() {
  abaEstudo.value = "questoes";
  q.iniciar(ID_SIMULADO);
}

// ---------- Navegação ----------

function abrirJanela(qual) {
  disciplinaVista.value = null;
  if (qual === "busca") abaBusca.value = abaEstudo.value === "questoes" ? "questoes" : "aulas";
  janela.value = qual;
}
const fecharJanela = () => (janela.value = null);

const tituloJanela = computed(
  () =>
    ({
      curso: "Curso",
      disciplina: "Disciplina",
      aula: disciplinaDaJanela.value?.rotulo ?? "Aula",
      filtroQuestoes: "Filtrar questões",
      seletorQuestao: "Ir para questão",
      busca: `Buscar em ${siglaCurso(curso.value)}`,
      conta: "Conta",
    })[janela.value] ?? ""
);

function escolherCurso(id) {
  fecharJanela();
  if (id === cursoId.value) return;
  history.pushState({}, "");
  aberta.value = null;
  abaEstudo.value = "aula";
  atualizarGeral({ curso: id, concurso: id });
}

function escolherDisciplina(d) {
  if (d.aulas.length === 1) return abrirAula(d.aulas[0]);
  disciplinaVista.value = d.secao;
  janela.value = "aula";
}

function abrirAula(a) {
  fecharJanela();
  destino.value = null;
  abaEstudo.value = "aula";
  if (a.id === aberta.value) return;
  aberta.value = a.id;
  atualizarGeral({ ultima: a.id, curso: a.curso, concurso: a.curso });
  history.pushState({ aula: a.id }, "");
}

function abrirResultadoAula(a, bloco) {
  const mesma = a.id === aula.value?.id;
  abrirAula(a);
  if (bloco != null) destino.value = { aula: a.id, bloco };
  else if (mesma) window.scrollTo(0, 0);
}

function abrirResultadoQuestao(questao) {
  fecharJanela();
  abaEstudo.value = "questoes";
  q.abrirQuestao(questao);
}

function sincronizarTudo() {
  sincronizar();
  q.sincronizarAgora();
}

// Teclado: "/" abre busca; na aba Questões, C/E ou A-E responde e Enter avança.
function aoTeclar(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || janela.value || !emLeitura.value) return;
  if (e.target.closest?.("input:not([type=range]), textarea")) return;

  if (e.key === "/") {
    e.preventDefault();
    abrirJanela("busca");
    return;
  }

  if (abaEstudo.value === "questoes" && q.questaoAtual.value && !q.sessao.value?.encerrada) {
    const tecla = e.key.toUpperCase();
    if (!q.respostaAtual.value) {
      const ce = ehCertoErrado(q.questaoAtual.value, curso.value?.formato);
      if (ce && (tecla === "C" || tecla === "E")) {
        e.preventDefault();
        const temAlt = !!q.questaoAtual.value.alternativas?.length;
        q.responder(tecla === "C" ? (temAlt ? "A" : "C") : temAlt ? "B" : "E");
      } else if (!ce && q.questaoAtual.value.alternativas?.length) {
        const idx = tecla.charCodeAt(0) - 65;
        if (idx >= 0 && idx < q.questaoAtual.value.alternativas.length) {
          e.preventDefault();
          q.responder(tecla);
        }
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      q.proxima();
    }
  }
}

function abrirPeloMiniPlayer(a) {
  abaEstudo.value = "aula";
  if (aula.value?.id === a.id) window.scrollTo({ top: 0, behavior: "smooth" });
  else abrirAula(a);
}

function aoNavegar(evento) {
  const id = evento.state?.aula ?? null;
  fecharJanela();
  entrando.value = false;
  destino.value = null;
  aberta.value = id;
  if (id) {
    const c = cursoDaAula(id);
    atualizarGeral({ curso: c, concurso: c });
  }
}

function entrar() {
  fecharJanela();
  entrando.value = true;
}
function sair() {
  fecharJanela();
  encerrarSessao();
  avisar("Você saiu da conta.");
}

function marcarConcluida(a, concluida) {
  atualizarAula(a.id, concluida ? { concluida: true } : { concluida: false, frase: 0 });
}

watch(() => progresso.value.velocidade, aplicarVelocidade);

onMounted(() => {
  window.addEventListener("popstate", aoNavegar);
  window.addEventListener("keydown", aoTeclar);
  atualizarCursos()
    .then((c) => (cursos.value = c))
    .catch(() => {
      if (!cursos.value.length) avisar("Sem conexão: não consegui buscar a lista de cursos.", "erro");
    });
});
onUnmounted(() => {
  window.removeEventListener("popstate", aoNavegar);
  window.removeEventListener("keydown", aoTeclar);
});
</script>

<template>
  <BarraSuperior
    v-if="!q.caderno.value"
    :titulo="entrando ? 'Conta' : cursoId ? null : 'Estudos'"
    :curso="siglaCurso(curso)"
    :disciplina="disciplina?.titulo"
    :aula="aula ? rotuloCurto(aula) : ''"
    :usuario="usuario"
    :sincronizacao="sincronizacaoGeral"
    :mostrar-conta="!entrando"
    @abrir="abrirJanela"
  />

  <CadernoImpressao
    v-if="q.caderno.value && curso"
    :concurso="curso"
    :caderno="q.caderno.value"
    :topicos="q.topicos.value"
    :topicos-por-id="q.topicosPorId.value"
    :rotulo="q.rotuloDe(q.caderno.value.idTopico)"
    :maximo="MAXIMO_NO_CADERNO"
    @sortear="q.sortearCaderno"
    @voltar="q.fecharImpressao"
  />

  <main v-else class="pagina" :class="{ 'com-barra': emLeitura, 'com-mini-player': mostrarMiniPlayer }">
    <TelaLogin v-if="entrando" @voltar="entrando = false" />

    <section v-else-if="!cursoId" class="escolha-inicial">
      <h2>O que você quer estudar?</h2>
      <p class="detalhe">Dá para trocar a qualquer momento pela barra de cima. O progresso de aulas e questões de cada curso é mantido.</p>
      <ListaCursos :cursos="cursos" :progresso="progresso" @escolher="escolherCurso" />
    </section>

    <template v-else>
      <div class="abas-estudo" role="tablist" aria-label="Modo de estudo">
        <button role="tab" :aria-selected="abaEstudo === 'aula'" :class="{ ativo: abaEstudo === 'aula' }" @click="abaEstudo = 'aula'">
          Aula
        </button>
        <button
          role="tab"
          :aria-selected="abaEstudo === 'questoes'"
          :class="{ ativo: abaEstudo === 'questoes' }"
          @click="abrirAbaQuestoes()"
        >
          Questões <span v-if="q.todasQuestoes.value.length" class="contagem-aba">({{ q.todasQuestoes.value.length }})</span>
        </button>
      </div>

      <template v-if="abaEstudo === 'aula'">
        <TelaAula
          v-if="aula"
          :key="aula.id"
          :aula="aula"
          :disciplina="disciplina?.rotulo"
          :p="progresso.aulas[aula.id]"
          :proxima="proxima"
          :destino="destino?.aula === aula.id ? destino : null"
          @proxima="abrirAula(proxima)"
          @player-visivel="(v) => (playerNaTela = v)"
          @concluida="(c) => marcarConcluida(aula, c)"
        />
        <section v-else class="aviso">
          <p><strong>{{ curso?.nome }}</strong></p>
          <p v-if="catalogo">Este curso ainda não tem aulas em texto. Use a aba Questões acima.</p>
          <template v-else>
            <p>Buscando o catálogo…</p>
            <button class="botao-pilula principal" :disabled="atualizando" @click="atualizarManual">Tentar de novo</button>
          </template>
        </section>
      </template>

      <section v-else class="area-questoes">
        <div class="barra-questoes">
          <button type="button" class="chip ativo botao-barra-q" @click="abrirJanela('filtroQuestoes')">
            <span class="reticencias">{{ rotuloFiltroAtual }} ▾</span>
          </button>
          <button
            type="button"
            class="chip botao-barra-q"
            :disabled="!q.questoes.value.length"
            @click="abrirJanela('seletorQuestao')"
          >
            {{ q.questoes.value.length ? `${q.indiceAtual.value + 1} / ${q.questoes.value.length} ▾` : "—" }}
          </button>
          <button
            type="button"
            class="chip botao-barra-q"
            :disabled="!q.todasQuestoes.value.length"
            @click="q.abrirImpressao(q.sessao.value?.idTopico ?? disciplina?.secao ?? null)"
          >
            Caderno
          </button>
        </div>

        <p v-if="q.carregando.value" class="detalhe">Carregando questões…</p>
        <p v-else-if="q.erro.value" class="aviso erro">{{ q.erro.value }}</p>
        <p v-else-if="!q.questoes.value.length" class="aviso">Não há questões cadastradas para este filtro.</p>

        <PlacarSessao
          v-else-if="q.sessao.value?.encerrada"
          :acertos="q.resumo.value.acertos"
          :erros="q.resumo.value.erros"
          :em-branco="q.resumo.value.emBranco"
          :total="q.questoes.value.length"
          :filtro="q.rotuloDe(q.sessao.value.idTopico)"
          @recomecar="q.recomecar"
          @voltar-inicio="abaEstudo = 'aula'"
          @responder-em-branco="q.responderEmBranco"
        />

        <template v-else-if="q.questaoAtual.value">
          <QuestaoItem
            :questao="q.questaoAtual.value"
            :formato-curso="curso?.formato"
            :topico="q.topicoAtual.value"
            :historico="q.historicoQuestaoAtual.value"
            :resposta-dada="q.respostaAtual.value?.opcao ?? null"
            :bloqueada="!!q.respostaAtual.value"
            @responder="q.responder"
          />

          <CriticaQuestao
            v-if="q.respostaAtual.value"
            :acertou="q.respostaAtual.value.acertou"
            :gabarito="q.questaoAtual.value.gabarito"
            :certo-errado="ehCertoErrado(q.questaoAtual.value, curso?.formato)"
            :comentario="q.questaoAtual.value.comentario"
            :eh-ultima-questao="q.ehUltimaQuestao.value"
            @proxima="q.proxima"
          />
        </template>
      </section>
    </template>
  </main>

  <MiniPlayer v-if="mostrarMiniPlayer" @abrir="abrirPeloMiniPlayer" />
  <BarraInferior
    v-if="emLeitura"
    :pode-anterior="podeAnteriorBarra"
    :pode-proxima="podeProximaBarra"
    :rotulo-anterior="rotuloAnteriorBarra"
    :rotulo-proxima="rotuloProximaBarra"
    @anterior="irAnteriorBarra"
    @proxima="irProximaBarra"
    @buscar="abrirJanela('busca')"
  />

  <Janela :titulo="tituloJanela" :aberta="janela !== null" :alta="janela === 'busca'" @fechar="fecharJanela">
    <ListaCursos v-if="janela === 'curso'" :cursos="cursos" :atual="cursoId" :progresso="progresso" @escolher="escolherCurso" />
    <ListaDisciplinas
      v-else-if="janela === 'disciplina'"
      :macrotemas="macrotemas"
      :atual="aula?.secao"
      :progresso="progresso"
      @escolher="escolherDisciplina"
    />
    <ListaAulas
      v-else-if="janela === 'aula' && disciplinaDaJanela"
      :aulas="disciplinaDaJanela.aulas"
      :atual="aula?.id"
      :progresso="progresso"
      @escolher="abrirAula"
    />
    <ul v-else-if="janela === 'filtroQuestoes'" class="opcoes">
      <li v-for="op in opcoesFiltroQuestoes" :key="op.chave">
        <button :class="{ atual: op.ativo }" :aria-current="op.ativo || undefined" @click="escolherFiltroQuestoes(op)">
          <span class="corpo"><strong>{{ op.rotulo }}</strong></span>
          <span v-if="op.ativo" class="marca" aria-hidden="true">✓</span>
        </button>
      </li>
    </ul>
    <div v-else-if="janela === 'seletorQuestao'" class="grade-questoes">
      <button
        v-for="(item, idx) in q.questoes.value"
        :key="item.id"
        type="button"
        class="celula-questao"
        :class="{
          atual: !q.sessao.value?.encerrada && idx === q.indiceAtual.value,
          correta: q.sessao.value?.respostas?.[item.id]?.acertou === true,
          incorreta: q.sessao.value?.respostas?.[item.id]?.acertou === false,
        }"
        :aria-current="!q.sessao.value?.encerrada && idx === q.indiceAtual.value ? 'step' : undefined"
        @click="() => { fecharJanela(); q.irParaQuestao(idx); }"
      >
        {{ idx + 1 }}
      </button>
    </div>
    <template v-else-if="janela === 'busca'">
      <div class="abas" style="margin-top: 0">
        <button :class="{ ativo: abaBusca === 'aulas' }" @click="abaBusca = 'aulas'">Aulas</button>
        <button :class="{ ativo: abaBusca === 'questoes' }" @click="abaBusca = 'questoes'">Questões</button>
      </div>
      <BuscaTexto v-if="abaBusca === 'aulas'" :aulas="aulas" @escolher="abrirResultadoAula" />
      <BuscaQuestoes v-else :questoes="q.todasQuestoes.value" :topicos-por-id="q.topicosPorId.value" @escolher="abrirResultadoQuestao" />
    </template>
    <PainelConta
      v-else-if="janela === 'conta'"
      :usuario="usuario"
      :sincronizacao="sincronizacaoGeral"
      :atualizando="atualizando"
      @entrar="entrar"
      @sair="sair"
      @sincronizar="sincronizarTudo"
      @atualizar="atualizarManual"
    />
  </Janela>

  <Transition name="aviso-rodape">
    <p v-if="aviso" class="aviso-rodape" :class="[aviso.tipo, { 'sobre-barra': emLeitura }]" role="status" aria-live="polite">
      {{ aviso.texto }}
    </p>
  </Transition>
</template>
