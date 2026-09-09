import { useState, type FormEvent } from 'react';
import { CalendarCheck, Plus, Save, Trash2, X } from 'lucide-react';
import type {
  Aluno,
  Atividade,
  EventoStatus,
  MotivoAusencia,
  Profissional,
  RegistroFrequencia,
} from '../types/dominio';
import { AREA_DA_ESPECIALIDADE } from '../types/dominio';
import {
  ROTULO_EVENTO_STATUS,
  ROTULO_MOTIVO_AUSENCIA,
  formatarDataBr,
} from '../lib/frequencia-util';

export interface LancamentoFrequencia {
  presente: boolean;
  motivoAusencia: MotivoAusencia | null;
  eventoStatus: EventoStatus | null;
  atividade: string | null;
  profissionalId: string | null;
  observacao: string;
}

export interface SessaoLancamento {
  registroExistenteId: string | null;
  presente: boolean;
  motivoAusencia: MotivoAusencia | null;
  eventoStatus: EventoStatus | null;
  atividade: string | null;
  profissionalId: string | null;
  observacao: string;
}

export interface ResultadoLancamento {
  sessoes: SessaoLancamento[];
  removidos: string[];
}

interface SessaoEditavel {
  chave: string;
  registroExistenteId: string | null;
  presente: boolean;
  motivoAusencia: MotivoAusencia | '';
  atividade: string;
  profissionalId: string;
  observacao: string;
}

interface ModalLancarFrequenciaProps {
  aluno: Aluno;
  data: string;
  registrosExistentes: RegistroFrequencia[];
  profissionais: Profissional[];
  atividades: Atividade[];
  aoSalvar: (resultado: ResultadoLancamento) => Promise<void>;
  aoFechar: () => void;
}

let contadorChave = 0;
const novaChave = (): string => `sessao-${(contadorChave += 1)}`;

