import { useMemo, useState } from 'react';
import { CheckCircle, FileText, X } from 'lucide-react';
import type { Aluno, Profissional, RegistroFrequencia } from '../types/dominio';
import {
  dataDeHoje,
  descreverRegistro,
  formatarDataBr,
  registrosDoAlunoNoPeriodo,
} from '../lib/frequencia-util';

interface ModalFichaFrequenciaProps {
  aluno: Aluno;
  registros: RegistroFrequencia[];
  profissionais: Profissional[];
  aoFechar: () => void;
}

const inicioDoMesAtual = (): string => `${dataDeHoje().slice(0, 7)}-01`;

export function ModalFichaFrequencia({ aluno, registros, profissionais, aoFechar }: ModalFichaFrequenciaProps) {
  const [inicio, setInicio] = useState(inicioDoMesAtual());
  const [fim, setFim] = useState(dataDeHoje());

  const nomeProfissionalPorId = useMemo(
    () => new Map(profissionais.map((p) => [p.id, p.nome])),
    [profissionais],
  );

  const registrosDoPeriodo = useMemo(
    () => registrosDoAlunoNoPeriodo(registros, aluno.id, inicio, fim),
    [registros, aluno.id, inicio, fim],
  );

  const totais = useMemo(() => {
    const presencas = registrosDoPeriodo.filter((r) => r.presente).length;
    return { presencas, ausencias: registrosDoPeriodo.length - presencas };
  }, [registrosDoPeriodo]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-2xl my-8 max-h-[85vh] relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <h3 className="text-2xl font-bold text-slate-800 mb-1 flex items-center gap-2">
          <FileText className="w-6 h-6 text-teal-600" /> Ficha Individual de Frequência
        </h3>
        <p className="text-slate-500 text-sm mb-6">{aluno.nome}</p>

        <div className="flex flex-col md:flex-row gap-3 mb-4">
          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">De</label>
            <input type="date" value={inicio} max={fim} onChange={(e) => setInicio(e.target.value)} className="px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Até</label>
            <input type="date" value={fim} min={inicio} max={dataDeHoje()} onChange={(e) => setFim(e.target.value)} className="px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none bg-white text-sm" />
          </div>
          <div className="flex items-end gap-2 md:ml-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold"><CheckCircle className="w-3.5 h-3.5" /> {totais.presencas} presenças</span>
            <span className="inline-flex items-center px-3 py-2 rounded-xl bg-orange-50 text-orange-800 text-xs font-bold">{totais.ausencias} ausências</span>
          </div>
        </div>

        <div className="overflow-y-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left">
            <thead className="sticky top-0">
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs tracking-wide">
                <th className="p-3 font-semibold w-28">Data</th>
                <th className="p-3 font-semibold w-48">Registro</th>
                <th className="p-3 font-semibold w-40">Técnico</th>
                <th className="p-3 font-semibold">Observação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {registrosDoPeriodo.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-slate-500 text-sm">Nenhum lançamento neste período.</td></tr>
              ) : (
                registrosDoPeriodo.map((registro) => (
                  <tr key={registro.id} className={registro.presente ? '' : 'bg-orange-50/40'}>
                    <td className="p-3 text-sm font-semibold text-slate-800">{formatarDataBr(registro.data)}</td>
                    <td className="p-3">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${registro.presente ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>
                        {descreverRegistro(registro)}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-slate-600">{(registro.profissionalId && nomeProfissionalPorId.get(registro.profissionalId)) || '-'}</td>
                    <td className="p-3 text-xs text-slate-600">{registro.observacao || '-'}</td>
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
