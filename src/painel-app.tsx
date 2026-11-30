import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArchiveRestore, Bell, Building, CalendarCheck, Edit2, LayoutDashboard, List, ListTodo, LogOut, Printer, School, Stethoscope, UserCog, X } from 'lucide-react';
import type { Aluno, EspecialidadeProfissional, TipoInstituicao } from './types/dominio';
import type { EnvioPortal } from './types/portal';
import { ATIVIDADES_PADRAO } from './types/dominio';
import { criarRepositorioAlunos, criarRepositorioFrequencia, repositorioAtividades, repositorioHistorico, repositorioInstituicoes, repositorioProfissionais, usandoFirestore } from './lib/repositorios';
import { combinarDadosAluno } from './lib/alunos-dados';
import { resumirAlteracoes } from './lib/historico-util';
import { useColecao } from './hooks/use-colecao';
import { useColecaoArquivada } from './hooks/use-colecao-arquivada';
import { useFichas } from './hooks/use-fichas';
import { useHistoricoAluno } from './hooks/use-historico-aluno';
import { useUrlState } from './hooks/use-url-state';
import { calcularEstatisticas, contarPorInstituicao, ordenarPorNome } from './lib/alunos-util';
import type { TipoRelatorio } from './lib/relatorio-pdf';
import { migrarAlunosLocais } from './lib/migracao-local';
import { sair } from './lib/auth';
import { tocarSomNotificacao } from './lib/notificacao-som';
import { useSessao } from './hooks/use-sessao';
import { TelaLogin } from './components/tela-login';
import { Dialogos, type ConfirmacaoDialogo, type MensagemDialogo } from './components/dialogos';
import { TelaDashboard } from './components/tela-dashboard';
import { TelaAlunos, type FormularioAluno } from './components/tela-alunos';
import { TelaInstituicoes } from './components/tela-instituicoes';
import { TelaProfissionais } from './components/tela-profissionais';
import { TelaAtividades } from './components/tela-atividades';
import { TelaArquivados } from './components/tela-arquivados';
import { TelaPortalEscola } from './components/tela-portal-escola';
import { ModalEditarAluno } from './components/modal-editar-aluno';
import { ModalChamarAvaliacao } from './components/modal-chamar-avaliacao';
import { TelaFrequencia } from './components/tela-frequencia';
import { ModalLancarFrequencia, type ResultadoLancamento } from './components/modal-lancar-frequencia';
import { registrosDoAlunoNaData } from './lib/frequencia-util';
import type { ResultadoMensal } from './components/modal-frequencia-mensal';
import { ModalFichaFrequencia } from './components/modal-ficha-frequencia';
import { ModalArquivarAluno } from './components/modal-arquivar-aluno';
import { ModalHistoricoAluno } from './components/modal-historico-aluno';
import { TelaUsuarios } from './components/tela-usuarios';
import { BotaoAcessibilidade } from './components/botao-acessibilidade';
import { TelaRedefinirSenha } from './components/tela-redefinir-senha';
import { useUsuarios } from './hooks/use-usuarios';
import { criarUsuarioComLogin, ErroCriacaoUsuario, removerUsuario, type DadosNovoUsuario } from './lib/gestao-usuarios';
import { excluirAlunoPermanente, excluirDocumentoPermanente } from './lib/exclusao-aluno';

type Aba = 'dashboard' | 'children' | 'institutions' | 'professionals' | 'activities' | 'attendance' | 'archived' | 'portal' | 'users';

if (!usandoFirestore) {
  migrarAlunosLocais();
}

