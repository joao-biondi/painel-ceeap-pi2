import { useState, type FormEvent } from 'react';
import { Megaphone, Save, X } from 'lucide-react';
import type { Aluno } from '../types/dominio';

interface ModalChamarAvaliacaoProps {
  aluno: Aluno;
  aoSalvar: (id: string, dados: Partial<Aluno>) => Promise<void>;
  aoFechar: () => void;
  aoAvisar: (texto: string) => void;
}

export function ModalChamarAvaliacao({ aluno, aoSalvar, aoFechar, aoAvisar }: ModalChamarAvaliacaoProps) {
  const [prioridade, setPrioridade] = useState(aluno.prioridade ?? '');
  const [motivo, setMotivo] = useState(aluno.motivoPrioridade ?? '');

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    if (!prioridade.trim()) {
      aoAvisar('Informe a prioridade da chamada.');
      return;
    }
    await aoSalvar(aluno.id, {
      prioridade: prioridade.trim(),
      motivoPrioridade: motivo.trim() || null,
    });
    aoFechar();
  };

  const aoRemoverChamada = async () => {
    await aoSalvar(aluno.id, { prioridade: null, motivoPrioridade: null });
    aoFechar();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-lg my-8 relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <h3 className="text-2xl font-bold text-slate-800 mb-1 flex items-center gap-2"><Megaphone className="w-6 h-6 text-amber-600" /> Chamar para avaliação</h3>
        <p className="text-slate-500 text-sm mb-6">{aluno.nome}</p>

        <form onSubmit={aoSubmeter} className="space-y-5">
          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Prioridade *</label>
            <input
              type="text"
              required
              value={prioridade}
              onChange={(e) => setPrioridade(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 outline-none"
              placeholder="Ex: Alta, Urgente, 1ª da fila..."
            />
          </div>
          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Motivo da prioridade</label>
            <textarea
              rows={4}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 outline-none resize-none text-sm"
              placeholder="Descreva por que esta criança deve ser priorizada..."
            ></textarea>
          </div>

          <div className="flex justify-between items-center gap-3 pt-4 border-t border-slate-100">
            {aluno.prioridade ? (
              <button type="button" onClick={aoRemoverChamada} className="px-4 py-2.5 text-red-600 hover:bg-red-50 rounded-xl font-medium text-sm">Remover chamada</button>
            ) : (
              <span></span>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={aoFechar} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Cancelar</button>
              <button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm">
                <Save className="w-5 h-5" /> Registrar Chamada
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
