import { AlertCircle, Info } from 'lucide-react';

export interface MensagemDialogo {
  titulo: string;
  texto: string;
  tipo: 'error' | 'warning' | 'info';
}

export interface ConfirmacaoDialogo {
  titulo: string;
  texto: string;
  aoConfirmar: () => void;
}

interface DialogosProps {
  mensagem: MensagemDialogo | null;
  confirmacao: ConfirmacaoDialogo | null;
  aoFecharMensagem: () => void;
  aoCancelarConfirmacao: () => void;
}

export function Dialogos({ mensagem, confirmacao, aoFecharMensagem, aoCancelarConfirmacao }: DialogosProps) {
  return (
    <>
      {mensagem && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[100] backdrop-blur-sm p-4">
          <div className="bg-white p-6 rounded-3xl shadow-xl w-full max-w-sm animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 mb-4">
              {mensagem.tipo === 'error' ? (
                <AlertCircle className="w-6 h-6 text-red-600" />
              ) : mensagem.tipo === 'warning' ? (
                <AlertCircle className="w-6 h-6 text-amber-500" />
              ) : (
                <Info className="w-6 h-6 text-blue-600" />
              )}
              <h3 className="text-xl font-bold text-slate-800">{mensagem.titulo}</h3>
            </div>
            <p className="text-slate-600 mb-6">{mensagem.texto}</p>
            <div className="flex justify-end">
              <button onClick={aoFecharMensagem} className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-6 py-2 rounded-xl font-bold transition-colors">OK</button>
            </div>
          </div>
        </div>
      )}

      {confirmacao && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[100] backdrop-blur-sm p-4">
          <div className="bg-white p-6 rounded-3xl shadow-xl w-full max-w-sm animate-in fade-in zoom-in-95">
            <h3 className="text-xl font-bold text-slate-800 mb-2">{confirmacao.titulo}</h3>
            <p className="text-slate-600 mb-6">{confirmacao.texto}</p>
            <div className="flex justify-end gap-3">
              <button onClick={aoCancelarConfirmacao} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-xl font-bold">Cancelar</button>
              <button onClick={confirmacao.aoConfirmar} className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-xl font-bold">Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
