import { useMemo, useState } from 'react';
import { CalendarRange, Save, Search, X } from 'lucide-react';
import { DIAS_ATENDIMENTO, type Aluno, type Atividade, type MotivoAusencia, type Profissional, type RegistroFrequencia } from '../types/dominio';
import { ROTULO_MOTIVO_AUSENCIA, dataDeHoje, formatarDataBr, registroDoAlunoNaDataDoProfissional } from '../lib/frequencia-util';
import { mensagemPadraoAtividade } from '../lib/lembretes';
import type { LancamentoFrequencia } from './modal-lancar-frequencia';

export interface LancamentoMensalItem {
  alunoId: string;
  data: string;
  registroExistenteId: string | null;
  lancamento: LancamentoFrequencia;
}

export interface ResultadoMensal {
  itens: LancamentoMensalItem[];
  removidos: string[];
}

interface ModalFrequenciaMensalProps {
  alunos: Aluno[];
  alunosArquivados: Aluno[];
  registros: RegistroFrequencia[];
  profissionais: Profissional[];
  atividades: Atividade[];
  aoCriarAtividade?: (nome: string, contaPresenca: boolean, mensagemLembrete: string) => Promise<void>;
  aoSalvar: (resultado: ResultadoMensal) => Promise<void>;
  aoFechar: () => void;
}

type ValorDia = '' | 'PRESENTE' | 'AUSENTE' | MotivoAusencia;

const mesAtual = (): string => dataDeHoje().slice(0, 7);

const diasUteisDoMes = (mes: string): string[] => {
  const [ano, mm] = mes.split('-').map(Number);
  const hoje = dataDeHoje();
  const total = new Date(ano, mm, 0).getDate();
  const dias: string[] = [];
  for (let d = 1; d <= total; d += 1) {
    const dataIso = `${mes}-${String(d).padStart(2, '0')}`;
    const diaSemana = new Date(`${dataIso}T00:00:00`).getDay();
    if (diaSemana >= 1 && diaSemana <= 5 && dataIso <= hoje) dias.push(dataIso);
  }
  return dias;
};

const rotuloDiaSemana = (dataIso: string): string => {
  const valor = new Date(`${dataIso}T00:00:00`).getDay();
  return DIAS_ATENDIMENTO.find((d) => d.valor === valor)?.abreviacao ?? '';
};

const valorDoRegistro = (registro: RegistroFrequencia | undefined): ValorDia => {
  if (!registro) return '';
  if (registro.presente) return 'PRESENTE';
  return registro.motivoAusencia ?? 'AUSENTE';
};

const montarLancamento = (
  valor: ValorDia,
  atividade: string,
  base: RegistroFrequencia | undefined,
  tecnicoId: string,
): LancamentoFrequencia => ({
  presente: valor === 'PRESENTE',
  motivoAusencia: valor === 'PRESENTE' || valor === 'AUSENTE' || valor === '' ? null : valor,
  eventoStatus: base?.eventoStatus ?? null,
  atividade: atividade || null,
  profissionalId: tecnicoId || base?.profissionalId || null,
  observacao: base?.observacao ?? '',
});

