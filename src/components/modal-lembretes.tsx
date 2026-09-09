import { useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, UserPlus, X } from 'lucide-react';
import { DIAS_ATENDIMENTO, type Aluno, type Atividade, type DiaSemana, type Profissional } from '../types/dominio';
import {
  diaAtendimentoDoEnvio,
  diaEnvioPadrao,
  linhasDeConvocacao,
  linhasDeLembrete,
  montarLinkWhatsApp,
  montarMensagemConvocacao,
  rotuloDoDia,
  saudacaoPorHora,
} from '../lib/lembretes';

interface ModalLembretesProps {
  alunos: Aluno[];
  profissionaisPorId: Map<string, Profissional>;
  nomeInstituicaoPorId: Map<string, string>;
  atividades: Atividade[];
  aoFechar: () => void;
}

type AbaLembrete = 'lembrete' | 'convocacao';

export function ModalLembretes({ alunos, profissionaisPorId, nomeInstituicaoPorId, atividades, aoFechar }: ModalLembretesProps) {
  const hoje = useMemo(() => new Date(), []);
  const [aba, setAba] = useState<AbaLembrete>('lembrete');
  const [diaEnvio, setDiaEnvio] = useState<DiaSemana>(() => diaEnvioPadrao(hoje));
  const [copiado, setCopiado] = useState<string | null>(null);
  const [semMae, setSemMae] = useState<Record<string, boolean>>({});

  const convocacoes = useMemo(
    () => linhasDeConvocacao(alunos, { hoje, profissionaisPorId, nomeInstituicaoPorId }),
    [alunos, hoje, profissionaisPorId, nomeInstituicaoPorId],
  );

  const contaPresencaPorNome = useMemo(
    () => new Map(atividades.map((a) => [a.nome, a.contaPresenca])),
    [atividades],
  );
  const templatePorNome = useMemo(
    () => new Map(atividades.filter((a) => a.mensagemLembrete?.trim()).map((a) => [a.nome, a.mensagemLembrete as string])),
    [atividades],
  );
  const diaAtendimento = diaAtendimentoDoEnvio(diaEnvio);
  const ehAmanha = diaEnvio !== 5;
  const linhas = useMemo(
    () => linhasDeLembrete(alunos, diaAtendimento, { hoje, profissionaisPorId, contaPresencaPorNome, templatePorNome, ehAmanha }),
    [alunos, diaAtendimento, ehAmanha, hoje, profissionaisPorId, contaPresencaPorNome, templatePorNome],
  );

  const aoCopiar = async (chave: string, mensagem: string) => {
    try {
      await navigator.clipboard.writeText(mensagem);
      setCopiado(chave);
      setTimeout(() => setCopiado((atual) => (atual === chave ? null : atual)), 2000);
    } catch (err) {
      console.error('Falha ao copiar:', err);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <h2 className="font-bold text-slate-800 truncate">Lembretes de atendimento</h2>
          </div>
          <button onClick={aoFechar} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setAba('lembrete')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold transition-colors ${aba === 'lembrete' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <MessageCircle className="w-4 h-4" /> Lembretes de véspera
            </button>
            <button
              type="button"
              onClick={() => setAba('convocacao')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold transition-colors ${aba === 'convocacao' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <UserPlus className="w-4 h-4" /> Convocação (1ª vez){convocacoes.length > 0 ? ` (${convocacoes.length})` : ''}
            </button>
          </div>

          {aba === 'lembrete' && (
          <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-600">Enviando na:</span>
            {DIAS_ATENDIMENTO.map((d) => (
              <button
                key={d.valor}
                type="button"
                onClick={() => setDiaEnvio(d.valor)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${diaEnvio === d.valor ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'}`}
              >
                {d.abreviacao}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500">
            {linhas.length === 0
              ? `Nenhuma criança em atendimento na ${rotuloDoDia(diaAtendimento)} — nada a enviar na ${rotuloDoDia(diaEnvio)}.`
              : `Na ${rotuloDoDia(diaEnvio)} você avisa os atendimentos de ${rotuloDoDia(diaAtendimento)}: ${linhas.length} lembrete(s). Clique em Abrir WhatsApp (mensagem já pronta) ou Copiar.`}
          </p>

          <ul className="space-y-3">
            {linhas.map((linha) => {
              const chave = `${linha.alunoId}-${linha.area}`;
              return (
                <li key={chave} className="border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-800">{linha.nome}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{linha.rotuloArea}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600">{linha.tipo === 'ATENDIMENTO' ? 'Atendimento' : linha.tipo}</span>
                    <span className="text-xs text-slate-500">{linha.hora ? `${linha.hora}h` : 'sem horário'}</span>
                  </div>
                  <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2">{linha.mensagem}</p>
                  <div className="flex items-center gap-2">
                    {linha.linkWhatsApp ? (
                      <a
                        href={linha.linkWhatsApp}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" /> Abrir WhatsApp
                      </a>
                    ) : (
                      <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">sem telefone cadastrado</span>
                    )}
                    <button
                      onClick={() => aoCopiar(chave, linha.mensagem)}
                      className="text-slate-500 hover:text-blue-700 hover:bg-blue-50 text-sm px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5"
                    >
                      {copiado === chave ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      {copiado === chave ? 'Copiado' : 'Copiar mensagem'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          </>
          )}

          {aba === 'convocacao' && (
            <>
              <p className="text-xs text-slate-500">
                {convocacoes.length === 0
                  ? 'Nenhuma criança em Espera com profissional e agenda (dias + horário) definidos. Preencha a agenda na ficha da criança para gerar a convocação.'
                  : `${convocacoes.length} criança(s) prontas para convocar. A data e o horário vêm da agenda da ficha. Desmarque "1ª sessão só com a mãe" se o primeiro atendimento já for com o aluno.`}
              </p>
              <ul className="space-y-3">
                {convocacoes.map((linha) => {
                  const incluirMae = !semMae[linha.chave];
                  const mensagem = montarMensagemConvocacao({
                    saudacao: saudacaoPorHora(hoje),
                    aluno: linha.nome,
                    areaAtendimento: linha.areaAtendimento,
                    escola: linha.escola,
                    diaRotulo: linha.diaRotulo,
                    data: linha.data,
                    ehAmanha: linha.ehAmanha,
                    hora: linha.hora,
                    incluirMae,
                  });
                  const link = montarLinkWhatsApp(linha.telefone, mensagem);
                  return (
                    <li key={linha.chave} className="border border-slate-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-800">{linha.nome}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{linha.rotuloArea}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700">{linha.ehAmanha ? `Amanhã (${linha.data})` : `${linha.diaRotulo}, ${linha.data}`}</span>
                        <span className="text-xs text-slate-500">{linha.hora}h</span>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={incluirMae}
                          onChange={(e) => setSemMae((atual) => ({ ...atual, [linha.chave]: !e.target.checked }))}
                          className="w-4 h-4 rounded accent-emerald-600"
                        />
                        1ª sessão somente com a mãe (incluir aviso na mensagem)
                      </label>
                      <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2 whitespace-pre-line">{mensagem}</p>
                      <div className="flex items-center gap-2">
                        {link ? (
                          <a
                            href={link}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-4 h-4" /> Abrir WhatsApp
                          </a>
                        ) : (
                          <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">sem telefone cadastrado</span>
                        )}
                        <button
                          onClick={() => aoCopiar(linha.chave, mensagem)}
                          className="text-slate-500 hover:text-blue-700 hover:bg-blue-50 text-sm px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5"
                        >
                          {copiado === linha.chave ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          {copiado === linha.chave ? 'Copiado' : 'Copiar mensagem'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
