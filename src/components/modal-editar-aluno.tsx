import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Bell, CalendarPlus, CheckCircle, Download, Edit2, ExternalLink, FileCheck, FileSignature, History, Save, Trash2, Upload, X } from 'lucide-react';
import { AREA_DA_ESPECIALIDADE, DIAS_ATENDIMENTO, LIMITE_PROFISSIONAIS_POR_ALUNO, ROTULO_ESPECIALIDADE, type AgendaProfissional, type Aluno, type Atividade, type DiaSemana, type Instituicao, type Necessidade, type Profissional, type StatusAluno } from '../types/dominio';
import { ajustarStatusPorNecessidade, normalizarNome, temNecessidade } from '../lib/alunos-util';
import { montarLinkGoogleCalendar } from '../lib/google-calendar';
import { dataDeHoje } from '../lib/frequencia-util';
import { aplicarMascaraTelefone } from '../lib/mascaras';

const ENDERECO_CEEAP = 'CEEAP - Avenida Paraná esq. com Av. Arnaldo Busato, 1321 - Centro - Santa Helena/PR';

interface ModalEditarAlunoProps {
  aluno: Aluno;
  instituicoes: Instituicao[];
  profissionais: Profissional[];
  atividades: Atividade[];
  ehGestora: boolean;
  profissionalIdAtual: string | null;
  aoSalvar: (id: string, dados: Partial<Aluno>) => Promise<void>;
  aoFechar: () => void;
  aoAvisar: (texto: string) => void;
  aoVerHistorico: () => void;
}

interface LinhaStatusAreaProps {
  rotulo: string;
  habilitada: boolean;
  status: StatusAluno | null;
  disabledHabilitada?: boolean;
  disabledStatus?: boolean;
  aoMudarHabilitada: (marcada: boolean) => void;
  aoMudarStatus: (status: StatusAluno) => void;
  corCheckbox: string;
}

function LinhaStatusArea({ rotulo, habilitada, status, disabledHabilitada = false, disabledStatus = false, aoMudarHabilitada, aoMudarStatus, corCheckbox }: LinhaStatusAreaProps) {
  return (
    <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-slate-200">
      <label className="flex items-center gap-3 flex-1 cursor-pointer">
        <input type="checkbox" checked={habilitada} disabled={disabledHabilitada} onChange={(e) => aoMudarHabilitada(e.target.checked)} className={`w-5 h-5 rounded ${corCheckbox}`} />
        <span className="text-sm font-semibold">{rotulo}</span>
      </label>
      {habilitada && (
        <select
          aria-label={`Estado de ${rotulo}`}
          value={status ?? 'ESPERA'}
          disabled={disabledStatus}
          onChange={(e) => aoMudarStatus(e.target.value as StatusAluno)}
          className={`text-[11px] font-bold px-2.5 py-1.5 rounded-full border-none focus:ring-2 cursor-pointer ${status === 'ESPERA' ? 'bg-orange-100 text-orange-800' : status === 'ATENDIMENTO' ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-600'}`}
        >
          <option value="ESPERA">Espera</option>
          <option value="ATENDIMENTO">Atendimento</option>
          <option value="CONCLUIDO">Concluído</option>
        </select>
      )}
    </div>
  );
}

