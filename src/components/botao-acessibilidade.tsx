import { useEffect, useState } from 'react';
import { Accessibility, Contrast, Minus, Plus, RotateCcw, X } from 'lucide-react';

const CHAVE_FONTE = 'ceeap_fonte';
const CHAVE_CONTRASTE = 'ceeap_contraste';
const FONTE_PADRAO = 100;
const FONTE_MINIMA = 90;
const FONTE_MAXIMA = 140;
const PASSO = 10;

const lerPreferencia = (chave: string): string | null => {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
};

const gravarPreferencia = (chave: string, valor: string): void => {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    return;
  }
};

const lerFonte = (): number => {
  const guardado = Number(lerPreferencia(CHAVE_FONTE));
  return guardado >= FONTE_MINIMA && guardado <= FONTE_MAXIMA ? guardado : FONTE_PADRAO;
};

export function BotaoAcessibilidade() {
  const [aberto, setAberto] = useState(false);
  const [fonte, setFonte] = useState(lerFonte);
  const [contraste, setContraste] = useState(() => lerPreferencia(CHAVE_CONTRASTE) === 'sim');

  useEffect(() => {
    document.documentElement.style.fontSize = `${fonte}%`;
    gravarPreferencia(CHAVE_FONTE, String(fonte));
  }, [fonte]);

  useEffect(() => {
    document.documentElement.classList.toggle('contraste-alto', contraste);
    gravarPreferencia(CHAVE_CONTRASTE, contraste ? 'sim' : 'nao');
  }, [contraste]);

  const restaurar = () => {
    setFonte(FONTE_PADRAO);
    setContraste(false);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2 print:hidden">
      {aberto && (
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 w-64 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 text-sm">Acessibilidade</span>
            <button
              onClick={() => setAberto(false)}
              className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              aria-label="Fechar acessibilidade"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1.5">Tamanho da letra ({fonte}%)</p>
            <div className="flex gap-2">
              <button
                onClick={() => setFonte((a) => Math.max(FONTE_MINIMA, a - PASSO))}
                disabled={fonte <= FONTE_MINIMA}
                className="flex-1 flex items-center justify-center gap-1 border border-slate-300 rounded-lg py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <Minus className="w-4 h-4" /> Menor
              </button>
              <button
                onClick={() => setFonte((a) => Math.min(FONTE_MAXIMA, a + PASSO))}
                disabled={fonte >= FONTE_MAXIMA}
                className="flex-1 flex items-center justify-center gap-1 border border-slate-300 rounded-lg py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" /> Maior
              </button>
            </div>
          </div>

          <button
            onClick={() => setContraste((a) => !a)}
            aria-pressed={contraste}
            className={`w-full flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium border transition-colors ${contraste ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300 text-slate-700 hover:bg-slate-100'}`}
          >
            <Contrast className="w-4 h-4" /> Alto contraste
          </button>

          <button
            onClick={restaurar}
            className="w-full flex items-center justify-center gap-2 text-slate-500 hover:text-slate-800 text-xs font-medium py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Voltar ao normal
          </button>
        </div>
      )}

      <button
        onClick={() => setAberto((a) => !a)}
        aria-label="Opções de acessibilidade"
        title="Acessibilidade"
        className="group bg-[#2670E8] hover:bg-[#1F5FCC] text-white h-[52px] px-2.5 rounded-xl shadow-lg flex items-center transition-colors focus:outline-none focus:ring-4 focus:ring-blue-300"
      >
        <Accessibility className="w-8 h-8 shrink-0" />
        <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap leading-[1.15] text-left transition-all duration-300 group-hover:max-w-[190px] group-hover:opacity-100 group-hover:ml-2.5 group-hover:mr-1.5 group-focus-visible:max-w-[190px] group-focus-visible:opacity-100 group-focus-visible:ml-2.5">
          <span className="block text-[13px] font-normal">Recursos de</span>
          <span className="block text-[17px] font-extrabold tracking-tight">Acessibilidade</span>
        </span>
      </button>
    </div>
  );
}
