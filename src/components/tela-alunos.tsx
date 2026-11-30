import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Archive, Edit2, Megaphone, RotateCcw, Save, Search, Trash2, Upload, UserPlus, X } from 'lucide-react';
import type { Aluno, Instituicao } from '../types/dominio';
import {
  alunoEstaAtivo,
  formatarEstadoAgrupado,
  listarStatusPorArea,
  normalizarNome,
  ordenarAlunosNovosPrimeiro,
  temNecessidade,
} from '../lib/alunos-util';
import { useDebounce } from '../hooks/use-debounce';

interface FormularioAluno {
  nome: string;
  instituicaoId: string;
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  necessidadeMulti: boolean;
  observacoes: string;
}

const FORMULARIO_VAZIO: FormularioAluno = {
  nome: '',
  instituicaoId: '',
  necessidadeFono: false,
  necessidadePsi: false,
  necessidadeMulti: false,
  observacoes: '',
};

interface TelaAlunosProps {
  alunos: Aluno[];
  alunosArquivados: Aluno[];
  ehGestora: boolean;
  podeAbrirEdicao: boolean;
  instituicoes: Instituicao[];
  nomeProfissionalPorId: Map<string, string>;
  termoBusca: string;
  aoMudarBusca: (termo: string) => void;
  filtroInstituicao: string;
  aoMudarFiltroInstituicao: (id: string) => void;
  filtroSituacao: string;
  aoMudarFiltroSituacao: (situacao: string) => void;
  aoCriarManual: (formulario: FormularioAluno) => Promise<void>;
  aoArquivar: (id: string) => void;
  aoDesarquivar: (id: string) => void;
  aoExcluir: (id: string, nome: string) => void;
  aoAbrirEdicao: (aluno: Aluno) => void;
  aoChamarAvaliacao: (aluno: Aluno) => void;
  aoImportarArquivo: (arquivo: File) => void;
  importando: boolean;
  aoAvisar: (texto: string) => void;
}

export type { FormularioAluno };

