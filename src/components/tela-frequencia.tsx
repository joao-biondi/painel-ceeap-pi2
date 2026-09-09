import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarRange, CheckCircle, ClipboardList, FileText, MessageCircle, Pencil, Printer, Search } from 'lucide-react';
import { DIAS_ATENDIMENTO, type Aluno, type Atividade, type Instituicao, type Profissional, type RegistroFrequencia } from '../types/dominio';
import { ROTULO_AREA, listarDiasEmAtendimento, listarStatusPorArea, ordenarPorNome } from '../lib/alunos-util';
import {
  dataDeHoje,
  descreverRegistro,
  registroDoAlunoNaData,
  registrosDoAlunoNaData,
} from '../lib/frequencia-util';
import { useDebounce } from '../hooks/use-debounce';
import { ModalLembretes } from './modal-lembretes';
import { ModalFrequenciaMensal, type ResultadoMensal } from './modal-frequencia-mensal';

interface TelaFrequenciaProps {
  alunos: Aluno[];
  instituicoes: Instituicao[];
  profissionais: Profissional[];
  registros: RegistroFrequencia[];
  alunosArquivados: Aluno[];
  atividades: Atividade[];
  ehGestora: boolean;
  aoCriarAtividade?: (nome: string, contaPresenca: boolean, mensagemLembrete: string) => Promise<void>;
  aoLancar: (aluno: Aluno, data: string) => void;
  aoAbrirFicha: (aluno: Aluno) => void;
  aoGerarRelatorio: (inicio: string, fim: string) => void;
  aoSalvarMensal: (resultado: ResultadoMensal) => Promise<void>;
}