export function ModalLancarFrequencia({
  aluno,
  data,
  registrosExistentes,
  profissionais,
  atividades,
  aoSalvar,
  aoFechar,
}: ModalLancarFrequenciaProps) {
  const profissionalSugerido = (() => {
    const ordemAreas = ['PSI', 'FONO', 'MULTI'] as const;
    const areaEmAtendimento = (esp: Profissional['especialidade']) => {
      const area = AREA_DA_ESPECIALIDADE[esp];
      return (
        (area === 'PSI' && aluno.statusPsi === 'ATENDIMENTO') ||
        (area === 'FONO' && aluno.statusFono === 'ATENDIMENTO') ||
        (area === 'MULTI' && aluno.statusMulti === 'ATENDIMENTO')
      );
    };
    const atribuidos = profissionais
      .filter((p) => aluno.profissionalIds.includes(p.id) && areaEmAtendimento(p.especialidade))
      .sort(
        (a, b) =>
          ordemAreas.indexOf(AREA_DA_ESPECIALIDADE[a.especialidade]) -
          ordemAreas.indexOf(AREA_DA_ESPECIALIDADE[b.especialidade]),
      );
    return atribuidos[0]?.id ?? '';
  })();

  const sessaoDoRegistro = (registro: RegistroFrequencia): SessaoEditavel => ({
    chave: novaChave(),
    registroExistenteId: registro.id,
    presente: registro.presente,
    motivoAusencia: registro.motivoAusencia ?? '',
    atividade: registro.atividade ?? '',
    profissionalId: registro.profissionalId ?? '',
    observacao: registro.observacao ?? '',
  });

  const sessaoNova = (profissionalId: string): SessaoEditavel => ({
    chave: novaChave(),
    registroExistenteId: null,
    presente: true,
    motivoAusencia: '',
    atividade: '',
    profissionalId,
    observacao: '',
  });

  const [sessoes, setSessoes] = useState<SessaoEditavel[]>(
    registrosExistentes.length > 0
      ? registrosExistentes.map(sessaoDoRegistro)
      : [sessaoNova(profissionalSugerido)],
  );
  const [eventoStatus, setEventoStatus] = useState<EventoStatus | ''>(
    registrosExistentes.find((r) => r.eventoStatus)?.eventoStatus ?? '',
  );
  const [removidos, setRemovidos] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  const atualizarSessao = (chave: string, mudanca: Partial<SessaoEditavel>) => {
    setSessoes((atual) => atual.map((s) => (s.chave === chave ? { ...s, ...mudanca } : s)));
  };

  const aoTrocarAtividade = (chave: string, valor: string) => {
    const atv = atividades.find((a) => a.nome === valor);
    atualizarSessao(chave, atv ? { atividade: valor, presente: atv.contaPresenca } : { atividade: valor });
  };

  const adicionarSessao = () => {
    const usados = new Set(sessoes.map((s) => s.profissionalId).filter(Boolean));
    const proximo = aluno.profissionalIds.find((id) => !usados.has(id)) ?? '';
    setSessoes((atual) => [...atual, sessaoNova(proximo)]);
  };

  const removerSessao = (chave: string) => {
    setSessoes((atual) => {
      const alvo = atual.find((s) => s.chave === chave);
      if (alvo?.registroExistenteId) setRemovidos((ids) => [...ids, alvo.registroExistenteId!]);
      return atual.filter((s) => s.chave !== chave);
    });
  };

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      await aoSalvar({
        sessoes: sessoes.map((s) => ({
          registroExistenteId: s.registroExistenteId,
          presente: s.presente,
          motivoAusencia: s.presente ? null : s.motivoAusencia || null,
          eventoStatus: eventoStatus || null,
          atividade: s.atividade || null,
          profissionalId: s.profissionalId || null,
          observacao: s.observacao.trim(),
        })),
        removidos,
      });
      aoFechar();
    } finally {
      setSalvando(false);
    }
  };

  const nomePorId = new Map(profissionais.map((p) => [p.id, p.nome]));

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-[60] backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white p-6 md:p-8 rounded-3xl shadow-2xl flex flex-col w-full max-w-lg md:max-w-3xl landscape:max-w-4xl my-8 max-h-[90vh] overflow-hidden relative animate-in fade-in zoom-in-95">
        <button onClick={aoFechar} className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-full"><X className="w-5 h-5" /></button>
        <h3 className="text-2xl font-bold text-slate-800 mb-1 flex items-center gap-2">
          <CalendarCheck className="w-6 h-6 text-teal-600" /> Lançar frequência
        </h3>
        <p className="text-slate-500 text-sm mb-6">{aluno.nome} — {formatarDataBr(data)}</p>

        <form onSubmit={aoSubmeter} className="flex flex-col min-h-0 flex-1">
          <div className="space-y-4 overflow-y-auto min-h-0 flex-1 pr-1 -mr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sessoes.map((sessao, indice) => (
            <div key={sessao.chave} className="border border-slate-200 rounded-2xl p-4 space-y-4 relative">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wide text-slate-400">Atendimento {sessoes.length > 1 ? indice + 1 : ''}</span>
                {(sessoes.length > 1 || sessao.registroExistenteId) && (
                  <button type="button" onClick={() => removerSessao(sessao.chave)} className="text-slate-400 hover:text-red-600 p-1 rounded-lg" title="Apagar este lançamento">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Profissional</label>
                <select
                  aria-label="Profissional do atendimento"
                  value={sessao.profissionalId}
                  onChange={(e) => atualizarSessao(sessao.chave, { profissionalId: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 bg-white outline-none"
                >
                  <option value="">Não informado</option>
                  {profissionais.map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                  {sessao.profissionalId && !nomePorId.has(sessao.profissionalId) && (
                    <option value={sessao.profissionalId}>Profissional removido</option>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => atualizarSessao(sessao.chave, { presente: true })}
                  className={`p-3 rounded-2xl border-2 font-bold text-sm transition-all ${sessao.presente ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-500 hover:border-emerald-200'}`}
                >
                  Presente
                </button>
                <button
                  type="button"
                  onClick={() => atualizarSessao(sessao.chave, { presente: false })}
                  className={`p-3 rounded-2xl border-2 font-bold text-sm transition-all ${!sessao.presente ? 'border-orange-500 bg-orange-50 text-orange-800' : 'border-slate-200 text-slate-500 hover:border-orange-200'}`}
                >
                  Ausente
                </button>
              </div>

              {!sessao.presente && (
                <div>
                  <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Motivo da ausência</label>
                  <select
                    aria-label="Motivo da ausência"
                    value={sessao.motivoAusencia}
                    onChange={(e) => atualizarSessao(sessao.chave, { motivoAusencia: e.target.value as MotivoAusencia | '' })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 bg-white outline-none"
                  >
                    <option value="">Selecionar depois</option>
                    {Object.entries(ROTULO_MOTIVO_AUSENCIA).map(([valor, rotulo]) => (
                      <option key={valor} value={valor}>{rotulo}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Atividade da sessão (opcional)</label>
                <select
                  aria-label="Atividade da sessão"
                  value={sessao.atividade}
                  onChange={(e) => aoTrocarAtividade(sessao.chave, e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 bg-white outline-none"
                >
                  <option value="">Atendimento normal</option>
                  {atividades.map((a) => (
                    <option key={a.id} value={a.nome}>{a.nome}</option>
                  ))}
                  {sessao.atividade && !atividades.some((a) => a.nome === sessao.atividade) && (
                    <option value={sessao.atividade}>{sessao.atividade}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Observação</label>
                <input
                  type="text"
                  value={sessao.observacao}
                  onChange={(e) => atualizarSessao(sessao.chave, { observacao: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none text-sm"
                  placeholder='Ex: "veio com a mãe"...'
                />
              </div>
            </div>
          ))}
          </div>

          <button type="button" onClick={adicionarSessao} className="w-full border-2 border-dashed border-slate-300 text-slate-500 hover:border-teal-400 hover:text-teal-600 rounded-2xl py-2.5 font-medium text-sm flex items-center justify-center gap-2">
            <Plus className="w-4 h-4" /> Adicionar profissional (mesmo dia)
          </button>

          <div>
            <label className="block text-xs font-bold tracking-wide text-slate-500 mb-1">Evento de status (opcional)</label>
            <select
              aria-label="Evento de status"
              value={eventoStatus}
              onChange={(e) => setEventoStatus(e.target.value as EventoStatus | '')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 bg-white outline-none"
            >
              <option value="">Nenhum</option>
              {Object.entries(ROTULO_EVENTO_STATUS).map(([valor, rotulo]) => (
                <option key={valor} value={valor}>{rotulo}</option>
              ))}
            </select>
          </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-slate-100 shrink-0">
            <button type="button" onClick={aoFechar} className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 rounded-xl font-medium text-sm">Cancelar</button>
            <button type="submit" disabled={salvando} className="bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white px-8 py-2.5 rounded-xl font-medium flex items-center gap-2 shadow-sm text-sm">
              <Save className="w-5 h-5" /> {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