export function TelaAlunos({
  alunos,
  alunosArquivados,
  ehGestora,
  podeAbrirEdicao,
  instituicoes,
  nomeProfissionalPorId,
  termoBusca,
  aoMudarBusca,
  filtroInstituicao,
  aoMudarFiltroInstituicao,
  filtroSituacao,
  aoMudarFiltroSituacao,
  aoCriarManual,
  aoArquivar,
  aoDesarquivar,
  aoExcluir,
  aoAbrirEdicao,
  aoChamarAvaliacao,
  aoImportarArquivo,
  importando,
  aoAvisar,
}: TelaAlunosProps) {
  const [adicionando, setAdicionando] = useState(false);
  const [formulario, setFormulario] = useState<FormularioAluno>(FORMULARIO_VAZIO);
  const inputArquivoRef = useRef<HTMLInputElement>(null);
  const buscaComAtraso = useDebounce(termoBusca);

  const mostrandoArquivados = filtroSituacao === 'arquivado';

  const alunosFiltrados = useMemo(() => {
    const termo = buscaComAtraso.toLowerCase();
    const base = filtroSituacao === 'arquivado' ? alunosArquivados : alunos;
    return ordenarAlunosNovosPrimeiro(
      base.filter((a) => {
        const bateBusca = a.nome.toLowerCase().includes(termo);
        const bateInstituicao = filtroInstituicao === 'ALL' || a.instituicaoId === filtroInstituicao;
        const bateSituacao =
          filtroSituacao === '' ||
          filtroSituacao === 'arquivado' ||
          (filtroSituacao === 'atendimento' && listarStatusPorArea(a).some((s) => s.status === 'ATENDIMENTO')) ||
          (filtroSituacao === 'concluido' && !alunoEstaAtivo(a));
        return bateBusca && bateInstituicao && bateSituacao;
      }),
    );
  }, [alunos, alunosArquivados, buscaComAtraso, filtroInstituicao, filtroSituacao]);

  const nomeInstituicaoPorId = useMemo(
    () => new Map(instituicoes.map((i) => [i.id, i.nome])),
    [instituicoes],
  );

  const aoSubmeterManual = async (e: FormEvent) => {
    e.preventDefault();
    if (!formulario.nome.trim() || !formulario.instituicaoId || !temNecessidade(formulario)) {
      aoAvisar('Preencha o nome, instituição e selecione pelo menos uma necessidade.');
      return;
    }
    await aoCriarManual({ ...formulario, nome: normalizarNome(formulario.nome) });
    setAdicionando(false);
    setFormulario(FORMULARIO_VAZIO);
  };

  const aoSelecionarArquivo = (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (arquivo) aoImportarArquivo(arquivo);
    e.target.value = '';
  };

  return (
    <div className="mt-6">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-center mb-6">
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input type="text" placeholder="Pesquisar aluno..." value={termoBusca} onChange={(e) => aoMudarBusca(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none" />
          </div>
          <select aria-label="Filtrar por instituição" value={filtroInstituicao} onChange={(e) => aoMudarFiltroInstituicao(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="ALL">Todas as instituições</option>
            {instituicoes.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
          </select>
          <select aria-label="Filtrar por situação" value={filtroSituacao} onChange={(e) => aoMudarFiltroSituacao(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">Todas as situações</option>
            <option value="atendimento">Em atendimento</option>
            <option value="concluido">Concluídos</option>
            <option value="arquivado">Arquivados</option>
          </select>
        </div>

        {ehGestora && (
        <div className="flex gap-3 w-full md:w-auto">
          <input type="file" accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" ref={inputArquivoRef} onChange={aoSelecionarArquivo} className="hidden" />
          <button onClick={() => inputArquivoRef.current?.click()} disabled={importando} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors flex items-center gap-2 shadow-sm disabled:opacity-60"><Upload className="w-5 h-5" /> Importar planilhas</button>
          <button onClick={() => setAdicionando(!adicionando)} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors flex items-center gap-2 shadow-sm">
            {adicionando ? <X className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            {adicionando ? 'Cancelar' : 'Cadastro manual'}
          </button>
        </div>
        )}
      </div>

      {adicionando && (
        <form onSubmit={aoSubmeterManual} className="bg-green-50/50 p-6 rounded-2xl border border-green-200 mb-6 shadow-sm">
          <h3 className="font-bold text-green-800 mb-4 flex items-center gap-2"><UserPlus className="w-5 h-5" /> Novo cadastro manual</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nome da criança *</label>
              <input type="text" required value={formulario.nome} onChange={(e) => setFormulario({ ...formulario, nome: e.target.value })} className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-green-500" placeholder="Nome completo" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Instituição *</label>
              <select aria-label="Instituição" required value={formulario.instituicaoId} onChange={(e) => setFormulario({ ...formulario, instituicaoId: e.target.value })} className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-green-500 bg-white">
                <option value="">Selecione...</option>
                {instituicoes.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 bg-white p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Necessidade * <span className="font-normal text-slate-500">(cada área entra na fila de espera)</span></label>
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={formulario.necessidadeFono} onChange={(e) => setFormulario({ ...formulario, necessidadeFono: e.target.checked })} className="w-5 h-5 text-blue-600" /> Fonoaudiólogo</label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={formulario.necessidadePsi} onChange={(e) => setFormulario({ ...formulario, necessidadePsi: e.target.checked })} className="w-5 h-5 text-purple-600" /> Psicólogo</label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={formulario.necessidadeMulti} onChange={(e) => setFormulario({ ...formulario, necessidadeMulti: e.target.checked })} className="w-5 h-5 text-emerald-600" /> Multidisciplinar</label>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Observações iniciais</label>
              <textarea rows={4} value={formulario.observacoes} onChange={(e) => setFormulario({ ...formulario, observacoes: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 resize-none text-sm" placeholder="Detalhes..."></textarea>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="bg-green-600 hover:bg-green-700 text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2"><Save className="w-5 h-5" /> Guardar Criança</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
                <th className="p-4 font-semibold">Nome da criança</th>
                <th className="p-4 font-semibold w-40">Instituição</th>
                <th className="p-4 font-semibold w-24 text-center">Área</th>
                <th className="p-4 font-semibold w-56">Estado</th>
                <th className="p-4 font-semibold w-40">Profissional</th>
                <th className="p-4 font-semibold">Observações</th>
                <th className="p-4 font-semibold w-24 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alunosFiltrados.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">Nenhuma criança encontrada com os filtros atuais.</td></tr>
              ) : (
                alunosFiltrados.map((aluno) => (
                  <tr key={aluno.id} className={`hover:bg-blue-50/20 transition-colors ${aluno.isNew ? 'bg-red-50/40 border-l-4 border-red-500' : ''}`}>
                    <td className="p-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900">{aluno.nome}</span>
                        {aluno.isNew && <span className="bg-red-500 text-white font-black text-[9px] px-2 py-0.5 rounded-full tracking-wide animate-pulse">Novo</span>}
                        {aluno.prioridade && <span title={aluno.motivoPrioridade ?? undefined} className="bg-amber-100 text-amber-800 font-bold text-[9px] px-2 py-0.5 rounded-full tracking-wide border border-amber-200">📢 {aluno.prioridade}</span>}
                      </div>
                    </td>
                    <td className="p-4 text-slate-600 text-xs">{nomeInstituicaoPorId.get(aluno.instituicaoId) || 'Desconhecida'}</td>
                    <td className="p-4 text-center">
                      <div className="flex flex-col gap-1 items-center">
                        {aluno.necessidadeFono && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 text-[10px] rounded font-bold">FONO</span>}
                        {aluno.necessidadePsi && <span className="px-1.5 py-0.5 bg-purple-100 text-purple-800 text-[10px] rounded font-bold">PSI</span>}
                        {aluno.necessidadeMulti && <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded font-bold">MULTI</span>}
                      </div>
                    </td>
                    <td onClick={podeAbrirEdicao ? () => aoAbrirEdicao(aluno) : undefined} className={`p-4 group ${podeAbrirEdicao ? 'cursor-pointer' : ''}`}>
                      <span className="text-xs font-medium text-slate-700 group-hover:text-indigo-600 transition-colors">{formatarEstadoAgrupado(aluno)}</span>
                    </td>
                    <td className="p-4"><span className="text-slate-600 text-xs font-medium">{aluno.profissionalIds.map((id) => nomeProfissionalPorId.get(id)).filter(Boolean).join(', ') || '-'}</span></td>
                    <td onClick={podeAbrirEdicao ? () => aoAbrirEdicao(aluno) : undefined} className={`p-4 text-slate-500 text-xs group ${podeAbrirEdicao ? 'cursor-pointer hover:bg-slate-100/50' : ''}`}>
                      <div className="max-w-[280px] truncate group-hover:text-indigo-600 font-medium transition-colors">{aluno.observacoes || (podeAbrirEdicao ? <span className="italic text-slate-300">Adicionar obs...</span> : '—')}</div>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center gap-1">
                        {ehGestora && <button onClick={() => aoChamarAvaliacao(aluno)} title="Chamar para avaliação" className={`p-1.5 rounded-lg ${aluno.prioridade ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-amber-600'}`}><Megaphone className="w-4 h-4" /></button>}
                        {podeAbrirEdicao && <button onClick={() => aoAbrirEdicao(aluno)} title="Editar" className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg"><Edit2 className="w-4 h-4" /></button>}
                        {ehGestora && (mostrandoArquivados ? (
                          <button onClick={() => aoDesarquivar(aluno.id)} title="Desarquivar" className="text-slate-400 hover:text-emerald-600 p-1.5 rounded-lg"><RotateCcw className="w-4 h-4" /></button>
                        ) : (
                          <button onClick={() => aoArquivar(aluno.id)} title="Arquivar" className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg"><Archive className="w-4 h-4" /></button>
                        ))}
                        {ehGestora && (
                          <button onClick={() => aoExcluir(aluno.id, aluno.nome)} title="Excluir permanentemente" className="text-slate-400 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
