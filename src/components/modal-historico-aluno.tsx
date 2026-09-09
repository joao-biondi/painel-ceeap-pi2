import { useMemo } from 'react';
import { Archive, CheckCircle, FileText, History, Megaphone, X } from 'lucide-react';
import type { Aluno, Instituicao, Profissional, RegistroFrequencia, RegistroHistorico } from '../types/dominio';
import { formatarEstadoAgrupado } from '../lib/alunos-util';
import { descreverRegistro, formatarDataBr } from '../lib/frequencia-util';

interface ModalHistoricoAlunoProps {
  aluno: Aluno;
  instituicoes: Instituicao[];
  profissionais: Profissional[];
  registros: RegistroFrequencia[];
  historico: RegistroHistorico[];
  aoFechar: () => void;
}

const formatarDataHora = (isoString: string): string =>
  new Date(isoString).toLocaleDateString('pt-BR');

export function ModalHistoricoAluno({
  aluno,
  instituicoes,
  profissionais,
  registros,
  historico,
  aoFechar,
}: ModalHistoricoAlunoProps) {
  const nomeInstituicao = useMemo(
    () => instituicoes.find((i) => i.id === aluno.instituicaoId)?.nome || 'Desconhecida',
    [instituicoes, aluno.instituicaoId],
  );

  const nomeProfissionalPorId = useMemo(
    () => new Map(profissionais.map((p) => [p.id, p.nome])),
    [profissionais],
  );

  const nomesProfissionais = aluno.profissionalIds
    .map((id) => nomeProfissionalPorId.get(id))
    .filter(Boolean)
    .join(', ');

  const registrosDoAluno = useMemo(
    () =>
      registros
        .filter((r) => r.alunoId === aluno.id)
        .sort((a, b) => b.data.localeCompare(a.data)),
    [registros, aluno.id],
  );

  const totais = useMemo(() => {
    const presencas = registrosDoAluno.filter((r) => r.presente).length;
    return { presencas, ausencias: registrosDoAluno.length - presencas };
  }, [registrosDoAluno]);

  const historicoDoAluno = useMemo(
    () =>
      historico
        .filter((h) => h.alunoId === aluno.id)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)),
    [historico, aluno.id],
  );

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-3xl my-8 max-h-[90vh] relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} title="Fechar" className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <h3 className="text-2xl font-bold text-slate-800 mb-1 flex items-center gap-2">
          <FileText className="w-6 h-6 text-slate-600" /> Histórico Completo
        </h3>
        <p className="text-slate-500 text-sm mb-6">{aluno.nome}</p>

        <div className="overflow-y-auto space-y-5 pr-1">
          {aluno.arquivadoEm && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
              <p className="text-sm font-bold text-red-800 flex items-center gap-2 mb-1">
                <Archive className="w-4 h-4" /> Arquivada em {formatarDataHora(aluno.arquivadoEm)}
              </p>
              <p className="text-sm text-red-700">
                <strong>Motivo:</strong> {aluno.motivoArquivamento || 'Não informado'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <p className="text-xs font-bold tracking-wide text-slate-500 mb-1">Instituição</p>
              <p className="text-sm font-semibold text-slate-800">{nomeInstituicao}</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <p className="text-xs font-bold tracking-wide text-slate-500 mb-1">Entrada na fila</p>
              <p className="text-sm font-semibold text-slate-800">{formatarDataHora(aluno.criadoEm)}</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <p className="text-xs font-bold tracking-wide text-slate-500 mb-1">Estado por área</p>
              <p className="text-sm font-semibold text-slate-800">{formatarEstadoAgrupado(aluno)}</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <p className="text-xs font-bold tracking-wide text-slate-500 mb-1">Profissionais</p>
              <p className="text-sm font-semibold text-slate-800">{nomesProfissionais || 'Nenhum vinculado'}</p>
            </div>
          </div>

          {aluno.prioridade && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <p className="text-sm font-bold text-amber-800 flex items-center gap-2 mb-1">
                <Megaphone className="w-4 h-4" /> Prioridade: {aluno.prioridade}
              </p>
              {aluno.motivoPrioridade && (
                <p className="text-sm text-amber-700"><strong>Motivo:</strong> {aluno.motivoPrioridade}</p>
              )}
            </div>
          )}

          {aluno.observacoes && (
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <p className="text-xs font-bold tracking-wide text-slate-500 mb-1">Observações</p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{aluno.observacoes}</p>
            </div>
          )}

          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2"><History className="w-4 h-4 text-slate-500" /> Alterações ({historicoDoAluno.length})</h4>
            </div>
            {historicoDoAluno.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 italic">Nenhuma alteração registrada.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {historicoDoAluno.map((h) => (
                  <li key={h.id} className="p-4">
                    <p className="text-sm text-slate-700">{h.resumo}</p>
                    <p className="text-xs text-slate-400 mt-1">{h.autorNome} · {new Date(h.criadoEm).toLocaleString('pt-BR')}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-sm">Frequências ({registrosDoAluno.length})</h4>
              <div className="flex gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold"><CheckCircle className="w-3 h-3" /> {totais.presencas} presenças</span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 text-xs font-bold">{totais.ausencias} ausências</span>
              </div>
            </div>
            {registrosDoAluno.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 italic">Nenhum lançamento de frequência registado.</p>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs tracking-wide">
                    <th className="p-3 font-semibold w-28">Data</th>
                    <th className="p-3 font-semibold w-44">Registro</th>
                    <th className="p-3 font-semibold w-40">Técnico</th>
                    <th className="p-3 font-semibold">Observação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrosDoAluno.map((registro) => (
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
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
