import { useState, type FormEvent } from 'react';
import { Archive, X } from 'lucide-react';
import type { Aluno } from '../types/dominio';

interface ModalArquivarAlunoProps {
  aluno: Aluno;
  aoConfirmar: (motivo: string) => Promise<void>;
  aoFechar: () => void;
}

export function ModalArquivarAluno({ aluno, aoConfirmar, aoFechar }: ModalArquivarAlunoProps) {
  const [motivo, setMotivo] = useState('');

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    await aoConfirmar(motivo.trim());
    aoFechar();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-lg my-8 relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} title="Fechar" className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <h3 className="text-2xl font-bold text-slate-800 mb-1 flex items-center gap-2"><Archive className="w-6 h-6 text-red-600" /> Arquivar Criança</h3>
        <p className="text-slate-500 text-sm mb-6">{aluno.nome}</p>

        <form onSubmit={aoSubmeter} className="space-y-5">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
            A criança será arquivada e sairá das listagens ativas, mas todo o histórico (ficha, frequências, prioridade) fica preservado e consultável na aba <strong>Arquivados</strong>.
          </div>
          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Motivo do arquivamento</label>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-400 outline-none resize-none text-sm"
              placeholder="Ex: Alta do atendimento, transferência de município, atendimento particular..."
            ></textarea>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={aoFechar} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Cancelar</button>
            <button type="submit" className="bg-red-600 hover:bg-red-700 text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm">
              <Archive className="w-5 h-5" /> Arquivar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
