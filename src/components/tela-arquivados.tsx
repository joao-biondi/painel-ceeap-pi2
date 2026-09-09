import { useMemo, useState } from 'react';
import { ArchiveRestore, Baby, Building, FileText, Search, Stethoscope } from 'lucide-react';
import type { Aluno, Instituicao, Profissional } from '../types/dominio';
import { ROTULO_ESPECIALIDADE } from '../types/dominio';
import { ordenarPorNome } from '../lib/alunos-util';
import { useDebounce } from '../hooks/use-debounce';

interface TelaArquivadosProps {
  alunos: Aluno[];
  instituicoes: Instituicao[];
  profissionais: Profissional[];
  nomeInstituicaoPorId: Map<string, string>;
  ehGestora: boolean;
  aoVerHistorico: (aluno: Aluno) => void;
  aoDesarquivarAluno: (id: string) => void;
  aoDesarquivarInstituicao: (id: string) => void;
  aoDesarquivarProfissional: (id: string) => void;
}

const formatarData = (isoString: string): string =>
  new Date(isoString).toLocaleDateString('pt-BR');

export function TelaArquivados({
  alunos,
  instituicoes,
  profissionais,
  nomeInstituicaoPorId,
  ehGestora,
  aoVerHistorico,
  aoDesarquivarAluno,
  aoDesarquivarInstituicao,
  aoDesarquivarProfissional,
}: TelaArquivadosProps) {
  const [termoBusca, setTermoBusca] = useState('');
  const buscaComAtraso = useDebounce(termoBusca);

  const alunosFiltrados = useMemo(() => {
    const termo = buscaComAtraso.toLowerCase();
    return ordenarPorNome(alunos.filter((a) => a.nome.toLowerCase().includes(termo)));
  }, [alunos, buscaComAtraso]);

  const instituicoesFiltradas = useMemo(() => {
    const termo = buscaComAtraso.toLowerCase();
    return ordenarPorNome(instituicoes.filter((i) => i.nome.toLowerCase().includes(termo)));
  }, [instituicoes, buscaComAtraso]);

  const profissionaisFiltrados = useMemo(() => {
    const termo = buscaComAtraso.toLowerCase();
    return ordenarPorNome(profissionais.filter((p) => p.nome.toLowerCase().includes(termo)));
  }, [profissionais, buscaComAtraso]);

  const totalArquivados = alunos.length + instituicoes.length + profissionais.length;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-1">
          <ArchiveRestore className="w-6 h-6 text-slate-500" /> Arquivados
        </h2>
        <p className="text-slate-500 text-sm mb-4">
          Registos arquivados são preservados para histórico e podem ser restaurados a qualquer momento.
        </p>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Pesquisar nos arquivados..."
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {totalArquivados === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 text-center text-slate-500">
          Nenhum aluno arquivado.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Baby className="w-5 h-5 text-slate-500" /> Crianças <span className="text-sm font-medium text-slate-500">({alunosFiltrados.length})</span>
              </h3>
            </div>
            {alunosFiltrados.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 italic">Nenhuma criança arquivada encontrada.</p>
            ) : (
              <table className="w-full text-left">
                <tbody className="divide-y divide-slate-100">
                  {alunosFiltrados.map((aluno) => (
                    <tr key={aluno.id} className="hover:bg-slate-50">
                      <td className="p-4 font-medium text-slate-900">{aluno.nome}</td>
                      <td className="p-4 text-slate-500 text-xs">{nomeInstituicaoPorId.get(aluno.instituicaoId) || 'Desconhecida'}</td>
                      <td className="p-4 text-slate-500 text-xs max-w-[220px] truncate" title={aluno.motivoArquivamento || undefined}>{aluno.motivoArquivamento || <span className="italic text-slate-400">Motivo não informado</span>}</td>
                      <td className="p-4 text-slate-400 text-xs w-40">Arquivado em {aluno.arquivadoEm && formatarData(aluno.arquivadoEm)}</td>
                      <td className="p-4 text-center w-64">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => aoVerHistorico(aluno)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            <FileText className="w-3.5 h-3.5" /> Histórico
                          </button>
                          {ehGestora && (
                            <button
                              onClick={() => aoDesarquivarAluno(aluno.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                            >
                              <ArchiveRestore className="w-3.5 h-3.5" /> Restaurar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {ehGestora && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Building className="w-5 h-5 text-slate-500" /> Escolas / CMEIs <span className="text-sm font-medium text-slate-500">({instituicoesFiltradas.length})</span>
              </h3>
            </div>
            {instituicoesFiltradas.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 italic">Nenhuma instituição arquivada encontrada.</p>
            ) : (
              <table className="w-full text-left">
                <tbody className="divide-y divide-slate-100">
                  {instituicoesFiltradas.map((inst) => (
                    <tr key={inst.id} className="hover:bg-slate-50">
                      <td className="p-4 font-medium text-slate-900">{inst.nome}</td>
                      <td className="p-4 text-center w-32"><span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${inst.tipo === 'CMEI' ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>{inst.tipo}</span></td>
                      <td className="p-4 text-slate-400 text-xs w-40">Arquivado em {inst.arquivadoEm && formatarData(inst.arquivadoEm)}</td>
                      <td className="p-4 text-center w-40">
                        <button
                          onClick={() => aoDesarquivarInstituicao(inst.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" /> Restaurar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          )}

          {ehGestora && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-slate-500" /> Profissionais <span className="text-sm font-medium text-slate-500">({profissionaisFiltrados.length})</span>
              </h3>
            </div>
            {profissionaisFiltrados.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 italic">Nenhum profissional arquivado encontrado.</p>
            ) : (
              <table className="w-full text-left">
                <tbody className="divide-y divide-slate-100">
                  {profissionaisFiltrados.map((prof) => (
                    <tr key={prof.id} className="hover:bg-slate-50">
                      <td className="p-4 font-medium text-slate-900">{prof.nome}</td>
                      <td className="p-4 text-slate-500 text-xs w-32">{ROTULO_ESPECIALIDADE[prof.especialidade]}</td>
                      <td className="p-4 text-slate-400 text-xs w-40">Arquivado em {prof.arquivadoEm && formatarData(prof.arquivadoEm)}</td>
                      <td className="p-4 text-center w-40">
                        <button
                          onClick={() => aoDesarquivarProfissional(prof.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" /> Restaurar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          )}
        </>
      )}
    </div>
  );
}