export function ModalFrequenciaMensal({ alunos, alunosArquivados, registros, profissionais, atividades, aoCriarAtividade, aoSalvar, aoFechar }: ModalFrequenciaMensalProps) {
  const [busca, setBusca] = useState('');
  const [alunoId, setAlunoId] = useState('');
  const [mes, setMes] = useState(mesAtual());
  const [tecnicoId, setTecnicoId] = useState('');
  const [valores, setValores] = useState<Record<string, ValorDia>>({});
  const [atividadesPorDia, setAtividadesPorDia] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [novaAtividade, setNovaAtividade] = useState('');
  const [novaContaPresenca, setNovaContaPresenca] = useState(true);
  const [mostrarNovaAtividade, setMostrarNovaAtividade] = useState(false);

  const opcoes = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const marcados = [
      ...alunos.map((a) => ({ aluno: a, arquivado: false })),
      ...alunosArquivados.map((a) => ({ aluno: a, arquivado: true })),
    ].filter(({ aluno }) => aluno.nome.toLowerCase().includes(termo));
    return marcados.sort((x, y) => x.aluno.nome.localeCompare(y.aluno.nome));
  }, [alunos, alunosArquivados, busca]);

  const aluno = useMemo(
    () => [...alunos, ...alunosArquivados].find((a) => a.id === alunoId) ?? null,
    [alunos, alunosArquivados, alunoId],
  );

  const dias = useMemo(() => (alunoId ? diasUteisDoMes(mes) : []), [alunoId, mes]);

  const carregarMes = (id: string, alvoMes: string, alvoTecnico: string) => {
    const novosValores: Record<string, ValorDia> = {};
    const novasAtividades: Record<string, string> = {};
    for (const dataIso of diasUteisDoMes(alvoMes)) {
      const registro = registroDoAlunoNaDataDoProfissional(registros, id, dataIso, alvoTecnico || null);
      novosValores[dataIso] = valorDoRegistro(registro);
      novasAtividades[dataIso] = registro?.atividade ?? '';
    }
    setValores(novosValores);
    setAtividadesPorDia(novasAtividades);
  };

  const selecionarAluno = (id: string) => {
    setAlunoId(id);
    carregarMes(id, mes, tecnicoId);
  };

  const trocarMes = (novoMes: string) => {
    setMes(novoMes);
    if (alunoId) carregarMes(alunoId, novoMes, tecnicoId);
  };

  const trocarTecnico = (novoTecnico: string) => {
    setTecnicoId(novoTecnico);
    if (alunoId) carregarMes(alunoId, mes, novoTecnico);
  };

  const aoTrocarAtividade = (dataIso: string, valor: string) => {
    setAtividadesPorDia((atual) => ({ ...atual, [dataIso]: valor }));
    const atv = atividades.find((a) => a.nome === valor);
    if (atv) {
      setValores((atual) => ({ ...atual, [dataIso]: atv.contaPresenca ? 'PRESENTE' : 'AUSENTE' }));
    }
  };

  const aoAdicionarNovaAtividade = async () => {
    const nome = novaAtividade.trim();
    if (!nome || !aoCriarAtividade) return;
    await aoCriarAtividade(nome, novaContaPresenca, mensagemPadraoAtividade(nome, novaContaPresenca));
    setNovaAtividade('');
    setNovaContaPresenca(true);
    setMostrarNovaAtividade(false);
  };

  const removidos = useMemo((): string[] => {
    if (!alunoId) return [];
    const ids: string[] = [];
    for (const dataIso of dias) {
      const valor = valores[dataIso] ?? '';
      const atividade = atividadesPorDia[dataIso] ?? '';
      if (valor !== '' || atividade !== '') continue;
      const existente = registroDoAlunoNaDataDoProfissional(registros, alunoId, dataIso, tecnicoId || null);
      if (existente) ids.push(existente.id);
    }
    return ids;
  }, [alunoId, dias, valores, atividadesPorDia, registros, tecnicoId]);

  const itensParaSalvar = useMemo((): LancamentoMensalItem[] => {
    if (!alunoId) return [];
    const itens: LancamentoMensalItem[] = [];
    for (const dataIso of dias) {
      const valor = valores[dataIso] ?? '';
      const atividade = atividadesPorDia[dataIso] ?? '';
      if (valor === '' && atividade === '') continue;
      const existente = registroDoAlunoNaDataDoProfissional(registros, alunoId, dataIso, tecnicoId || null);
      const lancamento = montarLancamento(valor, atividade, existente, tecnicoId);
      if (
        existente &&
        existente.presente === lancamento.presente &&
        existente.motivoAusencia === lancamento.motivoAusencia &&
        (existente.atividade ?? null) === (lancamento.atividade ?? null) &&
        (existente.profissionalId ?? null) === (lancamento.profissionalId ?? null)
      ) {
        continue;
      }
      itens.push({ alunoId, data: dataIso, registroExistenteId: existente?.id ?? null, lancamento });
    }
    return itens;
  }, [alunoId, dias, valores, atividadesPorDia, registros, tecnicoId]);

  const totalPendente = itensParaSalvar.length + removidos.length;

  const aoConfirmar = async () => {
    if (totalPendente === 0) return;
    setSalvando(true);
    try {
      await aoSalvar({ itens: itensParaSalvar, removidos });
      const iniciais: Record<string, ValorDia> = {};
      for (const dataIso of dias) {
        const item = itensParaSalvar.find((i) => i.data === dataIso);
        iniciais[dataIso] = item
          ? (item.lancamento.presente ? 'PRESENTE' : item.lancamento.motivoAusencia ?? 'AUSENTE')
          : valores[dataIso] ?? '';
      }
      setValores(iniciais);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-2xl my-8 max-h-[88vh] relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <h3 className="text-2xl font-bold text-slate-800 mb-1 flex items-center gap-2">
          <CalendarRange className="w-6 h-6 text-teal-600" /> Grade mensal — histórico
        </h3>
        <p className="text-slate-500 text-sm mb-6">Digite a presença de um mês inteiro de uma vez. Inclui crianças arquivadas.</p>

        {!alunoId ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                placeholder="Buscar criança pelo nome..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>
            <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {opcoes.length === 0 ? (
                <p className="p-6 text-center text-slate-500 text-sm">Nenhuma criança encontrada.</p>
              ) : (
                opcoes.map(({ aluno: a, arquivado }) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => selecionarAluno(a.id)}
                    className="w-full text-left px-4 py-3 hover:bg-teal-50/40 flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-slate-800 text-sm">{a.nome}</span>
                    {arquivado && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">Arquivada</span>}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col min-h-0">
            <div className="flex flex-col md:flex-row md:items-end gap-3 mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800">{aluno?.nome}</span>
                  <button type="button" onClick={() => setAlunoId('')} className="text-xs text-teal-600 hover:underline">trocar</button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Mês</label>
                <input
                  type="month"
                  value={mes}
                  max={mesAtual()}
                  onChange={(e) => trocarMes(e.target.value)}
                  className="px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Profissional deste preenchimento</label>
                <select
                  aria-label="Profissional deste preenchimento"
                  value={tecnicoId}
                  onChange={(e) => trocarTecnico(e.target.value)}
                  className="px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white text-sm md:w-52"
                >
                  <option value="">Não informado</option>
                  {profissionais.map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>
            </div>

            {aoCriarAtividade && (
              <div className="mb-3">
                {mostrarNovaAtividade ? (
                  <div className="flex flex-col md:flex-row md:items-center gap-2 bg-teal-50/60 border border-teal-100 rounded-xl p-3">
                    <input
                      type="text"
                      autoFocus
                      value={novaAtividade}
                      onChange={(e) => setNovaAtividade(e.target.value)}
                      placeholder="Nome da nova atividade"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-teal-200 focus:ring-2 focus:ring-teal-500 outline-none text-sm"
                    />
                    <label className="flex items-center gap-2 text-sm text-teal-900 whitespace-nowrap">
                      <input type="checkbox" checked={novaContaPresenca} onChange={(e) => setNovaContaPresenca(e.target.checked)} className="w-4 h-4 rounded accent-teal-600" />
                      Conta presença
                    </label>
                    <div className="flex gap-2">
                      <button type="button" onClick={aoAdicionarNovaAtividade} className="bg-teal-600 hover:bg-teal-700 text-white text-sm px-4 py-1.5 rounded-lg font-medium">Adicionar</button>
                      <button type="button" onClick={() => setMostrarNovaAtividade(false)} className="text-slate-500 hover:bg-slate-100 text-sm px-3 py-1.5 rounded-lg">Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setMostrarNovaAtividade(true)} className="text-sm text-teal-700 font-medium hover:underline">+ nova atividade</button>
                )}
              </div>
            )}

            <div className="overflow-y-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left">
                <thead className="sticky top-0">
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs tracking-wide">
                    <th className="p-3 font-semibold w-36">Data</th>
                    <th className="p-3 font-semibold">Presença</th>
                    <th className="p-3 font-semibold">Atividade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dias.length === 0 ? (
                    <tr><td colSpan={3} className="p-8 text-center text-slate-500 text-sm">Sem dias úteis neste mês.</td></tr>
                  ) : (
                    dias.map((dataIso) => {
                      const valor = valores[dataIso] ?? '';
                      const atividade = atividadesPorDia[dataIso] ?? '';
                      return (
                        <tr key={dataIso} className={valor === '' ? '' : valor === 'PRESENTE' ? 'bg-emerald-50/40' : 'bg-orange-50/40'}>
                          <td className="p-3 text-sm font-semibold text-slate-800">
                            {rotuloDiaSemana(dataIso)} · {formatarDataBr(dataIso)}
                          </td>
                          <td className="p-3">
                            <select
                              aria-label={`Presença de ${formatarDataBr(dataIso)}`}
                              value={valor}
                              onChange={(e) => setValores((atual) => ({ ...atual, [dataIso]: e.target.value as ValorDia }))}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-teal-500 bg-white outline-none text-sm"
                            >
                              <option value="">—</option>
                              <option value="PRESENTE">Presente</option>
                              <option value="AUSENTE">Ausente (sem motivo)</option>
                              {Object.entries(ROTULO_MOTIVO_AUSENCIA).map(([v, rotulo]) => (
                                <option key={v} value={v}>{rotulo}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-3">
                            <select
                              aria-label={`Atividade de ${formatarDataBr(dataIso)}`}
                              value={atividade}
                              onChange={(e) => aoTrocarAtividade(dataIso, e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-teal-500 bg-white outline-none text-sm"
                            >
                              <option value="">Atendimento normal</option>
                              {atividades.map((a) => (
                                <option key={a.id} value={a.nome}>{a.nome}</option>
                              ))}
                              {atividade && !atividades.some((a) => a.nome === atividade) && (
                                <option value={atividade}>{atividade}</option>
                              )}
                            </select>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center gap-3 pt-4 mt-4 border-t border-slate-100">
              <span className="text-sm text-slate-500">
                {totalPendente} lançamento(s) a salvar{removidos.length > 0 ? ` (${removidos.length} a apagar)` : ''}
              </span>
              <div className="flex gap-3">
                <button type="button" onClick={aoFechar} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Fechar</button>
                <button
                  type="button"
                  onClick={aoConfirmar}
                  disabled={salvando || totalPendente === 0}
                  className="bg-teal-600 hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm"
                >
                  <Save className="w-5 h-5" /> {salvando ? 'Salvando...' : 'Salvar mês'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
