import { useState, type FormEvent } from 'react';
import { Archive, Link2, Pencil, Plus, Save, X } from 'lucide-react';
import type { TipoInstituicao } from '../types/dominio';
import type { InstituicaoComContagem } from '../lib/alunos-util';
import { normalizarNome } from '../lib/alunos-util';
import { usandoFirestore } from '../lib/repositorios';
import { ModalTokensPortal } from './modal-tokens-portal';

interface TelaInstituicoesProps {
  instituicoesComContagem: InstituicaoComContagem[];
  aoCriar: (nome: string, tipo: TipoInstituicao) => Promise<void>;
  aoEditar: (id: string, nome: string, tipo: TipoInstituicao) => Promise<void>;
  aoArquivar: (id: string) => void;
}

export function TelaInstituicoes({ instituicoesComContagem, aoCriar, aoEditar, aoArquivar }: TelaInstituicoesProps) {
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoInstituicao>('CMEI');
  const [acessosDe, setAcessosDe] = useState<{ id: string; nome: string } | null>(null);
  const [editando, setEditando] = useState<{ id: string; nome: string; tipo: TipoInstituicao } | null>(null);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    const nomeLimpo = normalizarNome(nome);
    if (!nomeLimpo) return;
    await aoCriar(nomeLimpo, tipo);
    setNome('');
  };

  const aoSalvarEdicao = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    const nomeLimpo = normalizarNome(editando.nome);
    if (!nomeLimpo) return;
    setSalvandoEdicao(true);
    try {
      await aoEditar(editando.id, nomeLimpo, editando.tipo);
      setEditando(null);
    } finally {
      setSalvandoEdicao(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={aoSubmeter} className="flex flex-col md:flex-row gap-3 bg-blue-50/50 p-6 rounded-2xl border border-blue-100 shadow-sm">
        <div className="flex-1">
          <label className="block text-sm font-medium text-blue-900 mb-1">Nome da nova instituição</label>
          <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Escola Municipal..." className="w-full px-4 py-2.5 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div className="w-full md:w-48">
          <label className="block text-sm font-medium text-blue-900 mb-1">Tipo</label>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoInstituicao)} className="w-full px-4 py-2.5 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="CMEI">CMEI</option>
            <option value="ESCOLA">Escola</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className="w-full bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"><Plus className="w-5 h-5" /> Adicionar</button>
        </div>
      </form>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
              <th className="p-4 font-semibold">Nome</th>
              <th className="p-4 font-semibold w-32 text-center">Tipo</th>
              <th className="p-4 font-semibold w-40 text-center">Crianças registradas</th>
              <th className="p-4 font-semibold w-40 text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {instituicoesComContagem.map((inst) => (
              <tr key={inst.id} className="hover:bg-slate-50">
                <td className="p-4 font-medium text-slate-900">{inst.nome}</td>
                <td className="p-4 text-center"><span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${inst.tipo === 'CMEI' ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>{inst.tipo}</span></td>
                <td className="p-4 text-center text-slate-600 font-medium">{inst.contagemTotal} {inst.contagemTotal === 1 ? 'criança' : 'crianças'}</td>
                <td className="p-4">
                  <div className="flex items-center justify-center gap-1">
                    <button
                      onClick={() => setEditando({ id: inst.id, nome: inst.nome, tipo: inst.tipo })}
                      className="p-2 rounded-lg transition-colors text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                      title="Editar instituição"
                    >
                      <Pencil className="w-5 h-5 mx-auto" />
                    </button>
                    {usandoFirestore && (
                      <button
                        onClick={() => setAcessosDe({ id: inst.id, nome: inst.nome })}
                        className="p-2 rounded-lg transition-colors text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                        title="Acessos do portal (links por professor)"
                      >
                        <Link2 className="w-5 h-5 mx-auto" />
                      </button>
                    )}
                    <button
                      onClick={() => aoArquivar(inst.id)}
                      disabled={inst.contagemTotal > 0}
                      className={`p-2 rounded-lg transition-colors ${inst.contagemTotal > 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-red-600 hover:bg-red-50'}`}
                      title={inst.contagemTotal > 0 ? 'Não é possível arquivar escola com crianças registradas' : 'Arquivar escola'}
                    >
                      <Archive className="w-5 h-5 mx-auto" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {acessosDe && (
        <ModalTokensPortal
          instituicaoId={acessosDe.id}
          nomeInstituicao={acessosDe.nome}
          aoFechar={() => setAcessosDe(null)}
        />
      )}

      {editando && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4">
          <form onSubmit={aoSalvarEdicao} className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl w-full max-w-md relative animate-in fade-in zoom-in-95">
            <button type="button" onClick={() => setEditando(null)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
            <h3 className="text-2xl font-bold text-slate-800 mb-6">Editar instituição</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editando.nome}
                  onChange={(e) => setEditando({ ...editando, nome: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                <select
                  value={editando.tipo}
                  onChange={(e) => setEditando({ ...editando, tipo: e.target.value as TipoInstituicao })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="CMEI">CMEI</option>
                  <option value="ESCOLA">Escola</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-6">
              <button type="button" onClick={() => setEditando(null)} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Cancelar</button>
              <button type="submit" disabled={salvandoEdicao} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm">
                <Save className="w-5 h-5" /> {salvandoEdicao ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
