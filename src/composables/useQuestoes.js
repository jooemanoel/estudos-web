// Composable das questões no app unificado Estudos.
// Carrega as questões estáticas do estudos-conteudo e sincroniza histórico com a estudos-api.
import { computed, ref, shallowRef, watch } from "vue";
import { enviarHistorico } from "../services/api.js";
import { carregarQuestoesCurso } from "../services/conteudo.js";
import {
  contarPendentes,
  lerHistorico,
  limparHistorico,
  registrarResposta,
  sincronizarHistorico,
} from "../services/historico.js";
import { disciplinaDe, montarSimulado, pertenceAo, priorizarNaoRespondidas, totalDoSimulado } from "../nucleo/selecao.js";
import {
  avancar,
  criarSessao,
  encerrar,
  irPara,
  ordenarParaEstudo,
  primeiraEmBranco,
  puladas,
  responderNaSessao,
  resumoDaSessao,
  voltar,
} from "../nucleo/sessao.js";
import { tituloLegivel } from "../nucleo/titulos.js";
import { encerrarSessao, token, usuario } from "./useConta.js";

export const ID_SIMULADO = "simulado";
export const MAXIMO_NO_CADERNO = 100;
const ESPERA_SINCRONIZACAO_MS = 5000;

export function useQuestoes(cursoAtual, catalogoAtual) {
  const todasQuestoes = ref([]);
  const carregando = ref(false);
  const erro = ref("");
  const historico = ref({});
  const sessao = shallowRef(null);
  const sessoes = shallowRef(new Map());
  const caderno = ref(null);
  const sincronizacao = ref({ estado: "desligada", pendentes: 0, mensagem: "" });

  let carregamentoId = 0;
  let timerSync = null;

  const topicos = computed(() => catalogoAtual.value?.topicos ?? []);
  const topicosPorId = computed(() => new Map(topicos.value.map((t) => [t.id, t])));
  const totalSimulado = computed(() => totalDoSimulado(cursoAtual.value?.distribuicao));

  const questoes = computed(() => sessao.value?.questoes ?? []);
  const indiceAtual = computed(() => sessao.value?.indice ?? 0);
  const questaoAtual = computed(() => questoes.value[indiceAtual.value] ?? null);
  const respostaAtual = computed(() => sessao.value?.respostas[questaoAtual.value?.id] ?? null);
  const resumo = computed(() => (sessao.value ? resumoDaSessao(sessao.value) : { acertos: 0, erros: 0, emBranco: 0 }));
  const historicoQuestaoAtual = computed(() => sessao.value?.antes[questaoAtual.value?.id] ?? null);
  const ehUltimaQuestao = computed(() => indiceAtual.value === questoes.value.length - 1);
  const temAnterior = computed(() => !!sessao.value && (sessao.value.encerrada || indiceAtual.value > 0));
  const temProxima = computed(() => !!sessao.value && !sessao.value.encerrada);

  const topicoAtual = computed(() => {
    const id = questaoAtual.value?.topicoId;
    const topico = id && topicosPorId.value.get(id);
    if (!topico) return null;
    const idDisc = disciplinaDe(id);
    const disc = topicosPorId.value.get(idDisc);
    return {
      id: topico.id,
      titulo: topico.titulo,
      disciplina: disc && disc !== topico ? tituloLegivel(disc.titulo) : "",
    };
  });

  function chaveSessao(filtro) {
    return `${cursoAtual.value?.id ?? ""}|${Array.isArray(filtro) ? filtro.join(",") : (filtro ?? "")}`;
  }

  function filtrarPor(filtro) {
    if (Array.isArray(filtro)) {
      return todasQuestoes.value.filter((q) => filtro.some((id) => pertenceAo(q, id)));
    }
    return todasQuestoes.value.filter((q) => pertenceAo(q, filtro));
  }

  function contarQuestoes(filtro) {
    return filtrarPor(filtro).length;
  }

  function rotuloDe(filtro) {
    if (!filtro) return "Todas as disciplinas";
    if (filtro === ID_SIMULADO) return `Simulado da prova (${totalSimulado.value} questões)`;
    if (Array.isArray(filtro)) return `Tópicos ${filtro.join(", ")}`;
    const t = topicosPorId.value.get(filtro);
    return t ? `${t.id} ${t.titulo}` : filtro;
  }

  function mostrarSessao(nova) {
    sessao.value = nova;
    sessoes.value = new Map(sessoes.value).set(chaveSessao(nova.idTopico), nova);
  }

  function novaSessao(filtro, idPrimeira = null) {
    let lista;
    if (filtro === ID_SIMULADO) {
      lista = montarSimulado(todasQuestoes.value, cursoAtual.value?.distribuicao, historico.value).questoes;
    } else {
      const anterior = sessoes.value.get(chaveSessao(filtro));
      lista = ordenarParaEstudo(filtrarPor(filtro), historico.value, anterior ? puladas(anterior) : undefined);
    }
    if (idPrimeira) lista.sort((a, b) => (b.id === idPrimeira) - (a.id === idPrimeira));
    mostrarSessao(criarSessao(filtro, lista, historico.value));
  }

  function iniciar(filtro) {
    const aberta = sessoes.value.get(chaveSessao(filtro));
    if (aberta && !aberta.encerrada) mostrarSessao(aberta);
    else novaSessao(filtro);
  }

  function responder(opcao) {
    if (!sessao.value || sessao.value.encerrada || !cursoAtual.value) return;
    const nova = responderNaSessao(sessao.value, opcao);
    if (nova === sessao.value) return;
    mostrarSessao(nova);
    historico.value = registrarResposta(
      cursoAtual.value.id,
      historico.value,
      questaoAtual.value.id,
      respostaAtual.value.acertou,
      usuario.value?.id
    );
    agendarSincronizacao();
  }

  function proxima() {
    if (temProxima.value) mostrarSessao(avancar(sessao.value));
  }
  function anterior() {
    if (temAnterior.value) mostrarSessao(voltar(sessao.value));
  }
  function irParaQuestao(i) {
    if (sessao.value) mostrarSessao(irPara(sessao.value, i));
  }
  function verResultado() {
    if (sessao.value) mostrarSessao(encerrar(sessao.value));
  }
  function responderEmBranco() {
    const i = primeiraEmBranco(sessao.value);
    if (i !== -1) irParaQuestao(i);
  }
  function recomecar() {
    if (sessao.value) novaSessao(sessao.value.idTopico);
  }
  function abrirQuestao(q) {
    const disc = disciplinaDe(q.topicoId);
    novaSessao(disc, q.id);
  }

  function abrirImpressao(filtro = null) {
    const simulado = filtro === ID_SIMULADO;
    const disponiveis = simulado ? totalSimulado.value : contarQuestoes(filtro);
    caderno.value = { idTopico: filtro, simulado, disponiveis, quantidade: 0, questoes: [], faltas: [] };
    sortearCaderno(Math.min(disponiveis, 20, MAXIMO_NO_CADERNO));
  }

  function sortearCaderno(quantidade) {
    const atual = caderno.value;
    if (!atual) return;
    let selecionadas;
    let faltas = [];
    if (atual.simulado) {
      ({ questoes: selecionadas, faltas } = montarSimulado(todasQuestoes.value, cursoAtual.value?.distribuicao, historico.value));
    } else {
      const limite = Math.max(1, Math.min(quantidade, atual.disponiveis, MAXIMO_NO_CADERNO));
      selecionadas = priorizarNaoRespondidas(filtrarPor(atual.idTopico), historico.value).slice(0, limite);
    }
    caderno.value = { ...atual, quantidade: selecionadas.length, questoes: selecionadas, faltas, geradoEm: new Date() };
  }

  function fecharImpressao() {
    caderno.value = null;
  }

  function apagarHistorico() {
    if (!cursoAtual.value) return;
    historico.value = limparHistorico(cursoAtual.value.id, usuario.value?.id);
    if (sessao.value) sessao.value = { ...sessao.value, antes: {} };
    sincronizarAgora();
  }

  async function sincronizarAgora() {
    clearTimeout(timerSync);
    const conta = usuario.value;
    const idCurso = cursoAtual.value?.id;
    if (!conta || !idCurso) {
      sincronizacao.value = { estado: "desligada", pendentes: 0, mensagem: "" };
      return;
    }
    sincronizacao.value = { ...sincronizacao.value, estado: "sincronizando" };
    const tokenUsado = token.value;
    let estado = "em-dia";
    let mensagem = "";
    try {
      const atualizado = await sincronizarHistorico(idCurso, conta.id, (corpo) => enviarHistorico(idCurso, corpo, tokenUsado));
      if (cursoAtual.value?.id === idCurso && usuario.value?.id === conta.id) historico.value = atualizado;
    } catch (e) {
      if (e.status === 401) {
        if (token.value === tokenUsado) encerrarSessao();
        return;
      }
      estado = e.status === 0 ? "pendente" : "erro";
      mensagem = e.message;
    }
    if (cursoAtual.value?.id === idCurso && usuario.value?.id === conta.id) {
      sincronizacao.value = { estado, pendentes: contarPendentes(idCurso, conta.id), mensagem };
    }
  }

  function agendarSincronizacao() {
    if (!usuario.value) return;
    clearTimeout(timerSync);
    timerSync = setTimeout(sincronizarAgora, ESPERA_SINCRONIZACAO_MS);
  }

  watch(
    () => catalogoAtual.value,
    async (cat) => {
      const id = ++carregamentoId;
      sessao.value = null;
      caderno.value = null;
      erro.value = "";
      if (!cat) {
        todasQuestoes.value = [];
        return;
      }
      carregando.value = true;
      historico.value = lerHistorico(cat.curso, usuario.value?.id);
      try {
        const lista = await carregarQuestoesCurso(cat);
        if (id !== carregamentoId) return;
        todasQuestoes.value = lista;
        sincronizarAgora();
      } catch (e) {
        if (id === carregamentoId) erro.value = e.message;
      } finally {
        if (id === carregamentoId) carregando.value = false;
      }
    },
    { immediate: true }
  );

  watch(
    () => usuario.value?.id ?? null,
    (id) => {
      if (cursoAtual.value) historico.value = lerHistorico(cursoAtual.value.id, id);
      sincronizarAgora();
    }
  );

  return {
    todasQuestoes,
    carregando,
    erro,
    historico,
    topicos,
    topicosPorId,
    totalSimulado,
    sessao,
    questoes,
    indiceAtual,
    questaoAtual,
    respostaAtual,
    resumo,
    historicoQuestaoAtual,
    ehUltimaQuestao,
    temAnterior,
    temProxima,
    topicoAtual,
    caderno,
    sincronizacao,
    contarQuestoes,
    rotuloDe,
    iniciar,
    novaSessao,
    responder,
    proxima,
    anterior,
    irParaQuestao,
    verResultado,
    responderEmBranco,
    recomecar,
    abrirQuestao,
    abrirImpressao,
    sortearCaderno,
    fecharImpressao,
    apagarHistorico,
    sincronizarAgora,
  };
}
