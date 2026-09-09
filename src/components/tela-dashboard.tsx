import { Baby, LayoutDashboard, School, Users } from 'lucide-react';
import type { EstatisticasGerais, InstituicaoComContagem } from '../lib/alunos-util';

interface TelaDashboardProps {
  estatisticas: EstatisticasGerais;
  instituicoesComContagem: InstituicaoComContagem[];
}

export function TelaDashboard({ estatisticas, instituicoesComContagem }: TelaDashboardProps) {
  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-4 bg-blue-50 text-blue-600 rounded-xl"><Users className="w-8 h-8" /></div>
          <div><p className="text-sm font-medium text-slate-500">Crianças ativas</p><p className="text-3xl font-bold text-slate-900">{estatisticas.total}</p></div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-4 bg-emerald-50 text-emerald-600 rounded-xl"><Baby className="w-8 h-8" /></div>
          <div><p className="text-sm font-medium text-slate-500">Em CMEIs</p><p className="text-3xl font-bold text-slate-900">{estatisticas.totalCMEI}</p></div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-4 bg-orange-50 text-orange-600 rounded-xl"><School className="w-8 h-8" /></div>
          <div><p className="text-sm font-medium text-slate-500">Em escolas</p><p className="text-3xl font-bold text-slate-900">{estatisticas.totalEscola}</p></div>
        </div>
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-center">
          <div className="flex justify-between items-center mb-1"><span className="text-xs font-bold text-slate-500">Necessidades</span></div>
          <div className="flex justify-between text-sm"><span className="text-slate-600">Fonoaudiologia:</span><span className="font-bold text-blue-700">{estatisticas.totalFono}</span></div>
          <div className="flex justify-between text-sm"><span className="text-slate-600">Psicologia:</span><span className="font-bold text-purple-700">{estatisticas.totalPsi}</span></div>
          <div className="flex justify-between text-sm pt-1 mt-1 border-t border-slate-100"><span className="text-slate-600">Multidisciplinar:</span><span className="font-bold text-emerald-700">{estatisticas.totalMulti}</span></div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 p-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-800 flex items-center gap-2"><LayoutDashboard className="w-5 h-5 text-slate-500" /> Totais Consolidados por Unidade Escolar</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
                <th className="p-4 font-semibold">Instituição</th><th className="p-4 font-semibold w-20 text-center">Tipo</th>
                <th className="p-4 font-semibold w-24 text-center">Fono</th><th className="p-4 font-semibold w-24 text-center">Psico</th>
                <th className="p-4 font-semibold w-24 text-center">Multi</th><th className="p-4 font-semibold w-28 text-center bg-blue-50/50">Total de crianças</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {instituicoesComContagem.map((inst) => (
                <tr key={inst.id} className="hover:bg-slate-50">
                  <td className="p-4 font-medium text-slate-900">{inst.nome}</td>
                  <td className="p-4 text-center"><span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${inst.tipo === 'CMEI' ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>{inst.tipo}</span></td>
                  <td className="p-4 text-center text-blue-700 font-bold">{inst.contagemFono || <span className="text-slate-300 font-normal">-</span>}</td>
                  <td className="p-4 text-center text-purple-700 font-bold">{inst.contagemPsi || <span className="text-slate-300 font-normal">-</span>}</td>
                  <td className="p-4 text-center text-emerald-700 font-bold">{inst.contagemMulti || <span className="text-slate-300 font-normal">-</span>}</td>
                  <td className="p-4 text-center font-bold text-slate-800 text-lg bg-blue-50/30">{inst.contagemTotal || <span className="text-slate-300 font-normal">-</span>}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300">
              <tr>
                <td colSpan={2} className="p-4 text-right">TOTAIS GERAIS:</td>
                <td className="p-4 text-center text-blue-800">{estatisticas.totalFono}</td>
                <td className="p-4 text-center text-purple-800">{estatisticas.totalPsi}</td>
                <td className="p-4 text-center text-emerald-800">{estatisticas.totalMulti}</td>
                <td className="p-4 text-center text-xl">{estatisticas.total}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