export default function PainelApp() {
  const [acaoAuth] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return { modo: params.get('mode'), oobCode: params.get('oobCode') };
  });
  const { usuario, verificando, autenticacaoAtiva, papel, profissionalId, nomeExibicao, perfilConfigurado, perfilResolvido } = useSessao();
  const [aba, setAba] = useUrlState('tab', 'dashboard');
  const [termoBusca, setTermoBusca] = useUrlState('q', '');
  const [filtroInstituicao, setFiltroInstituicao] = useUrlState('inst', 'ALL');
  const [filtroSituacao, setFiltroSituacao] = useUrlState('sit', '');
  const [lancamentoAberto, setLancamentoAberto] = useState<{ aluno: Aluno; data: string } | null>(null);
  const [alunoDaFicha, setAlunoDaFicha] = useState<Aluno | null>(null);
  const [alunoHistorico, setAlunoHistorico] = useState<Aluno | null>(null);

  const ehGestora = papel === 'gestora';
  const ehRecepcionista = papel === 'recepcionista';

  const repoAlunos = useMemo(
    () => criarRepositorioAlunos(papel, profissionalId),
    [papel, profissionalId],
  );
  const repoFrequencia = useMemo(
    () => criarRepositorioFrequencia(papel, profissionalId),
    [papel, profissionalId],
  );

  const profissionalSemVinculo = perfilResolvido && papel === 'profissional' && !profissionalId;

  const dadosProntos = !autenticacaoAtiva || perfilResolvido;
  const dadosDaEquipeProntos = dadosProntos && !usuario?.anonimo;
  const precisaFrequencia = dadosProntos && (
    aba === 'attendance'
    || ehRecepcionista
    || lancamentoAberto !== null
    || alunoDaFicha !== null
    || alunoHistorico !== null
  );

  const { itens: alunosSemFicha, erro: erroAlunos } = useColecao(repoAlunos, dadosProntos);
  const { itens: alunosArquivadosSemFicha } = useColecaoArquivada(repoAlunos, dadosProntos);
  const { itens: instituicoes, erro: erroInstituicoes } = useColecao(repositorioInstituicoes, dadosProntos);
  const { itens: profissionais } = useColecao(repositorioProfissionais, dadosDaEquipeProntos);
  const { itens: atividades, carregando: atividadesCarregando } = useColecao(repositorioAtividades, dadosDaEquipeProntos);
  const { itens: registrosFrequencia } = useColecao(repoFrequencia, precisaFrequencia);
  const { itens: registrosHistoricoLocal } = useColecao(repositorioHistorico, dadosProntos && !usandoFirestore);
  const usuarios = useUsuarios(dadosProntos && papel === 'gestora');

  const { itens: instituicoesArquivadas } = useColecaoArquivada(repositorioInstituicoes, dadosProntos);
  const { itens: profissionaisArquivados } = useColecaoArquivada(repositorioProfissionais, dadosDaEquipeProntos);

  const idsAlunos = useMemo(
    () => [...alunosSemFicha, ...alunosArquivadosSemFicha].map((aluno) => aluno.id),
    [alunosSemFicha, alunosArquivadosSemFicha],
  );
  const fichasPorAluno = useFichas(idsAlunos, papel, dadosProntos);
  const alunos = useMemo(
    () => usandoFirestore
      ? alunosSemFicha.map((aluno) => combinarDadosAluno(aluno, fichasPorAluno[aluno.id]))
      : alunosSemFicha,
    [alunosSemFicha, fichasPorAluno],
  );
  const alunosArquivados = useMemo(
    () => usandoFirestore
      ? alunosArquivadosSemFicha.map((aluno) => combinarDadosAluno(aluno, fichasPorAluno[aluno.id]))
      : alunosArquivadosSemFicha,
    [alunosArquivadosSemFicha, fichasPorAluno],
  );

  const [mensagem, setMensagem] = useState<MensagemDialogo | null>(null);
  const [confirmacao, setConfirmacao] = useState<ConfirmacaoDialogo | null>(null);
  const [alunoEmEdicao, setAlunoEmEdicao] = useState<Aluno | null>(null);
  const [alunoParaChamar, setAlunoParaChamar] = useState<Aluno | null>(null);
  const [alunoParaArquivar, setAlunoParaArquivar] = useState<Aluno | null>(null);
  const [mostrarNovos, setMostrarNovos] = useState(false);
  const [mostrarOpcoesPdf, setMostrarOpcoesPdf] = useState(false);
  const [importando, setImportando] = useState(false);

  const historicoFirestore = useHistoricoAluno(
    alunoHistorico?.id ?? null,
    papel,
    Boolean(alunoHistorico) && dadosProntos,
  );
  const registrosHistorico = usandoFirestore ? historicoFirestore : registrosHistoricoLocal;

  const instituicoesOrdenadas = useMemo(() => ordenarPorNome(instituicoes), [instituicoes]);
  const estatisticas = useMemo(() => calcularEstatisticas(alunos, instituicoes), [alunos, instituicoes]);
  const instituicoesComContagem = useMemo(
    () => ordenarPorNome(contarPorInstituicao(instituicoes, alunos)),
    [instituicoes, alunos],
  );
  const nomeProfissionalPorId = useMemo(
    () => new Map(profissionais.map((p) => [p.id, p.nome])),
    [profissionais],
  );
  const nomeInstituicaoPorIdComArquivadas = useMemo(
    () => new Map([...instituicoes, ...instituicoesArquivadas].map((i) => [i.id, i.nome])),
    [instituicoes, instituicoesArquivadas],
  );
  const alunosNovos = useMemo(() => alunos.filter((a) => a.isNew), [alunos]);

  const veTodosAlunos = ehGestora || ehRecepcionista;
  const souResponsavel = (a: Aluno) => profissionalId != null && a.profissionalIds.includes(profissionalId);
  const alunosVisiveis = useMemo(
    () => (veTodosAlunos ? alunos : alunos.filter(souResponsavel)),
    [veTodosAlunos, alunos, profissionalId],
  );
  const alunosArquivadosVisiveis = useMemo(
    () => (veTodosAlunos ? alunosArquivados : alunosArquivados.filter(souResponsavel)),
    [veTodosAlunos, alunosArquivados, profissionalId],
  );

  const atividadesOrdenadas = useMemo(
    () => [...atividades].sort((a, b) => a.nome.localeCompare(b.nome)),
    [atividades],
  );

  const contagemNovosAnterior = useRef<number | null>(null);
  useEffect(() => {
    const anterior = contagemNovosAnterior.current;
    contagemNovosAnterior.current = alunosNovos.length;
    if (anterior !== null && alunosNovos.length > anterior) {
      tocarSomNotificacao();
    }
  }, [alunosNovos.length]);

  const semeouAtividades = useRef(false);
  useEffect(() => {
    if (!usandoFirestore || !dadosProntos || !ehGestora || atividadesCarregando || semeouAtividades.current) return;
    semeouAtividades.current = true;
    if (atividades.length > 0) return;
    (async () => {
      try {
        for (const padrao of ATIVIDADES_PADRAO) {
          await repositorioAtividades.criar(padrao);
        }
      } catch (err) {
        console.error('Erro ao semear atividades padrão', err);
      }
    })();
  }, [dadosProntos, ehGestora, atividadesCarregando, atividades.length]);

  const erroDados = perfilResolvido ? erroAlunos || erroInstituicoes : null;

  const avisar = useCallback((texto: string) => {
    setMensagem({ titulo: 'Atenção', texto, tipo: 'warning' });
  }, []);

  const reportarErro = (titulo: string, err: unknown) => {
    console.error(titulo, err);
    setMensagem({ titulo, texto: 'Ocorreu um erro. Tente novamente.', tipo: 'error' });
  };

  const aoCriarAlunoManual = async (formulario: FormularioAluno) => {
    try {
      await repoAlunos.criar({
        ...formulario,
        statusFono: formulario.necessidadeFono ? 'ESPERA' : null,
        statusPsi: formulario.necessidadePsi ? 'ESPERA' : null,
        statusMulti: formulario.necessidadeMulti ? 'ESPERA' : null,
        profissionalIds: [],
        isNew: false,
        enviadoPor: null,
        prioridade: null,
        motivoPrioridade: null,
        motivoArquivamento: null,
        ficha: null,
        fichaAssinada: null,
        diasFono: [],
        diasPsi: [],
        diasMulti: [],
      });
    } catch (err) {
      reportarErro('Erro ao guardar', err);
    }
  };

  const aoEnviarPeloPortal = async (envio: EnvioPortal): Promise<string | null> => {
    try {
      if (usandoFirestore) {
        const token = new URLSearchParams(window.location.search).get('token') ?? '';
        const { enviarEncaminhamento } = await import('./lib/portal-api');
        const resultado = await enviarEncaminhamento(token, envio);
        return resultado.alunoId;
      }

      const { prioridade, motivoPrioridade, ...dados } = envio;
      return await repoAlunos.criar({
        ...dados,
        statusFono: envio.necessidadeFono ? 'ESPERA' : null,
        statusPsi: envio.necessidadePsi ? 'ESPERA' : null,
        statusMulti: envio.necessidadeMulti ? 'ESPERA' : null,
        profissionalIds: [],
        isNew: true,
        enviadoPor: envio.enviadoPor,
        prioridade: prioridade || null,
        motivoPrioridade: motivoPrioridade || null,
        motivoArquivamento: null,
        fichaAssinada: null,
        diasFono: [],
        diasPsi: [],
        diasMulti: [],
      });
    } catch (err) {
      reportarErro('Erro ao enviar', err);
      return null;
    }
  };

  const aoAnexarFichaAssinada = async (alunoId: string, arquivo: File): Promise<boolean> => {
    try {
      const { lerFichaAssinada, ErroFichaAssinada } = await import('./lib/ficha-assinada');
      try {
        const fichaAssinada = await lerFichaAssinada(arquivo);
        if (usandoFirestore) {
          const token = new URLSearchParams(window.location.search).get('token') ?? '';
          const { anexarFichaAssinada } = await import('./lib/portal-api');
          await anexarFichaAssinada(token, alunoId, fichaAssinada);
        } else {
          await repoAlunos.atualizar(alunoId, { fichaAssinada });
        }
        return true;
      } catch (err) {
        if (err instanceof ErroFichaAssinada) {
          avisar(err.message);
          return false;
        }
        throw err;
      }
    } catch (err) {
      reportarErro('Erro ao anexar', err);
      avisar('Não foi possível anexar o PDF assinado. Tente novamente ou peça ao CEEAP para anexar.');
      return false;
    }
  };

  const registrarHistorico = async (id: string, dados: Partial<Aluno>, anterior: Aluno | undefined) => {
    const resumo = resumirAlteracoes(anterior, dados, {
      nomeInstituicaoPorId: nomeInstituicaoPorIdComArquivadas,
      nomeProfissionalPorId,
    });
    if (!resumo) return;
    try {
      const registro = {
        alunoId: id,
        autorUid: usuario?.uid ?? null,
        autorNome: nomeExibicao ?? 'Gestão',
        resumo,
      };
      if (usandoFirestore) {
        if (!usuario?.uid) throw new Error('Sessão da equipe não encontrada para registrar o histórico.');
        const [{ addDoc, collection }, { obterDb, obterOrgId }] = await Promise.all([
          import('firebase/firestore'),
          import('./lib/firebase'),
        ]);
        await addDoc(collection(obterDb(), 'orgs', obterOrgId(), 'alunos', id, 'historico'), {
          ...registro,
          criadoEm: new Date().toISOString(),
          arquivadoEm: null,
        });
      } else {
        await repositorioHistorico.criar(registro);
      }
    } catch (err) {
      reportarErro('Erro ao registrar histórico', err);
    }
  };

  const aoSalvarEdicao = async (id: string, dados: Partial<Aluno>) => {
    const anterior = alunos.find((a) => a.id === id);
    try {
      await repoAlunos.atualizar(id, dados);
      await registrarHistorico(id, dados, anterior);
    } catch (err) {
      reportarErro('Erro ao salvar', err);
    }
  };

  const aoArquivarAluno = (id: string) => {
    const aluno = alunos.find((a) => a.id === id);
    if (aluno) setAlunoParaArquivar(aluno);
  };

  const aoExcluirAluno = (id: string, nome: string) => {
    if (!ehGestora) return;
    setConfirmacao({
      titulo: 'Excluir criança permanentemente',
      texto: `${nome || 'Esta criança'} será apagada de vez, sem ir para Arquivados e sem histórico. Não dá para desfazer. Confirma?`,
      aoConfirmar: async () => {
        setConfirmacao(null);
        try {
          await excluirAlunoPermanente(id);
        } catch (err) {
          reportarErro('Erro ao excluir', err);
        }
      },
    });
  };

  const aoConfirmarArquivamento = async (motivo: string) => {
    if (!alunoParaArquivar) return;
    try {
      await repoAlunos.atualizar(alunoParaArquivar.id, { motivoArquivamento: motivo || null });
      await repoAlunos.arquivar(alunoParaArquivar.id);
      await registrarHistorico(alunoParaArquivar.id, { motivoArquivamento: motivo || null }, alunoParaArquivar);
    } catch (err) {
      reportarErro('Erro ao arquivar', err);
    }
  };

  const aoCriarInstituicao = async (nome: string, tipo: TipoInstituicao) => {
    try {
      await repositorioInstituicoes.criar({ nome, tipo });
    } catch (err) {
      reportarErro('Erro ao adicionar', err);
    }
  };

  const aoEditarInstituicao = async (id: string, nome: string, tipo: TipoInstituicao) => {
    try {
      await repositorioInstituicoes.atualizar(id, { nome, tipo });
    } catch (err) {
      reportarErro('Erro ao editar instituição', err);
    }
  };

  const aoCriarProfissional = async (nome: string, especialidade: EspecialidadeProfissional) => {
    try {
      await repositorioProfissionais.criar({ nome, especialidade });
    } catch (err) {
      reportarErro('Erro ao adicionar', err);
    }
  };

  const aoEditarProfissional = async (id: string, nome: string, especialidade: EspecialidadeProfissional) => {
    try {
      await repositorioProfissionais.atualizar(id, { nome, especialidade });
    } catch (err) {
      reportarErro('Erro ao editar', err);
    }
  };

  const aoCriarUsuario = async (dados: DadosNovoUsuario): Promise<boolean> => {
    try {
      await criarUsuarioComLogin(dados);
      setMensagem({
        titulo: 'Acesso criado',
        texto: `Conta de ${dados.nome} criada. Enviamos um link para a pessoa definir a própria senha.`,
        tipo: 'info',
      });
      return true;
    } catch (err) {
      if (err instanceof ErroCriacaoUsuario) {
        avisar(err.message);
      } else {
        reportarErro('Erro ao criar acesso', err);
      }
      return false;
    }
  };

  const aoRemoverUsuario = (uid: string, nome: string) => {
    if (uid === usuario?.uid) return;
    setConfirmacao({
      titulo: 'Excluir conta de acesso',
      texto: `A conta de ${nome || 'esta pessoa'} deixará de ter acesso ao painel. O login em si continua no Firebase (só um administrador remove o login por completo). Confirma?`,
      aoConfirmar: async () => {
        setConfirmacao(null);
        try {
          await removerUsuario(uid);
        } catch (err) {
          reportarErro('Erro ao excluir conta', err);
        }
      },
    });
  };

  const aoArquivarProfissional = (id: string) => {
    if (alunos.some((a) => a.profissionalIds.includes(id))) return;
    setConfirmacao({
      titulo: 'Confirmar arquivamento',
      texto: 'O profissional será arquivado. O histórico é preservado.',
      aoConfirmar: async () => {
        setConfirmacao(null);
        try {
          await repositorioProfissionais.arquivar(id);
        } catch (err) {
          reportarErro('Erro ao arquivar', err);
        }
      },
    });
  };

  const aoExcluirProfissional = (id: string, nome: string) => {
    if (!ehGestora) return;
    if (alunos.some((a) => a.profissionalIds.includes(id))) {
      avisar('Não dá para excluir profissional com alunos vinculados. Tire o vínculo antes.');
      return;
    }
    setConfirmacao({
      titulo: 'Excluir profissional permanentemente',
      texto: `${nome || 'Este profissional'} será apagado de vez, sem ir para Arquivados. Não dá para desfazer. Confirma?`,
      aoConfirmar: async () => {
        setConfirmacao(null);
        try {
          await excluirDocumentoPermanente('profissionais', id);
        } catch (err) {
          reportarErro('Erro ao excluir', err);
        }
      },
    });
  };

  const aoCriarAtividade = async (nome: string, contaPresenca: boolean, mensagemLembrete: string) => {
    try {
      await repositorioAtividades.criar({ nome, contaPresenca, mensagemLembrete });
    } catch (err) {
      reportarErro('Erro ao criar atividade', err);
    }
  };

  const aoEditarAtividade = async (id: string, nome: string, contaPresenca: boolean, mensagemLembrete: string) => {
    try {
      await repositorioAtividades.atualizar(id, { nome, contaPresenca, mensagemLembrete });
    } catch (err) {
      reportarErro('Erro ao editar atividade', err);
    }
  };

  const aoArquivarAtividade = (id: string) => {
    setConfirmacao({
      titulo: 'Excluir Atividade',
      texto: 'A atividade sairá da lista de seleção. Lançamentos antigos que já a usaram são preservados.',
      aoConfirmar: async () => {
        setConfirmacao(null);
        try {
          await repositorioAtividades.arquivar(id);
        } catch (err) {
          reportarErro('Erro ao excluir atividade', err);
        }
      },
    });
  };

  const aoArquivarInstituicao = (id: string) => {
    if (alunos.some((a) => a.instituicaoId === id)) return;
    setConfirmacao({
      titulo: 'Confirmar arquivamento',
      texto: 'A instituição será arquivada. O histórico é preservado.',
      aoConfirmar: async () => {
        setConfirmacao(null);
        try {
          await repositorioInstituicoes.arquivar(id);
        } catch (err) {
          reportarErro('Erro ao arquivar', err);
        }
      },
    });
  };

  const aoDesarquivarAluno = async (id: string) => {
    try {
      await repoAlunos.desarquivar(id);
    } catch (err) {
      reportarErro('Erro ao restaurar', err);
    }
  };

  const aoDesarquivarInstituicao = async (id: string) => {
    try {
      await repositorioInstituicoes.desarquivar(id);
    } catch (err) {
      reportarErro('Erro ao restaurar', err);
    }
  };

  const aoDesarquivarProfissional = async (id: string) => {
    try {
      await repositorioProfissionais.desarquivar(id);
    } catch (err) {
      reportarErro('Erro ao restaurar', err);
    }
  };

  const aoImportarArquivo = async (arquivo: File) => {
    setImportando(true);
    try {
      const { executarImportacao, lerArquivoComoTexto } = await import('./lib/importacao');
      const texto = await lerArquivoComoTexto(arquivo);
      const resumo = await executarImportacao(
        texto,
        alunos,
        instituicoes,
        repoAlunos,
        repositorioInstituicoes,
      );
      setMensagem({
        titulo: 'Importação Concluída',
        texto: `Instituições criadas: ${resumo.instituicoesCriadas}. Crianças novas: ${resumo.alunosCriados}. Atualizadas: ${resumo.alunosAtualizados}.`,
        tipo: 'info',
      });
    } catch (err) {
      reportarErro('Erro na Importação', err);
    } finally {
      setImportando(false);
    }
  };

  const aoSalvarLancamento = async (resultado: ResultadoLancamento) => {
    if (!lancamentoAberto) return;
    try {
      for (const sessao of resultado.sessoes) {
        const { registroExistenteId, ...dados } = sessao;
        if (registroExistenteId) {
          await repoFrequencia.atualizar(registroExistenteId, dados);
        } else {
          await repoFrequencia.criar({
            ...dados,
            alunoId: lancamentoAberto.aluno.id,
            data: lancamentoAberto.data,
          });
        }
      }
      for (const id of resultado.removidos) {
        await repoFrequencia.arquivar(id);
      }
    } catch (err) {
      reportarErro('Erro ao lançar frequência', err);
    }
  };

  const aoSalvarFrequenciaMensal = async (resultado: ResultadoMensal) => {
    try {
      for (const item of resultado.itens) {
        if (item.registroExistenteId) {
          await repoFrequencia.atualizar(item.registroExistenteId, item.lancamento);
        } else {
          await repoFrequencia.criar({ ...item.lancamento, alunoId: item.alunoId, data: item.data });
        }
      }
      for (const id of resultado.removidos) {
        await repoFrequencia.arquivar(id);
      }
    } catch (err) {
      reportarErro('Erro ao lançar frequência', err);
    }
  };

  const aoGerarRelatorioFrequencia = async (inicio: string, fim: string) => {
    try {
      const { gerarRelatorioFrequenciaPdf } = await import('./lib/relatorio-pdf');
      gerarRelatorioFrequenciaPdf({
        alunos,
        instituicoes,
        nomeProfissionalPorId,
        registros: registrosFrequencia,
        inicio,
        fim,
      });
    } catch (err) {
      if (err instanceof Error && /dynamically imported module|Failed to fetch/i.test(err.message)) {
        avisar('O sistema foi atualizado. Recarregue a página (Ctrl+Shift+R) e gere o relatório de novo.');
        return;
      }
      reportarErro('Erro no PDF', err);
    }
  };

  const aoGerarPdf = async (tipo: TipoRelatorio) => {
    setMostrarOpcoesPdf(false);
    try {
      const { gerarRelatorioPdf } = await import('./lib/relatorio-pdf');
      gerarRelatorioPdf(tipo, { alunos, instituicoes, nomeProfissionalPorId });
    } catch (err) {
      reportarErro('Erro no PDF', err);
    }
  };

  if (acaoAuth.modo === 'resetPassword' && acaoAuth.oobCode) {
    return (
      <TelaRedefinirSenha
        oobCode={acaoAuth.oobCode}
        aoConcluir={() => window.location.replace(window.location.pathname)}
      />
    );
  }

  if (aba === 'portal') {
    return (
      <>
        <Dialogos mensagem={mensagem} confirmacao={confirmacao} aoFecharMensagem={() => setMensagem(null)} aoCancelarConfirmacao={() => setConfirmacao(null)} />
        <TelaPortalEscola
          instituicoes={instituicoesOrdenadas}
          aoEnviar={aoEnviarPeloPortal}
          aoAnexarFichaAssinada={aoAnexarFichaAssinada}
          aoAvisar={avisar}
        />
        <BotaoAcessibilidade />
      </>
    );
  }

  if (autenticacaoAtiva && (verificando || (usuario != null && !perfilResolvido))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (autenticacaoAtiva && (!usuario || usuario.anonimo)) {
    return (
      <>
        <TelaLogin />
        <BotaoAcessibilidade />
      </>
    );
  }

  const abasPermitidas: Aba[] = ehGestora
    ? [
        'dashboard',
        'children',
        'institutions',
        'professionals',
        'activities',
        'attendance',
        'archived',
        'portal',
        ...(usandoFirestore ? (['users'] as Aba[]) : []),
      ]
    : ehRecepcionista
      ? ['attendance']
      : ['children', 'attendance', 'archived'];
  const abaPadrao: Aba = ehGestora ? 'dashboard' : ehRecepcionista ? 'attendance' : 'children';
  const abaAtiva: Aba = abasPermitidas.includes(aba as Aba) ? (aba as Aba) : abaPadrao;

  return (
    <div className="relative font-sans text-slate-800">
      <BotaoAcessibilidade />
      <Dialogos mensagem={mensagem} confirmacao={confirmacao} aoFecharMensagem={() => setMensagem(null)} aoCancelarConfirmacao={() => setConfirmacao(null)} />

      {alunoEmEdicao && (
        <ModalEditarAluno
          aluno={alunoEmEdicao}
          instituicoes={instituicoesOrdenadas}
          profissionais={profissionais}
          atividades={atividadesOrdenadas}
          ehGestora={ehGestora}
          profissionalIdAtual={profissionalId}
          aoSalvar={aoSalvarEdicao}
          aoFechar={() => setAlunoEmEdicao(null)}
          aoAvisar={avisar}
          aoVerHistorico={() => setAlunoHistorico(alunoEmEdicao)}
        />
      )}

      {alunoParaChamar && (
        <ModalChamarAvaliacao
          aluno={alunoParaChamar}
          aoSalvar={aoSalvarEdicao}
          aoFechar={() => setAlunoParaChamar(null)}
          aoAvisar={avisar}
        />
      )}

      {lancamentoAberto && (
        <ModalLancarFrequencia
          aluno={lancamentoAberto.aluno}
          data={lancamentoAberto.data}
          registrosExistentes={registrosDoAlunoNaData(registrosFrequencia, lancamentoAberto.aluno.id, lancamentoAberto.data)}
          profissionais={profissionais}
          atividades={atividadesOrdenadas}
          aoSalvar={aoSalvarLancamento}
          aoFechar={() => setLancamentoAberto(null)}
        />
      )}

      {alunoDaFicha && (
        <ModalFichaFrequencia
          aluno={alunoDaFicha}
          registros={registrosFrequencia}
          profissionais={profissionais}
          aoFechar={() => setAlunoDaFicha(null)}
        />
      )}

      {alunoParaArquivar && (
        <ModalArquivarAluno
          aluno={alunoParaArquivar}
          aoConfirmar={aoConfirmarArquivamento}
          aoFechar={() => setAlunoParaArquivar(null)}
        />
      )}

      {alunoHistorico && (
        <ModalHistoricoAluno
          aluno={alunoHistorico}
          instituicoes={[...instituicoes, ...instituicoesArquivadas]}
          profissionais={[...profissionais, ...profissionaisArquivados]}
          registros={registrosFrequencia}
          historico={registrosHistorico}
          aoFechar={() => setAlunoHistorico(null)}
        />
      )}

      {mostrarNovos && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[70] backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-3xl max-h-[85vh] relative animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Bell className="w-6 h-6 text-red-600" /> Novos Encaminhamentos
                <span className="bg-red-100 text-red-700 text-sm py-1 px-3 rounded-full ml-2 font-bold">{alunosNovos.length}</span>
              </h3>
              <button onClick={() => setMostrarNovos(false)} className="text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
            </div>
            <div className="overflow-y-auto pr-2 space-y-4">
              {alunosNovos.length === 0 ? (
                <div className="text-center py-8 text-slate-500 font-medium">Nenhum aluno novo.</div>
              ) : (
                alunosNovos.map((aluno) => {
                  const inst = instituicoes.find((i) => i.id === aluno.instituicaoId);
                  return (
                    <div key={aluno.id} className="border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-red-200 bg-red-50/30 transition-colors shadow-sm">
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <span className="font-bold text-slate-900 text-lg">{aluno.nome}</span>
                          <span className="bg-red-500 text-white font-black text-[10px] px-2 py-0.5 rounded-full animate-pulse">Novo</span>
                        </div>
                        <p className="text-sm text-slate-600 mb-3">{inst ? inst.nome : 'Instituição Desconhecida'} • Ficha Recebida Recente</p>
                        <div className="flex flex-wrap gap-2">
                          {aluno.necessidadeFono && <span className="px-2 py-1 bg-blue-100 text-blue-800 text-[10px] rounded font-bold">FONOAUDIOLOGIA</span>}
                          {aluno.necessidadePsi && <span className="px-2 py-1 bg-purple-100 text-purple-800 text-[10px] rounded font-bold">PSICOLOGIA</span>}
                          {aluno.necessidadeMulti && <span className="px-2 py-1 bg-emerald-100 text-emerald-800 text-[10px] rounded font-bold">MULTIDISCIPLINAR</span>}
                        </div>
                      </div>
                      <div className="flex gap-2 w-full md:w-auto mt-2 md:mt-0">
                        <button onClick={() => { setMostrarNovos(false); setAlunoEmEdicao(aluno); }} className="bg-red-100 hover:bg-red-200 text-red-700 px-5 py-2.5 rounded-xl font-bold flex-1 md:flex-none flex items-center justify-center gap-2 w-full"><Edit2 className="w-4 h-4" /> Analisar Ficha</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {mostrarOpcoesPdf && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 backdrop-blur-sm p-4">
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-lg animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-xl font-bold text-slate-800 mb-2">Selecione o Relatório</h3>
            <p className="text-slate-500 mb-6 text-sm">Escolha como pretende organizar os dados para o PDF.</p>

            <div className="space-y-4 mb-6">
              <button onClick={() => aoGerarPdf('detailed_grouped')} className="w-full text-left p-4 rounded-2xl border-2 border-slate-100 hover:border-emerald-500 hover:bg-emerald-50 transition-all flex items-start gap-4 group">
                <div className="bg-slate-100 group-hover:bg-emerald-100 p-3 rounded-xl transition-colors shrink-0"><Building className="w-6 h-6 text-slate-600 group-hover:text-emerald-600" /></div>
                <div>
                  <span className="block font-bold text-slate-800 text-lg">Detalhado por escola / CMEI</span>
                  <span className="block text-sm text-slate-500 mt-1">Lista todas as escolas em ordem, com a quantidade em cada modalidade e os alunos por nome. (Paisagem)</span>
                </div>
              </button>

              <button onClick={() => aoGerarPdf('detailed_general')} className="w-full text-left p-4 rounded-2xl border-2 border-slate-100 hover:border-indigo-500 hover:bg-indigo-50 transition-all flex items-start gap-4 group">
                <div className="bg-slate-100 group-hover:bg-indigo-100 p-3 rounded-xl transition-colors shrink-0"><List className="w-6 h-6 text-slate-600 group-hover:text-indigo-600" /></div>
                <div>
                  <span className="block font-bold text-slate-800 text-lg">Detalhado geral</span>
                  <span className="block text-sm text-slate-500 mt-1">Lista contínua de todos os alunos, independentemente da instituição. (Paisagem)</span>
                </div>
              </button>
            </div>
            <button onClick={() => setMostrarOpcoesPdf(false)} className="w-full py-3 text-slate-500 hover:bg-slate-100 hover:text-slate-700 rounded-xl font-medium transition-colors">Cancelar</button>
          </div>
        </div>
      )}

      {importando && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white p-8 rounded-2xl shadow-2xl flex flex-col items-center">
            <div className="animate-spin rounded-full h-14 w-14 border-b-4 border-indigo-600 mb-4"></div>
            <p className="text-xl font-bold text-slate-800">A ler a Planilha...</p>
            <p className="text-sm text-slate-500 mt-2 text-center max-w-xs">Mapeando escolas e crianças. Isto pode demorar alguns segundos.</p>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-slate-50 p-4 md:p-8">
        <div className="max-w-6xl mx-auto mb-6">
          {profissionalSemVinculo && (
            <div className="mb-4 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-800 text-sm font-medium">
              Seu perfil de profissional ainda não tem um profissional vinculado. Peça à gestão para preencher o campo <strong>profissionalId</strong> no seu usuário.
            </div>
          )}
          {erroDados && (
            <div className="mb-4 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-800 text-sm font-medium">
              Falha ao carregar dados: {erroDados.message}
            </div>
          )}

          {autenticacaoAtiva && !perfilConfigurado && (
            <div className="mb-4 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-800 text-sm font-medium">
              Seu perfil de acesso ainda não foi configurado. Fale com a coordenação para liberar suas crianças.
            </div>
          )}

          {ehGestora && alunosNovos.length > 0 && (
            <div className="mb-4 bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between shadow-sm animate-in slide-in-from-top-4">
              <div className="flex items-center gap-3">
                <div className="bg-red-100 p-2 rounded-full animate-bounce"><Bell className="w-6 h-6 text-red-600" /></div>
                <div>
                  <h3 className="text-red-800 font-bold text-lg">Novos encaminhamentos recebidos!</h3>
                  <p className="text-red-600 text-sm">As escolas enviaram {alunosNovos.length} novo(s) encaminhamento(s) pelo Portal. Clique para analisar a fila.</p>
                </div>
              </div>
              <button onClick={() => setMostrarNovos(true)} className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-xl font-bold transition-all shadow-sm whitespace-nowrap">Ver alunos novos</button>
            </div>
          )}

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-3"><School className="w-8 h-8 text-blue-600" /> Gestão de Fila - CEEAP</h1>
              <p className="text-slate-500 mt-1">Controle de triagem de encaminhamentos especiais</p>
            </div>
            <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto md:items-center">
              {ehGestora && (
                <button onClick={() => setMostrarOpcoesPdf(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-medium transition-colors flex items-center gap-2 shadow-sm w-full md:w-auto justify-center">
                  <Printer className="w-5 h-5" /> Descarregar Relatório (PDF)
                </button>
              )}
              {autenticacaoAtiva && usuario && (
                <button
                  onClick={() => { void sair(); }}
                  title={usuario.email ?? 'Sessão ativa'}
                  className="flex items-center gap-2 px-4 py-3 rounded-xl font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-colors w-full md:w-auto justify-center"
                >
                  <LogOut className="w-5 h-5" /> Sair
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-between items-center mt-6 bg-slate-200/50 p-1.5 rounded-xl overflow-x-auto gap-4">
            <div className="flex gap-2">
              {ehGestora && <button onClick={() => setAba('dashboard')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'dashboard' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><LayoutDashboard className="w-5 h-5" /> Visão geral</button>}
              <button onClick={() => setAba('children')} className={`relative flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'children' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}>
                <ListTodo className="w-5 h-5" /> Lista de crianças
                {ehGestora && alunosNovos.length > 0 && <span className="absolute top-2 right-2 flex w-3 h-3"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span><span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span></span>}
              </button>
              {ehGestora && <button onClick={() => setAba('institutions')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'institutions' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><Building className="w-5 h-5" /> Escolas / CMEIs</button>}
              {ehGestora && <button onClick={() => setAba('professionals')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'professionals' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><Stethoscope className="w-5 h-5" /> Profissionais</button>}
              {ehGestora && <button onClick={() => setAba('activities')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'activities' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><List className="w-5 h-5" /> Atividades</button>}
              <button onClick={() => setAba('attendance')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'attendance' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><CalendarCheck className="w-5 h-5" /> Frequência</button>
              {!ehRecepcionista && <button onClick={() => setAba('archived')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'archived' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><ArchiveRestore className="w-5 h-5" /> Arquivados</button>}
              {ehGestora && usandoFirestore && <button onClick={() => setAba('users')} className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${abaAtiva === 'users' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/50'}`}><UserCog className="w-5 h-5" /> Acessos</button>}
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto">
          {abaAtiva === 'dashboard' && (
            <TelaDashboard estatisticas={estatisticas} instituicoesComContagem={instituicoesComContagem} />
          )}

          {abaAtiva === 'children' && (
            <TelaAlunos
              alunos={alunosVisiveis}
              alunosArquivados={alunosArquivadosVisiveis}
              ehGestora={ehGestora}
              podeAbrirEdicao={!ehRecepcionista}
              instituicoes={instituicoesOrdenadas}
              nomeProfissionalPorId={nomeProfissionalPorId}
              termoBusca={termoBusca}
              aoMudarBusca={setTermoBusca}
              filtroInstituicao={filtroInstituicao}
              aoMudarFiltroInstituicao={setFiltroInstituicao}
              filtroSituacao={filtroSituacao}
              aoMudarFiltroSituacao={setFiltroSituacao}
              aoCriarManual={aoCriarAlunoManual}
              aoArquivar={aoArquivarAluno}
              aoDesarquivar={aoDesarquivarAluno}
              aoExcluir={aoExcluirAluno}
              aoAbrirEdicao={setAlunoEmEdicao}
              aoChamarAvaliacao={setAlunoParaChamar}
              aoImportarArquivo={aoImportarArquivo}
              importando={importando}
              aoAvisar={avisar}
            />
          )}

          {abaAtiva === 'institutions' && (
            <TelaInstituicoes
              instituicoesComContagem={instituicoesComContagem}
              aoCriar={aoCriarInstituicao}
              aoEditar={aoEditarInstituicao}
              aoArquivar={aoArquivarInstituicao}
            />
          )}

          {abaAtiva === 'professionals' && (
            <TelaProfissionais
              profissionais={profissionais}
              alunos={alunos}
              aoCriar={aoCriarProfissional}
              aoEditar={aoEditarProfissional}
              aoArquivar={aoArquivarProfissional}
              aoExcluir={aoExcluirProfissional}
            />
          )}

          {abaAtiva === 'activities' && (
            <TelaAtividades
              atividades={atividadesOrdenadas}
              aoCriar={aoCriarAtividade}
              aoEditar={aoEditarAtividade}
              aoArquivar={aoArquivarAtividade}
            />
          )}

          {abaAtiva === 'attendance' && (
            <TelaFrequencia
              alunos={alunosVisiveis}
              instituicoes={instituicoesOrdenadas}
              profissionais={profissionais}
              registros={registrosFrequencia}
              alunosArquivados={alunosArquivadosVisiveis}
              atividades={atividadesOrdenadas}
              ehGestora={ehGestora}
              aoCriarAtividade={ehGestora ? aoCriarAtividade : undefined}
              aoLancar={(aluno, data) => setLancamentoAberto({ aluno, data })}
              aoAbrirFicha={setAlunoDaFicha}
              aoGerarRelatorio={aoGerarRelatorioFrequencia}
              aoSalvarMensal={aoSalvarFrequenciaMensal}
            />
          )}

          {abaAtiva === 'archived' && (
            <TelaArquivados
              alunos={alunosArquivadosVisiveis}
              instituicoes={ehGestora ? instituicoesArquivadas : []}
              profissionais={ehGestora ? profissionaisArquivados : []}
              nomeInstituicaoPorId={nomeInstituicaoPorIdComArquivadas}
              ehGestora={ehGestora}
              aoVerHistorico={setAlunoHistorico}
              aoDesarquivarAluno={aoDesarquivarAluno}
              aoDesarquivarInstituicao={aoDesarquivarInstituicao}
              aoDesarquivarProfissional={aoDesarquivarProfissional}
            />
          )}

          {abaAtiva === 'users' && (
            <TelaUsuarios
              usuarios={usuarios}
              profissionais={profissionais}
              aoCriar={aoCriarUsuario}
              aoRemover={aoRemoverUsuario}
              uidAtual={usuario?.uid ?? null}
            />
          )}
        </div>
      </div>
    </div>
  );
}
