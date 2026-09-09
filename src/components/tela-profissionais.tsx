import { useState, type FormEvent } from 'react';
import { Archive, Pencil, Plus, Save, Stethoscope, Trash2, X } from 'lucide-react';
import type { Aluno, EspecialidadeProfissional, Profissional } from '../types/dominio';
import { ROTULO_ESPECIALIDADE } from '../types/dominio';
import { normalizarNome, ordenarPorNome } from '../lib/alunos-util';

interface TelaProfissionaisProps {
  profissionais: Profissional[];
  alunos: Aluno[];
  aoCriar: (nome: string, especialidade: EspecialidadeProfissional) => Promise<void>;
  aoEditar: (id: string, nome: string, especialidade: EspecialidadeProfissional) => Promise<void>;
  aoArquivar: (id: string) => void;
  aoExcluir: (id: string, nome: string) => void;
}

const COR_ESPECIALIDADE: Record<EspecialidadeProfissional, string> = {
  FONO: 'bg-blue-100 text-blue-800',
  PSI: 'bg-purple-100 text-purple-800',
  MULTI: 'bg-emerald-100 text-emerald-800',
  PSICOPEDAGOGIA: 'bg-emerald-100 text-emerald-800',
  PSICOMOTRICIDADE: 'bg-teal-100 text-teal-800',
};

export function TelaProfissionais({ profissionais, alunos, aoCriar, aoEditar, aoArquivar, aoExcluir }: TelaProfissionaisProps) {
  const [nome, setNome] = useState('');
  const [especialidade, setEspecialidade] = useState<EspecialidadeProfissional>('FONO');
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const contarAlunosVinculados = (profissionalId: string) =>
    alunos.filter((a) => a.profissionalIds.includes(profissionalId)).length;

  const cancelarEdicao = () => {
    setEditandoId(null);
    setNome('');
    setEspecialidade('FONO');
  };

  const iniciarEdicao = (prof: Profissional) => {
    setEditandoId(prof.id);
    setNome(prof.nome);
    setEspecialidade(prof.especialidade);
  };

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    const nomeLimpo = normalizarNome(nome);
    if (!nomeLimpo) return;
    if (editandoId) {
      await aoEditar(editandoId, nomeLimpo, especialidade);
    } else {
      await aoCriar(nomeLimpo, especialidade);
    }
    cancelarEdicao();
  };

  return (
    <div className="space-y-6">
      <form onSubmit={aoSubmeter} className="flex flex-col md:flex-row gap-3 bg-indigo-50/50 p-6 rounded-2xl border border-indigo-100 shadow-sm">
        <div className="flex-1">
          <label className="block text-sm font-medium text-indigo-900 mb-1">Nome do profissional</label>
          <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Dra. Ana Silva" className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div className="w-full md:w-56">
          <label className="block text-sm font-medium text-indigo-900 mb-1">Especialidade</label>
          <select aria-label="Especialidade" value={especialidade} onChange={(e) => setEspecialidade(e.target.value as EspecialidadeProfissional)} className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
            <option value="FONO">Fonoaudiologia</option>
            <option value="PSI">Psicologia</option>
            <option value="PSICOPEDAGOGIA">Psicopedagogia</option>
            <option value="PSICOMOTRICIDADE">Psicomotricista</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="w-full bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2">
            {editandoId ? <><Save className="w-5 h-5" /> Salvar</> : <><Plus className="w-5 h-5" /> Adicionar</>}
          </button>
          {editandoId && (
            <button type="button" onClick={cancelarEdicao} className="px-4 py-2.5 rounded-lg font-medium text-slate-600 border border-slate-300 hover:bg-slate-100 transition-colors flex items-center gap-2"><X className="w-5 h-5" /> Cancelar</button>
          )}
        </div>
      </form>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="bg-slate-50 p-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-800 flex items-center gap-2"><Stethoscope className="w-5 h-5 text-slate-500" /> Profissionais do CEEAP</h2>
        </div>
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
              <th className="p-4 font-semibold">Nome</th>
              <th className="p-4 font-semibold w-44 text-center">Especialidade</th>
              <th className="p-4 font-semibold w-44 text-center">Alunos vinculados</th>
              <th className="p-4 font-semibold w-24 text-center">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {profissionais.length === 0 ? (
              <tr><td colSpan={4} className="p-8 text-center text-slate-500">Nenhum profissional cadastrado ainda.</td></tr>
            ) : (
              ordenarPorNome(profissionais).map((prof) => {
                const vinculados = contarAlunosVinculados(prof.id);
                return (
                  <tr key={prof.id} className="hover:bg-slate-50">
                    <td className="p-4 font-medium text-slate-900">{prof.nome}</td>
                    <td className="p-4 text-center"><span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${COR_ESPECIALIDADE[prof.especialidade]}`}>{ROTULO_ESPECIALIDADE[prof.especialidade]}</span></td>
                    <td className="p-4 text-center text-slate-600 font-medium">{vinculados} {vinculados === 1 ? 'aluno' : 'alunos'}</td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => iniciarEdicao(prof)}
                          className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Editar profissional"
                        >
                          <Pencil className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => aoArquivar(prof.id)}
                          disabled={vinculados > 0}
                          className={`p-2 rounded-lg transition-colors ${vinculados > 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-red-600 hover:bg-red-50'}`}
                          title={vinculados > 0 ? 'Não é possível arquivar profissional com alunos vinculados' : 'Arquivar profissional'}
                        >
                          <Archive className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => aoExcluir(prof.id, prof.nome)}
                          disabled={vinculados > 0}
                          className={`p-2 rounded-lg transition-colors ${vinculados > 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-red-700 hover:bg-red-50'}`}
                          title={vinculados > 0 ? 'Não é possível excluir profissional com alunos vinculados' : 'Excluir permanentemente'}
                        >
                          <Trash2 className="w-5 h-5" />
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
  );
}