export function TelaFrequencia({
  alunos,
  instituicoes,
  profissionais,
  registros,
  alunosArquivados,
  atividades,
  ehGestora,
  aoCriarAtividade,
  aoLancar,
  aoAbrirFicha,
  aoGerarRelatorio,
  aoSalvarMensal,
}: TelaFrequenciaProps) {
  const [data, setData] = useState(dataDeHoje());
  const [mostrarLembretes, setMostrarLembretes] = useState(false);
  const [mostrarGradeMensal, setMostrarGradeMensal] = useState(false);
  const profissionaisPorId = useMemo(
    () => new Map(profissionais.map((p) => [p.id, p])),
    [profissionais],
  );
  const [inicioRelatorio, setInicioRelatorio] = useState(`${dataDeHoje().slice(0, 7)}-01`);
  const [fimRelatorio, setFimRelatorio] = useState(dataDeHoje());
  const [termoBusca, setTermoBusca] = useState('');
  const [somenteDoDia, setSomenteDoDia] = useState(true);
  const [filtroInstituicao, setFiltroInstituicao] = useState('ALL');
  const buscaComAtraso = useDebounce(termoBusca);

  const diaSemanaSelecionado = useMemo(() => new Date(`${data}T00:00:00`).getDay(), [data]);
  const rotuloDiaSelecionado =
    DIAS_ATENDIMENTO.find((d) => d.valor === diaSemanaSelecionado)?.rotulo || 'Fim de semana';

  const emAtendimento = useMemo(
    () => alunos.filter((a) => listarStatusPorArea(a).some(({ status }) => status === 'ATENDIMENTO')),
    [alunos],
  );

  const doDia = useMemo(
    () =>
      emAtendimento.filter((a) => {
        const areas = listarDiasEmAtendimento(a);
        if (areas.every(({ dias }) => dias.length === 0)) return true;
        return areas.some(({ dias }) =>
          dias.includes(diaSemanaSelecionado as (typeof DIAS_ATENDIMENTO)[number]['valor']),
        );
      }),
    [emAtendimento, diaSemanaSelecionado],
  );

  const alunosEmAtendimento = useMemo(() => {
    const termo = buscaComAtraso.toLowerCase();
    const base = somenteDoDia ? doDia : emAtendimento;
    return ordenarPorNome(
      base.filter(
        (a) =>
          a.nome.toLowerCase().includes(termo) &&
          (filtroInstituicao === 'ALL' || a.instituicaoId === filtroInstituicao),
      ),
    );
  }, [emAtendimento, doDia, somenteDoDia, buscaComAtraso, filtroInstituicao]);

  const resumoDoDia = useMemo(() => {
    const lancados = alunosEmAtendimento.filter((a) => registroDoAlunoNaData(registros, a.id, data)).length;
    return { lancados, pendentes: alunosEmAtendimento.length - lancados };
  }, [alunosEmAtendimento, registros, data]);

  const nomeInstituicaoPorId = useMemo(
    () => new Map(instituicoes.map((i) => [i.id, i.nome])),
    [instituicoes],
  );

  const instituicoesComAlunosEmAtendimento = useMemo(() => {
    const ids = new Set(emAtendimento.map((a) => a.instituicaoId));
    return instituicoes.filter((i) => ids.has(i.id));
  }, [instituicoes, emAtendimento]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-teal-600" /> Frequência diária
          </h2>
          <p className="text-slate-500 text-sm mt-1">
            Lançamento por dia dos alunos em atendimento. Sem anotação = presença ainda não confirmada.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => setMostrarLembretes(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm px-4 py-2 rounded-lg font-medium flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Lembretes (WhatsApp)
            </button>
            {ehGestora && (
              <button
                onClick={() => setMostrarGradeMensal(true)}
                className="bg-slate-700 hover:bg-slate-800 text-white text-sm px-4 py-2 rounded-lg font-medium flex items-center gap-2"
              >
                <CalendarRange className="w-4 h-4" /> Grade mensal (histórico)
              </button>
            )}
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Data do lançamento</label>
          <input
            type="date"
            aria-label="Data do lançamento"
            value={data}
            max={dataDeHoje()}
            onChange={(e) => setData(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white"
          />
          <p className="text-xs font-bold text-teal-700 mt-1 text-center">{rotuloDiaSelecionado}</p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:items-end bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex-1">
          <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Relatório de frequência — De</label>
          <input
            type="date"
            aria-label="Início do período do relatório"
            value={inicioRelatorio}
            max={fimRelatorio}
            onChange={(e) => setInicioRelatorio(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white text-sm"
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Até</label>
          <input
            type="date"
            aria-label="Fim do período do relatório"
            value={fimRelatorio}
            min={inicioRelatorio}
            max={dataDeHoje()}
            onChange={(e) => setFimRelatorio(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => aoGerarRelatorio(inicioRelatorio, fimRelatorio)}
          className="flex-1 bg-teal-600 hover:bg-teal-700 text-white px-6 py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
        >
          <Printer className="w-5 h-5" /> Gerar relatório por escola (PDF)
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-slate-500" /> Alunos em Atendimento
            </h3>
            <div className="flex gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                <CheckCircle className="w-3.5 h-3.5" /> {resumoDoDia.lancados} lançados
              </span>
              <span className={`inline-flex items-center px-3 py-1 rounded-lg border text-xs font-bold ${resumoDoDia.pendentes > 0 ? 'bg-orange-50 border-orange-200 text-orange-800' : 'bg-slate-100 border-slate-200 text-slate-500'}`}>
                {resumoDoDia.pendentes} pendentes
              </span>
            </div>
          </div>
          <div className="flex flex-col md:flex-row gap-2 md:items-center">
            <div className="flex rounded-xl border border-slate-300 overflow-hidden bg-white shrink-0">
              <button
                type="button"
                onClick={() => setSomenteDoDia(true)}
                className={`px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${somenteDoDia ? 'bg-teal-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                Crianças de {rotuloDiaSelecionado} ({doDia.length})
              </button>
              <button
                type="button"
                onClick={() => setSomenteDoDia(false)}
                className={`px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors border-l border-slate-200 ${!somenteDoDia ? 'bg-teal-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                Todas ({emAtendimento.length})
              </button>
            </div>
            <select
              aria-label="Filtrar por instituição"
              value={filtroInstituicao}
              onChange={(e) => setFiltroInstituicao(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 bg-white outline-none md:w-56"
            >
              <option value="ALL">Todas as instituições</option>
              {instituicoesComAlunosEmAtendimento.map((i) => (
                <option key={i.id} value={i.id}>{i.nome}</option>
              ))}
            </select>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar aluno pelo nome..."
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
                <th className="p-4 font-semibold">Nome da criança</th>
                <th className="p-4 font-semibold w-48">Instituição</th>
                <th className="p-4 font-semibold w-56 text-center">Registro do dia</th>
                <th className="p-4 font-semibold w-40 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alunosEmAtendimento.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-500">
                    Nenhum aluno com área em atendimento. A frequência é lançada para alunos em atendimento.
                  </td>
                </tr>
              ) : (
                alunosEmAtendimento.map((aluno) => {
                  const registrosDoDia = registrosDoAlunoNaData(registros, aluno.id, data);
                  return (
                    <tr key={aluno.id} className="hover:bg-teal-50/20 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900">{aluno.nome}</span>
                          {listarDiasEmAtendimento(aluno).map(({ area, dias }) => {
                            const noDia = dias.includes(diaSemanaSelecionado as (typeof DIAS_ATENDIMENTO)[number]['valor']);
                            const rotuloDias = dias.length > 0
                              ? dias.map((d) => DIAS_ATENDIMENTO.find((dia) => dia.valor === d)?.abreviacao).filter(Boolean).join(' · ')
                              : 'sem dia definido';
                            const destaque = somenteDoDia && noDia;
                            return (
                              <span
                                key={area}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${destaque ? 'bg-teal-600 text-white border-teal-600' : 'bg-slate-50 text-slate-500 border-slate-200'}`}
                              >
                                {ROTULO_AREA[area]}: {rotuloDias}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-4 text-slate-600 text-xs">{nomeInstituicaoPorId.get(aluno.instituicaoId) || 'Desconhecida'}</td>
                      <td className="p-4 text-center">
                        {registrosDoDia.length > 0 ? (
                          <div className="flex flex-wrap justify-center gap-1">
                            {registrosDoDia.map((registro) => (
                              <span key={registro.id} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${registro.presente ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>
                                {registro.presente && <CheckCircle className="w-3.5 h-3.5" />}
                                {registro.profissionalId && profissionaisPorId.get(registro.profissionalId) ? `${profissionaisPorId.get(registro.profissionalId)!.nome}: ` : ''}{descreverRegistro(registro)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Sem lançamento</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex justify-center gap-1">
                          <button
                            onClick={() => aoLancar(aluno, data)}
                            title={registrosDoDia.length > 0 ? 'Editar lançamento' : 'Lançar frequência'}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${registrosDoDia.length > 0 ? 'text-slate-500 hover:bg-slate-100' : 'bg-teal-600 hover:bg-teal-700 text-white'}`}
                          >
                            <Pencil className="w-3.5 h-3.5" /> {registrosDoDia.length > 0 ? 'Editar' : 'Lançar'}
                          </button>
                          <button
                            onClick={() => aoAbrirFicha(aluno)}
                            title="Ficha individual de frequência"
                            className="text-slate-400 hover:text-teal-600 p-1.5 rounded-lg"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {mostrarLembretes && (
        <ModalLembretes
          alunos={alunos}
          profissionaisPorId={profissionaisPorId}
          nomeInstituicaoPorId={nomeInstituicaoPorId}
          atividades={atividades}
          aoFechar={() => setMostrarLembretes(false)}
        />
      )}

      {ehGestora && mostrarGradeMensal && (
        <ModalFrequenciaMensal
          alunos={alunos}
          alunosArquivados={alunosArquivados}
          registros={registros}
          profissionais={profissionais}
          atividades={atividades}
          aoCriarAtividade={aoCriarAtividade}
          aoSalvar={aoSalvarMensal}
          aoFechar={() => setMostrarGradeMensal(false)}
        />
      )}
    </div>
  );
}