export function ModalEditarAluno({ aluno, instituicoes, profissionais, atividades, ehGestora, profissionalIdAtual, aoSalvar, aoFechar, aoAvisar, aoVerHistorico }: ModalEditarAlunoProps) {
  const ehProfissional = !ehGestora;
  const especialidadeAtual = profissionais.find((profissional) => profissional.id === profissionalIdAtual)?.especialidade;
  const areaProfissionalAtual = especialidadeAtual ? AREA_DA_ESPECIALIDADE[especialidadeAtual] : null;
  const podeEditarAgenda = (profId: string): boolean =>
    ehGestora || profissionalIdAtual === profId;
  const [rascunho, setRascunho] = useState<Aluno>(aluno);
  const atualizarAgenda = (profId: string, patch: Partial<AgendaProfissional>) => {
    const atual: AgendaProfissional = rascunho.agendaPorProfissional?.[profId] ?? { dias: [], hora: '', tipo: 'Atendimento' };
    setRascunho({
      ...rascunho,
      agendaPorProfissional: { ...rascunho.agendaPorProfissional, [profId]: { ...atual, ...patch } },
    });
  };
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [anexando, setAnexando] = useState(false);
  const inputAnexoRef = useRef<HTMLInputElement>(null);
  const [dataAgendamento, setDataAgendamento] = useState('');
  const [horaAgendamento, setHoraAgendamento] = useState('');
  const [duracaoAgendamento, setDuracaoAgendamento] = useState(45);

  const temAreaEmAtendimento = [rascunho.statusFono, rascunho.statusPsi, rascunho.statusMulti].includes('ATENDIMENTO');

  const aoAbrirCalendario = () => {
    if (!dataAgendamento || !horaAgendamento) {
      aoAvisar('Preencha a data e a hora do agendamento.');
      return;
    }
    const nomeInstituicao = instituicoes.find((i) => i.id === rascunho.instituicaoId)?.nome || 'Desconhecida';
    const link = montarLinkGoogleCalendar({
      titulo: `${rascunho.nome} - ${nomeInstituicao}`,
      data: dataAgendamento,
      hora: horaAgendamento,
      duracaoMinutos: duracaoAgendamento,
      detalhes: '',
      local: ENDERECO_CEEAP,
      recorrenciaSemanal: true,
    });
    window.open(link, '_blank', 'noopener');
  };

  const aoSelecionarAnexo = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    setAnexando(true);
    try {
      const { lerFichaAssinada, ErroFichaAssinada } = await import('../lib/ficha-assinada');
      try {
        const fichaAssinada = await lerFichaAssinada(arquivo);
        await aoSalvar(aluno.id, { fichaAssinada });
        setRascunho((atual) => ({ ...atual, fichaAssinada }));
      } catch (err) {
        if (err instanceof ErroFichaAssinada) aoAvisar(err.message);
        else throw err;
      }
    } catch {
      aoAvisar('Erro ao anexar a ficha assinada.');
    } finally {
      setAnexando(false);
    }
  };

  const aoBaixarAssinada = async () => {
    if (!rascunho.fichaAssinada) return;
    const { baixarFichaAssinada } = await import('../lib/ficha-assinada');
    baixarFichaAssinada(rascunho.fichaAssinada);
  };

  const aoRemoverAssinada = async () => {
    await aoSalvar(aluno.id, { fichaAssinada: null });
    setRascunho((atual) => ({ ...atual, fichaAssinada: null }));
  };

  const aoGerarFichaPdf = async (modo: 'baixar' | 'visualizar') => {
    if (!aluno.ficha) return;
    setGerandoPdf(true);
    try {
      const { gerarFichaEncaminhamentoPdf, visualizarFichaEncaminhamentoPdf } = await import('../lib/ficha-encaminhamento-pdf');
      const dados = {
        nome: aluno.nome,
        nomeEscola: instituicoes.find((i) => i.id === aluno.instituicaoId)?.nome || '',
        ficha: aluno.ficha,
        prioridade: aluno.prioridade,
        motivoPrioridade: aluno.motivoPrioridade,
      };
      if (modo === 'baixar') gerarFichaEncaminhamentoPdf(dados);
      else visualizarFichaEncaminhamentoPdf(dados);
    } catch {
      aoAvisar('Não foi possível gerar o PDF da ficha.');
    } finally {
      setGerandoPdf(false);
    }
  };

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    if (ehProfissional) {
      if (!profissionalIdAtual) {
        aoAvisar('O perfil profissional não está vinculado a uma especialidade. Peça à gestão para revisar seu acesso.');
        return;
      }
      const dados: Partial<Aluno> = { observacoes: rascunho.observacoes };
      const agendaAnterior = aluno.agendaPorProfissional?.[profissionalIdAtual] ?? { dias: [], hora: '', tipo: 'Atendimento' };
      const agendaAtual = rascunho.agendaPorProfissional?.[profissionalIdAtual] ?? agendaAnterior;
      if (JSON.stringify(agendaAnterior) !== JSON.stringify(agendaAtual)) {
        dados.agendaPorProfissional = { [profissionalIdAtual]: agendaAtual };
      }
      if (areaProfissionalAtual === 'FONO' && aluno.statusFono !== rascunho.statusFono) {
        dados.statusFono = rascunho.statusFono;
      }
      if (areaProfissionalAtual === 'PSI' && aluno.statusPsi !== rascunho.statusPsi) {
        dados.statusPsi = rascunho.statusPsi;
      }
      if (areaProfissionalAtual === 'MULTI' && aluno.statusMulti !== rascunho.statusMulti) {
        dados.statusMulti = rascunho.statusMulti;
      }
      await aoSalvar(aluno.id, dados);
      aoFechar();
      return;
    }
    if (!rascunho.nome.trim() || !rascunho.instituicaoId || !temNecessidade(rascunho)) {
      aoAvisar('Preencha os dados obrigatórios.');
      return;
    }
    const agenda = rascunho.agendaPorProfissional ?? {};
    const diasDaArea = (area: Necessidade): DiaSemana[] => {
      const set = new Set<DiaSemana>();
      for (const id of rascunho.profissionalIds) {
        const prof = profissionais.find((p) => p.id === id);
        if (!prof || AREA_DA_ESPECIALIDADE[prof.especialidade] !== area) continue;
        (agenda[id]?.dias ?? []).forEach((d) => set.add(d));
      }
      return [...set].sort((a, b) => a - b);
    };
    await aoSalvar(aluno.id, {
      nome: normalizarNome(rascunho.nome),
      instituicaoId: rascunho.instituicaoId,
      necessidadeFono: rascunho.necessidadeFono,
      necessidadePsi: rascunho.necessidadePsi,
      necessidadeMulti: rascunho.necessidadeMulti,
      ...ajustarStatusPorNecessidade(rascunho),
      profissionalIds: rascunho.profissionalIds,
      agendaPorProfissional: agenda,
      diasFono: diasDaArea('FONO'),
      diasPsi: diasDaArea('PSI'),
      diasMulti: diasDaArea('MULTI'),
      telefone: rascunho.telefone ?? rascunho.ficha?.telefone ?? '',
      observacoes: rascunho.observacoes,
      isNew: false,
    });
    aoFechar();
  };

  const alternarProfissional = (id: string, marcado: boolean) => {
    if (marcado) {
      if (rascunho.profissionalIds.length >= LIMITE_PROFISSIONAIS_POR_ALUNO) {
        aoAvisar(`Limite de ${LIMITE_PROFISSIONAIS_POR_ALUNO} profissionais por criança atingido.`);
        return;
      }
      setRascunho({ ...rascunho, profissionalIds: [...rascunho.profissionalIds, id] });
    } else {
      setRascunho({ ...rascunho, profissionalIds: rascunho.profissionalIds.filter((p) => p !== id) });
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl flex flex-col w-full max-w-5xl my-4 sm:my-8 max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)] relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <div className="p-5 sm:p-6 md:p-8 pb-0 shrink-0">
        <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6 pr-12">
          <h3 className="text-2xl font-bold text-slate-800 flex items-center gap-2 flex-1"><Edit2 className="w-6 h-6 text-indigo-600" /> Cadastro e Acompanhamento do Aluno</h3>
          <button
            type="button"
            onClick={aoVerHistorico}
            className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors shrink-0"
          >
            <History className="w-4 h-4" /> Histórico
          </button>
          {aluno.ficha && (
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => { void aoGerarFichaPdf('visualizar'); }}
                disabled={gerandoPdf}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors disabled:opacity-60"
              >
                <FileCheck className="w-4 h-4" /> Ver Ficha
              </button>
              <button
                type="button"
                onClick={() => { void aoGerarFichaPdf('baixar'); }}
                disabled={gerandoPdf}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors disabled:opacity-60"
              >
                <Download className="w-4 h-4" /> Baixar
              </button>
            </div>
          )}
        </div>

        {ehGestora && aluno.isNew && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3 shadow-sm">
            <Bell className="w-6 h-6 text-red-600 shrink-0" />
            <p className="text-sm text-red-800">
              <strong>Novo encaminhamento:</strong> Verifique os dados enviados pela escola e clique em <strong>"Aceitar Encaminhamento"</strong> no final da página.
              {aluno.enviadoPor && <> Enviado por: <strong>{aluno.enviadoPor}</strong>.</>}
            </p>
          </div>
        )}
        </div>

        <form onSubmit={aoSubmeter} className="space-y-5 overflow-y-auto min-h-0 p-5 sm:p-6 md:p-8 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Nome da criança *</label>
              <input type="text" required value={rascunho.nome} readOnly={!ehGestora} onChange={(e) => setRascunho({ ...rascunho, nome: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none read-only:bg-slate-100" />
            </div>
            <div>
              <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Instituição escolar *</label>
              <select required value={rascunho.instituicaoId} disabled={!ehGestora} onChange={(e) => setRascunho({ ...rascunho, instituicaoId: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 bg-white outline-none disabled:bg-slate-100">
                {instituicoes.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Telefone (WhatsApp) <span className="font-normal normal-case text-slate-400">— usado nos lembretes de atendimento</span></label>
              <input type="tel" inputMode="numeric" value={rascunho.telefone ?? rascunho.ficha?.telefone ?? ''} readOnly={!ehGestora} onChange={(e) => setRascunho({ ...rascunho, telefone: aplicarMascaraTelefone(e.target.value) })} placeholder="(45) 99999-9999" className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none read-only:bg-slate-100" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="space-y-5">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <label className="block text-xs font-bold tracking-wide text-slate-600 mb-3">Necessidades e estado por área *</label>
            <div className="flex flex-col gap-2">
              <LinhaStatusArea
                rotulo="Fonoaudiólogo"
                habilitada={rascunho.necessidadeFono}
                status={rascunho.statusFono}
                disabledHabilitada={!ehGestora}
                disabledStatus={!ehGestora && areaProfissionalAtual !== 'FONO'}
                aoMudarHabilitada={(marcada) => setRascunho({ ...rascunho, necessidadeFono: marcada, statusFono: marcada ? (rascunho.statusFono ?? 'ESPERA') : null })}
                aoMudarStatus={(status) => setRascunho({ ...rascunho, statusFono: status })}
                corCheckbox="text-blue-600"
              />
              <LinhaStatusArea
                rotulo="Psicólogo"
                habilitada={rascunho.necessidadePsi}
                status={rascunho.statusPsi}
                disabledHabilitada={!ehGestora}
                disabledStatus={!ehGestora && areaProfissionalAtual !== 'PSI'}
                aoMudarHabilitada={(marcada) => setRascunho({ ...rascunho, necessidadePsi: marcada, statusPsi: marcada ? (rascunho.statusPsi ?? 'ESPERA') : null })}
                aoMudarStatus={(status) => setRascunho({ ...rascunho, statusPsi: status })}
                corCheckbox="text-purple-600"
              />
              <LinhaStatusArea
                rotulo="Multidisciplinar"
                habilitada={rascunho.necessidadeMulti}
                status={rascunho.statusMulti}
                disabledHabilitada={!ehGestora}
                disabledStatus={!ehGestora && areaProfissionalAtual !== 'MULTI'}
                aoMudarHabilitada={(marcada) => setRascunho({ ...rascunho, necessidadeMulti: marcada, statusMulti: marcada ? (rascunho.statusMulti ?? 'ESPERA') : null })}
                aoMudarStatus={(status) => setRascunho({ ...rascunho, statusMulti: status })}
                corCheckbox="text-emerald-600"
              />
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <label className="block text-xs font-bold tracking-wide text-slate-600 mb-2">Dias e horário por profissional <span className="ml-1 font-normal normal-case text-slate-400">(cada profissional tem seus dias/horário/tipo; usado nos lembretes e no filtro da Frequência)</span></label>
            {(() => {
              const areaAgendavel = (area: Necessidade): boolean => {
                const status = area === 'FONO' ? rascunho.statusFono : area === 'PSI' ? rascunho.statusPsi : rascunho.statusMulti;
                return status === 'ATENDIMENTO' || status === 'ESPERA';
              };
              const linhas = rascunho.profissionalIds
                .map((id) => profissionais.find((p) => p.id === id))
                .filter((p): p is Profissional => !!p && areaAgendavel(AREA_DA_ESPECIALIDADE[p.especialidade]));
              if (linhas.length === 0) {
                return <p className="text-xs text-slate-400">Aparece quando houver um profissional responsável com a área em <strong>Espera</strong> ou <strong>Em atendimento</strong>.</p>;
              }
              return (
                <div className="space-y-2.5">
                  {linhas.map((p) => {
                    const agenda: AgendaProfissional = rascunho.agendaPorProfissional?.[p.id] ?? { dias: [], hora: '', tipo: 'Atendimento' };
                    const editavel = podeEditarAgenda(p.id);
                    return (
                      <div key={p.id} className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-700">{p.nome} <span className="font-normal text-slate-400">· {ROTULO_ESPECIALIDADE[p.especialidade]}</span></span>
                          {editavel ? (
                            <select
                              aria-label={`Tipo da próxima mensagem — ${p.nome}`}
                              value={agenda.tipo}
                              onChange={(e) => atualizarAgenda(p.id, { tipo: e.target.value })}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-xs font-medium text-slate-600"
                            >
                              <option value="Atendimento">Atendimento</option>
                              {atividades.map((a) => (
                                <option key={a.id} value={a.nome}>{a.nome}{a.contaPresenca ? '' : ' (não vem)'}</option>
                              ))}
                              {agenda.tipo && agenda.tipo !== 'Atendimento' && agenda.tipo !== 'ATENDIMENTO' && !atividades.some((a) => a.nome === agenda.tipo) && (
                                <option value={agenda.tipo}>{agenda.tipo}</option>
                              )}
                            </select>
                          ) : (
                            <span
                              className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium text-slate-500"
                              title="Só o próprio profissional altera o tipo da mensagem"
                            >
                              {agenda.tipo === 'ATENDIMENTO' ? 'Atendimento' : agenda.tipo}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {DIAS_ATENDIMENTO.map((dia) => {
                            const marcado = agenda.dias.includes(dia.valor);
                            return (
                              <button
                                key={dia.valor}
                                type="button"
                                onClick={() => atualizarAgenda(p.id, {
                                  dias: marcado
                                    ? agenda.dias.filter((d) => d !== dia.valor)
                                    : [...agenda.dias, dia.valor].sort((a, b) => a - b),
                                })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${marcado ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'}`}
                              >
                                {dia.abreviacao}
                              </button>
                            );
                          })}
                          <label className="flex items-center gap-1.5 ml-auto text-xs font-medium text-slate-500">
                            Horário
                            <input
                              type="time"
                              aria-label={`Horário do atendimento — ${p.nome}`}
                              value={agenda.hora}
                              onChange={(e) => atualizarAgenda(p.id, { hora: e.target.value })}
                              className="px-2 py-1 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-sm"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
            {temAreaEmAtendimento && (
              <div className="mt-4 pt-4 border-t border-slate-200 space-y-2">
                <label className="block text-xs font-bold tracking-wide text-blue-700">Agendar atendimento — Google Calendar</label>
                <div className="flex flex-col md:flex-row gap-2">
                  <input
                    type="date"
                    aria-label="Data do agendamento"
                    min={dataDeHoje()}
                    value={dataAgendamento}
                    onChange={(e) => setDataAgendamento(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-sm flex-1"
                  />
                  <input
                    type="time"
                    aria-label="Hora do agendamento"
                    value={horaAgendamento}
                    onChange={(e) => setHoraAgendamento(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-sm flex-1"
                  />
                  <select
                    aria-label="Duração"
                    value={duracaoAgendamento}
                    onChange={(e) => setDuracaoAgendamento(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-sm flex-1"
                  >
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>1 hora</option>
                  </select>
                  </div>
                  <button
                    type="button"
                    onClick={aoAbrirCalendario}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <CalendarPlus className="w-4 h-4" /> Abrir no Google Calendar
                  </button>
                <p className="text-[11px] text-slate-400">
                  Uso interno do CEEAP: abre o evento pré-preenchido (criança e escola) no Google Calendar, marcado como <strong>repetição semanal</strong>
                  {dataAgendamento && <> — toda <strong>{new Date(`${dataAgendamento}T00:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })}</strong></>} — basta salvar lá. O aviso à família pelo WhatsApp segue com a recepcionista.
                </p>
              </div>
            )}
          </div>

          </div>
          <div className="space-y-5">
          <div className="bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100">
            <label className="block text-xs font-bold tracking-wide text-indigo-700 mb-2">
              Profissionais Responsáveis
              <span className="ml-2 font-normal normal-case text-indigo-500">({rascunho.profissionalIds.length}/{LIMITE_PROFISSIONAIS_POR_ALUNO})</span>
            </label>
            {profissionais.length === 0 ? (
              <p className="text-xs text-indigo-600">Nenhum profissional cadastrado ainda — cadastre na aba "Profissionais".</p>
            ) : (
              <div className="flex flex-col gap-2 max-h-44 overflow-y-auto pr-1">
                {profissionais.map((p) => {
                  const marcado = rascunho.profissionalIds.includes(p.id);
                  const bloqueado = !marcado && rascunho.profissionalIds.length >= LIMITE_PROFISSIONAIS_POR_ALUNO;
                  return (
                    <label key={p.id} className={`flex items-center gap-3 bg-white p-2.5 rounded-lg border border-indigo-100 ${bloqueado ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        checked={marcado}
                        disabled={!ehGestora || bloqueado}
                        onChange={(e) => alternarProfissional(p.id, e.target.checked)}
                        className="w-5 h-5 rounded text-indigo-600"
                      />
                      <span className="text-sm font-semibold">{p.nome}</span>
                      <span className="text-xs text-slate-500 ml-auto">{ROTULO_ESPECIALIDADE[p.especialidade]}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <label className="block text-xs font-bold tracking-wide text-slate-600 mb-2">Ficha de encaminhamento assinada</label>
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-2 mb-3">
              <p className="text-xs font-bold text-indigo-800 flex items-center gap-1.5">
                <FileSignature className="w-4 h-4" /> Assinatura do encaminhamento (gov.br)
              </p>
              <p className="text-[11px] text-indigo-700 font-medium leading-relaxed">
                Baixe a ficha de encaminhamento, assine pelo gov.br e reanexe o PDF assinado. É preciso conta gov.br nível{' '}
                <strong>prata ou ouro</strong> — a conta bronze não assina.
              </p>
              <a
                href="https://www.gov.br/governodigital/pt-br/identidade/assinatura-eletronica"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 underline"
              >
                <ExternalLink className="w-3 h-3" /> Como assinar com o gov.br
              </a>
              <a
                href="https://www.gov.br/governodigital/pt-br/identidade/conta-gov-br/niveis-da-conta-govbr"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 underline"
              >
                <ExternalLink className="w-3 h-3" /> Como subir o nível da conta (prata/ouro)
              </a>
            </div>
            {ehGestora && <input type="file" accept="application/pdf" ref={inputAnexoRef} onChange={(e) => { void aoSelecionarAnexo(e); }} className="hidden" aria-label="Anexar ficha assinada" />}
            {rascunho.fichaAssinada ? (
              <div className="flex flex-col md:flex-row md:items-center gap-2">
                <p className="text-sm font-semibold text-emerald-700 flex items-center gap-2 flex-1 min-w-0">
                  <FileCheck className="w-5 h-5 shrink-0" />
                  <span className="truncate">{rascunho.fichaAssinada.nomeArquivo}</span>
                  <span className="text-xs text-slate-400 font-normal shrink-0">({new Date(rascunho.fichaAssinada.anexadaEm).toLocaleDateString('pt-BR')})</span>
                </p>
                <div className="flex gap-1 shrink-0">
                  <button type="button" onClick={() => { void aoBaixarAssinada(); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-700 hover:bg-indigo-50"><Download className="w-3.5 h-3.5" /> Baixar</button>
                  {ehGestora && <button type="button" onClick={() => { void aoRemoverAssinada(); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /> Remover</button>}
                </div>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:items-center gap-2">
                <p className="text-xs text-slate-500 flex-1">Nenhuma ficha assinada anexada ainda.</p>
                {ehGestora
                  ? <button type="button" onClick={() => inputAnexoRef.current?.click()} disabled={anexando} className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 disabled:opacity-60">
                      <Upload className="w-4 h-4" /> {anexando ? 'Anexando...' : 'Anexar PDF Assinado'}
                    </button>
                  : <span className="text-xs text-slate-400">O anexo é gerenciado pela coordenação ou pela escola.</span>}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Observações detalhadas</label>
            <textarea rows={4} value={rascunho.observacoes} onChange={(e) => setRascunho({ ...rascunho, observacoes: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none resize-none text-sm" placeholder="Escreva aqui as observações longas..."></textarea>
          </div>

          </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={aoFechar} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Fechar</button>
            <button type="submit" className={`${aluno.isNew ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm`}>
              {aluno.isNew ? <CheckCircle className="w-5 h-5" /> : <Save className="w-5 h-5" />}
              {aluno.isNew ? 'Aceitar Encaminhamento' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
