import { useState, type FormEvent } from 'react';
import { Archive, CheckCircle, Pencil, Plus, Save, X, XCircle } from 'lucide-react';
import type { Atividade } from '../types/dominio';
import { mensagemPadraoAtividade, mensagemPadraoDaAtividade } from '../lib/lembretes';

interface TelaAtividadesProps {
  atividades: Atividade[];
  aoCriar: (nome: string, contaPresenca: boolean, mensagemLembrete: string) => Promise<void>;
  aoEditar: (id: string, nome: string, contaPresenca: boolean, mensagemLembrete: string) => Promise<void>;
  aoArquivar: (id: string) => void;
}

export function TelaAtividades({ atividades, aoCriar, aoEditar, aoArquivar }: TelaAtividadesProps) {
  const [nome, setNome] = useState('');
  const [contaPresenca, setContaPresenca] = useState(true);
  const [editando, setEditando] = useState<{ id: string; nome: string; contaPresenca: boolean; mensagemLembrete: string } | null>(null);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) return;
    await aoCriar(nomeLimpo, contaPresenca, mensagemPadraoAtividade(nomeLimpo, contaPresenca));
    setNome('');
    setContaPresenca(true);
  };

  const aoSalvarEdicao = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    const nomeLimpo = editando.nome.trim();
    if (!nomeLimpo) return;
    setSalvandoEdicao(true);
    try {
      await aoEditar(editando.id, nomeLimpo, editando.contaPresenca, editando.mensagemLembrete.trim());
      setEditando(null);
    } finally {
      setSalvandoEdicao(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={aoSubmeter} className="flex flex-col md:flex-row md:items-end gap-3 bg-teal-50/50 p-6 rounded-2xl border border-teal-100 shadow-sm">
        <div className="flex-1">
          <label className="block text-sm font-medium text-teal-900 mb-1">Nome da nova atividade</label>
          <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Anamnese, Ludoterapia..." className="w-full px-4 py-2.5 border border-teal-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
        <label className="flex items-center gap-2 text-sm text-teal-900 md:pb-3 whitespace-nowrap">
          <input type="checkbox" checked={contaPresenca} onChange={(e) => setContaPresenca(e.target.checked)} className="w-4 h-4 rounded accent-teal-600" />
          Conta presença (criança precisa ir)
        </label>
        <div className="flex items-end">
          <button type="submit" className="w-full bg-teal-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-teal-700 transition-colors flex items-center justify-center gap-2"><Plus className="w-5 h-5" /> Adicionar</button>
        </div>
      </form>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
              <th className="p-4 font-semibold">Atividade</th>
              <th className="p-4 font-semibold w-56 text-center">Conta presença</th>
              <th className="p-4 font-semibold w-32 text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {atividades.length === 0 ? (
              <tr><td colSpan={3} className="p-8 text-center text-slate-500 text-sm">Nenhuma atividade cadastrada.</td></tr>
            ) : (
              atividades.map((atv) => (
                <tr key={atv.id} className="hover:bg-slate-50">
                  <td className="p-4 font-medium text-slate-900">{atv.nome}</td>
                  <td className="p-4 text-center">
                    {atv.contaPresenca ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800"><CheckCircle className="w-3.5 h-3.5" /> Conta presença</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600"><XCircle className="w-3.5 h-3.5" /> Não precisa ir</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => setEditando({ id: atv.id, nome: atv.nome, contaPresenca: atv.contaPresenca, mensagemLembrete: atv.mensagemLembrete?.trim() ? atv.mensagemLembrete : mensagemPadraoDaAtividade(atv.nome, atv.contaPresenca) })}
                        className="p-2 rounded-lg transition-colors text-slate-400 hover:text-teal-600 hover:bg-teal-50"
                        title="Editar atividade"
                      >
                        <Pencil className="w-5 h-5 mx-auto" />
                      </button>
                      <button
                        onClick={() => aoArquivar(atv.id)}
                        className="p-2 rounded-lg transition-colors text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Excluir atividade"
                      >
                        <Archive className="w-5 h-5 mx-auto" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editando && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4">
          <form onSubmit={aoSalvarEdicao} className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl w-full max-w-md relative animate-in fade-in zoom-in-95">
            <button type="button" onClick={() => setEditando(null)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
            <h3 className="text-2xl font-bold text-slate-800 mb-6">Editar atividade</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editando.nome}
                  onChange={(e) => setEditando({ ...editando, nome: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={editando.contaPresenca}
                  onChange={(e) => setEditando({ ...editando, contaPresenca: e.target.checked })}
                  className="w-4 h-4 rounded accent-teal-600"
                />
                Conta presença (criança precisa ir)
              </label>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mensagem do lembrete (opcional)</label>
                <textarea
                  rows={4}
                  value={editando.mensagemLembrete}
                  onChange={(e) => setEditando({ ...editando, mensagemLembrete: e.target.value })}
                  placeholder="Ex: {saudação}, {data} não é necessário trazer o(a) {nome} — pedimos que os responsáveis compareçam às {horário}h com a {profissional}."
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm resize-none"
                />
                <p className="text-xs text-slate-400 mt-1">Você pode usar, entre chaves, e o sistema troca sozinho: <code>{'{nome}'}</code> (nome da criança), <code>{'{horário}'}</code>, <code>{'{profissional}'}</code>, <code>{'{data}'}</code>, <code>{'{saudação}'}</code>. Deixe em branco para usar a mensagem automática.</p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-6">
              <button type="button" onClick={() => setEditando(null)} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Cancelar</button>
              <button type="submit" disabled={salvandoEdicao} className="bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm">
                <Save className="w-5 h-5" /> {salvandoEdicao ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
