import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BadgeCheck, CheckCircle, Download, ExternalLink, FileCheck, FileSignature, Save, Upload } from 'lucide-react';
import type { FichaEncaminhamento, Instituicao } from '../types/dominio';
import type { EnvioPortal } from '../types/portal';
import { normalizarNome, temNecessidade } from '../lib/alunos-util';
import { usandoFirestore } from '../lib/repositorios';
import { buscarTokenEscola } from '../lib/tokens-portal';
import { aplicarMascaraTelefone } from '../lib/mascaras';

const FICHA_VAZIA: FichaEncaminhamento = {
  cgm: '',
  dataNascimento: '',
  sexo: '',
  anoSerie: '',
  turma: '',
  periodo: '',
  mae: '',
  pai: '',
  endereco: '',
  telefone: '',
  dataEncaminhamento: new Date().toISOString().slice(0, 10),
  sintese: '',
  pergunta1: '',
  pergunta2: '',
  pergunta3: '',
  pergunta4: '',
  pergunta5: '',
  respProfessor: '',
  respDiretor: '',
  respCoordenador: '',
  respPsicopedagogo: '',
};

interface FormularioPortal {
  nome: string;
  instituicaoId: string;
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  necessidadeMulti: boolean;
  prioridade: string;
  motivoPrioridade: string;
  ficha: FichaEncaminhamento;
}

const FORMULARIO_VAZIO: FormularioPortal = {
  nome: '',
  instituicaoId: '',
  necessidadeFono: false,
  necessidadePsi: false,
  necessidadeMulti: false,
  prioridade: '',
  motivoPrioridade: '',
  ficha: FICHA_VAZIA,
};

interface TelaPortalEscolaProps {
  instituicoes: Instituicao[];
  aoEnviar: (envio: EnvioPortal) => Promise<string | null>;
  aoAnexarFichaAssinada: (alunoId: string, arquivo: File) => Promise<boolean>;
  aoAvisar: (texto: string) => void;
}

const descreverProfissionais = (f: FormularioPortal): string => {
  const partes: string[] = [];
  if (f.necessidadeFono) partes.push('Fonoaudiólogo');
  if (f.necessidadePsi) partes.push('Psicólogo');
  if (f.necessidadeMulti) partes.push('Equipe multidisciplinar');
  return partes.join(' e ');
};

const CAMPO = 'w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none bg-slate-50 focus:bg-white text-sm';
const AREA = `${CAMPO} resize-none`;
const ROTULO = 'block text-sm font-bold text-slate-700 mb-1.5';

export function TelaPortalEscola({ instituicoes, aoEnviar, aoAnexarFichaAssinada, aoAvisar }: TelaPortalEscolaProps) {
  const [formulario, setFormulario] = useState<FormularioPortal>(FORMULARIO_VAZIO);
  const [envioConcluido, setEnvioConcluido] = useState<(EnvioPortal & { alunoId: string }) | null>(null);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [anexando, setAnexando] = useState(false);
  const [nomeAnexo, setNomeAnexo] = useState<string | null>(null);
  const inputAnexoRef = useRef<HTMLInputElement>(null);
  const [professoresEscola, setProfessoresEscola] = useState<string[]>([]);
  const [professorSelecionado, setProfessorSelecionado] = useState('');
  const [instituicaoTravada, setInstituicaoTravada] = useState(false);
  const [tokenResolvido, setTokenResolvido] = useState(!usandoFirestore);
  const [tokenValido, setTokenValido] = useState(!usandoFirestore);

  useEffect(() => {
    if (!usandoFirestore) {
      setTokenResolvido(true);
      setTokenValido(true);
      return;
    }
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setTokenResolvido(true);
      setTokenValido(false);
      return;
    }
    let cancelado = false;
    buscarTokenEscola(token)
      .then((dados) => {
        if (cancelado) return;
        setTokenResolvido(true);
        setTokenValido(Boolean(dados));
        if (!dados) {
          aoAvisar('Este link do portal é inválido ou foi revogado. Solicite um novo link à escola.');
          return;
        }
        setProfessoresEscola(dados.professores);
        setInstituicaoTravada(Boolean(dados.instituicaoId));
        const unico = dados.professores.length === 1 ? dados.professores[0] : '';
        if (unico) setProfessorSelecionado(unico);
        setFormulario((atual) => ({
          ...atual,
          instituicaoId: dados.instituicaoId || atual.instituicaoId,
          ficha: { ...atual.ficha, respProfessor: unico || atual.ficha.respProfessor },
        }));
      })
      .catch(() => {
        if (!cancelado) {
          setTokenResolvido(true);
          setTokenValido(false);
          aoAvisar('Não foi possível validar o link da escola. Recarregue a página ou solicite um novo link.');
        }
      });
    return () => {
      cancelado = true;
    };
  }, [aoAvisar]);

  const mudarFicha = (dados: Partial<FichaEncaminhamento>) =>
    setFormulario((atual) => ({ ...atual, ficha: { ...atual.ficha, ...dados } }));

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    if (usandoFirestore && !tokenValido) {
      aoAvisar('O link da escola precisa ser validado antes de enviar o encaminhamento.');
      return;
    }
    if (!formulario.nome.trim() || !formulario.instituicaoId || !temNecessidade(formulario)) {
      aoAvisar('Preencha o nome do aluno, a escola e pelo menos uma necessidade.');
      return;
    }
    if (professoresEscola.length > 0 && !professorSelecionado) {
      aoAvisar('Selecione o professor responsável na lista.');
      return;
    }
    const envio: EnvioPortal = {
      nome: normalizarNome(formulario.nome),
      instituicaoId: formulario.instituicaoId,
      necessidadeFono: formulario.necessidadeFono,
      necessidadePsi: formulario.necessidadePsi,
      necessidadeMulti: formulario.necessidadeMulti,
      observacoes: formulario.ficha.sintese,
      prioridade: formulario.prioridade.trim(),
      motivoPrioridade: formulario.motivoPrioridade.trim(),
      ficha: { ...formulario.ficha, pergunta5: formulario.ficha.pergunta5 || descreverProfissionais(formulario) },
      enviadoPor: professorSelecionado || formulario.ficha.respProfessor.trim() || null,
    };
    const alunoId = await aoEnviar(envio);
    if (!alunoId) return;
    setEnvioConcluido({ ...envio, alunoId });
    setNomeAnexo(null);
    setFormulario({ ...FORMULARIO_VAZIO, ficha: { ...FICHA_VAZIA } });
  };

  const aoSelecionarAnexo = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo || !envioConcluido) return;
    setAnexando(true);
    const anexou = await aoAnexarFichaAssinada(envioConcluido.alunoId, arquivo);
    if (anexou) setNomeAnexo(arquivo.name);
    setAnexando(false);
  };

  const aoGerarFichaPdf = async (modo: 'baixar' | 'visualizar') => {
    if (!envioConcluido) return;
    setGerandoPdf(true);
    try {
      const { gerarFichaEncaminhamentoPdf, visualizarFichaEncaminhamentoPdf } = await import('../lib/ficha-encaminhamento-pdf');
      const dados = {
        nome: envioConcluido.nome,
        nomeEscola: instituicoes.find((i) => i.id === envioConcluido.instituicaoId)?.nome || '',
        ficha: envioConcluido.ficha,
        prioridade: envioConcluido.prioridade || null,
        motivoPrioridade: envioConcluido.motivoPrioridade || null,
      };
      if (modo === 'baixar') gerarFichaEncaminhamentoPdf(dados);
      else visualizarFichaEncaminhamentoPdf(dados);
    } catch {
      aoAvisar('Não foi possível gerar o PDF da ficha. Tente novamente.');
    } finally {
      setGerandoPdf(false);
    }
  };

  if (usandoFirestore && !tokenResolvido) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
        <p role="status" className="text-sm font-semibold text-slate-600">Validando o link da escola…</p>
      </div>
    );
  }

  if (usandoFirestore && !tokenValido) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-800">Link do portal inválido</h1>
          <p className="mt-2 text-sm text-slate-600">Use o link individual enviado pelo CEEAP ou solicite a emissão de outro link.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col p-4 md:p-8">
      <div className="max-w-3xl mx-auto w-full mb-4 flex justify-end items-center">
        <span className="text-xs font-bold text-slate-400 bg-slate-200 px-3 py-1.5 rounded-lg">Portal escolas / CMEIs</span>
      </div>

      <div className="bg-white p-6 md:p-10 rounded-3xl shadow-xl w-full max-w-3xl mx-auto border-t-8 border-indigo-600">
        <div className="mb-6 pb-6 border-b border-slate-200">
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3"><FileSignature className="w-7 h-7 text-indigo-600" /> Ficha de Encaminhamento</h1>
          <p className="text-slate-500 mt-1">Preencha a ficha completa. Ao enviar, o aluno entra na triagem do CEEAP e o PDF oficial é gerado automaticamente, sem papel.</p>
        </div>

        {envioConcluido ? (
          <div className="bg-emerald-50 border border-emerald-200 p-8 rounded-2xl text-center animate-in fade-in zoom-in">
            <CheckCircle className="w-14 h-14 text-emerald-500 mx-auto mb-3" />
            <h3 className="text-xl font-bold text-emerald-800 mb-1">Encaminhamento enviado com sucesso!</h3>
            <p className="text-emerald-600 text-sm mb-1">{envioConcluido.nome} foi inserido(a) na fila de espera do CEEAP.</p>
            <p className="text-slate-500 text-xs max-w-md mx-auto">Baixe a ficha oficial em PDF para colher a assinatura dos pais ou responsáveis (no gov.br ou impressa).</p>
            <div className="mt-6 flex flex-col md:flex-row gap-3 justify-center">
              <button onClick={() => { void aoGerarFichaPdf('visualizar'); }} disabled={gerandoPdf} className="px-6 py-2.5 bg-white border border-indigo-300 text-indigo-700 hover:bg-indigo-50 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-60">
                <FileSignature className="w-4 h-4" /> Ver Ficha na Tela
              </button>
              <button onClick={() => { void aoGerarFichaPdf('baixar'); }} disabled={gerandoPdf} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-60">
                <Download className="w-4 h-4" /> Baixar Ficha (PDF)
              </button>
              <button onClick={() => setEnvioConcluido(null)} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all">Enviar novo aluno</button>
            </div>
            <div className="mt-6 pt-6 border-t border-emerald-200 max-w-md mx-auto">
              <input type="file" accept="application/pdf" ref={inputAnexoRef} onChange={(e) => { void aoSelecionarAnexo(e); }} className="hidden" aria-label="Anexar ficha assinada" />
              {nomeAnexo ? (
                <p className="text-sm font-bold text-emerald-700 flex items-center justify-center gap-2">
                  <FileCheck className="w-5 h-5" /> Ficha assinada anexada: {nomeAnexo}
                </p>
              ) : (
                <>
                  <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-2 mb-4 text-left">
                    <p className="text-xs font-bold text-indigo-800 flex items-center gap-1.5">
                      <FileSignature className="w-4 h-4" /> Assinatura do encaminhamento (gov.br)
                    </p>
                    <p className="text-[11px] text-indigo-700 font-medium leading-relaxed">
                      Baixe a ficha de encaminhamento, assine pelo gov.br e reanexe o PDF assinado. É preciso conta gov.br nível{' '}
                      <strong>prata ou ouro</strong> — a conta bronze não assina.
                    </p>
                    <a
                      href="https://www.gov.br/governodigital/pt-br/identidade/assinatura-eletronica"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 underline"
                    >
                      <ExternalLink className="w-3 h-3" /> Como assinar com o gov.br
                    </a>
                    <a
                      href="https://www.gov.br/governodigital/pt-br/identidade/conta-gov-br/niveis-da-conta-govbr"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 underline"
                    >
                      <ExternalLink className="w-3 h-3" /> Como subir o nível da conta (prata/ouro)
                    </a>
                  </div>
                  <p className="text-xs text-slate-500 mb-3">Já colheu a assinatura? Anexe aqui o PDF assinado — ele fica guardado junto ao registro da criança no CEEAP.</p>
                  <button onClick={() => inputAnexoRef.current?.click()} disabled={anexando} className="px-6 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl font-bold transition-all flex items-center justify-center gap-2 mx-auto disabled:opacity-60">
                    <Upload className="w-4 h-4" /> {anexando ? 'Anexando...' : 'Anexar Ficha Assinada (PDF)'}
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={aoSubmeter} className="space-y-8">
            {professoresEscola.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <BadgeCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                <div className="flex-1">
                  <label className="block text-sm font-bold text-emerald-800 mb-1">Professor(a) responsável *</label>
                  <select
                    required
                    value={professorSelecionado}
                    onChange={(e) => { setProfessorSelecionado(e.target.value); mudarFicha({ respProfessor: e.target.value }); }}
                    className="w-full px-4 py-2.5 rounded-lg border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="">Selecione seu nome...</option>
                    {professoresEscola.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <p className="text-xs text-emerald-700 mt-1">O nome escolhido fica registrado no CEEAP como quem enviou.</p>
                </div>
              </div>
            )}
            <section className="space-y-4">
              <h2 className="text-sm font-black tracking-wide text-indigo-700 border-b border-indigo-100 pb-2">Dados do aluno</h2>
              <div>
                <label className={ROTULO}>Nome completo do aluno *</label>
                <input type="text" required value={formulario.nome} onChange={(e) => setFormulario({ ...formulario, nome: e.target.value })} className={CAMPO} placeholder="Ex: ANNE GABRIELLE DE OLIVEIRA SOUZA" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className={ROTULO}>CGM</label>
                  <input type="text" value={formulario.ficha.cgm} onChange={(e) => mudarFicha({ cgm: e.target.value })} className={CAMPO} />
                </div>
                <div>
                  <label className={ROTULO}>Data de nascimento</label>
                  <input type="date" aria-label="Data de nascimento" value={formulario.ficha.dataNascimento} onChange={(e) => mudarFicha({ dataNascimento: e.target.value })} className={CAMPO} />
                </div>
                <div>
                  <label className={ROTULO}>Sexo</label>
                  <select aria-label="Sexo" value={formulario.ficha.sexo} onChange={(e) => mudarFicha({ sexo: e.target.value })} className={CAMPO}>
                    <option value="">Selecione...</option>
                    <option value="FEMININO">Feminino</option>
                    <option value="MASCULINO">Masculino</option>
                  </select>
                </div>
                <div>
                  <label className={ROTULO}>Período/Turno</label>
                  <select aria-label="Período" value={formulario.ficha.periodo} onChange={(e) => mudarFicha({ periodo: e.target.value })} className={CAMPO}>
                    <option value="">Selecione...</option>
                    <option value="MATUTINO">Matutino</option>
                    <option value="VESPERTINO">Vespertino</option>
                    <option value="INTEGRAL">Integral</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className={ROTULO}>Ano/Série</label>
                  <input type="text" value={formulario.ficha.anoSerie} onChange={(e) => mudarFicha({ anoSerie: e.target.value })} className={CAMPO} placeholder="Ex: MATERNAL II" />
                </div>
                <div>
                  <label className={ROTULO}>Turma</label>
                  <input type="text" value={formulario.ficha.turma} onChange={(e) => mudarFicha({ turma: e.target.value })} className={CAMPO} placeholder="Ex: C" />
                </div>
                <div>
                  <label className={ROTULO}>Data do encaminhamento</label>
                  <input type="date" aria-label="Data do encaminhamento" value={formulario.ficha.dataEncaminhamento} onChange={(e) => mudarFicha({ dataEncaminhamento: e.target.value })} className={CAMPO} />
                </div>
              </div>
              <div>
                <label className={ROTULO}>Instituição / Escola Municipal *</label>
                <select required aria-label="Escola" disabled={instituicaoTravada} value={formulario.instituicaoId} onChange={(e) => setFormulario({ ...formulario, instituicaoId: e.target.value })} className={`${CAMPO} disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed`}>
                  <option value="">Selecione o seu CMEI ou Escola...</option>
                  {instituicoes.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
                </select>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-black tracking-wide text-indigo-700 border-b border-indigo-100 pb-2">Filiação e contato</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={ROTULO}>Mãe</label>
                  <input type="text" value={formulario.ficha.mae} onChange={(e) => mudarFicha({ mae: e.target.value })} className={CAMPO} />
                </div>
                <div>
                  <label className={ROTULO}>Pai</label>
                  <input type="text" value={formulario.ficha.pai} onChange={(e) => mudarFicha({ pai: e.target.value })} className={CAMPO} />
                </div>
                <div>
                  <label className={ROTULO}>Endereço</label>
                  <input type="text" value={formulario.ficha.endereco} onChange={(e) => mudarFicha({ endereco: e.target.value })} className={CAMPO} placeholder="Rua, número, bairro" />
                </div>
                <div>
                  <label className={ROTULO}>Telefone (WhatsApp)</label>
                  <input type="tel" inputMode="numeric" value={formulario.ficha.telefone} onChange={(e) => mudarFicha({ telefone: aplicarMascaraTelefone(e.target.value) })} className={CAMPO} placeholder="(45) 99999-9999" />
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-black tracking-wide text-indigo-700 border-b border-indigo-100 pb-2">Necessidade e demanda</h2>
              <div className="bg-indigo-50/50 p-5 rounded-2xl border border-indigo-100">
                <label className="block text-sm font-bold text-slate-700 mb-3">Necessidade identificada *</label>
                <div className="flex flex-col md:flex-row gap-3">
                  <label className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 flex-1"><input type="checkbox" checked={formulario.necessidadeFono} onChange={(e) => setFormulario({ ...formulario, necessidadeFono: e.target.checked })} className="w-5 h-5 rounded text-indigo-600" /><span className="font-bold text-sm">Fonoaudiologia</span></label>
                  <label className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 flex-1"><input type="checkbox" checked={formulario.necessidadePsi} onChange={(e) => setFormulario({ ...formulario, necessidadePsi: e.target.checked })} className="w-5 h-5 rounded text-indigo-600" /><span className="font-bold text-sm">Psicologia</span></label>
                  <label className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 flex-1"><input type="checkbox" checked={formulario.necessidadeMulti} onChange={(e) => setFormulario({ ...formulario, necessidadeMulti: e.target.checked })} className="w-5 h-5 rounded text-indigo-600" /><span className="font-bold text-sm">Multidisciplinar</span></label>
                </div>
              </div>
              <div>
                <label className={ROTULO}>Síntese da demanda (queixa ou motivo principal)</label>
                <textarea rows={3} value={formulario.ficha.sintese} onChange={(e) => mudarFicha({ sintese: e.target.value })} className={AREA} placeholder="Descreva brevemente a queixa principal..."></textarea>
              </div>
              <div className="bg-amber-50/60 p-5 rounded-2xl border border-amber-100 space-y-3">
                <label className="block text-sm font-bold text-amber-800">Prioridade (opcional — casos que precisam de atenção urgente)</label>
                <input type="text" value={formulario.prioridade} onChange={(e) => setFormulario({ ...formulario, prioridade: e.target.value })} className={CAMPO} placeholder="Ex: Alta" />
                <textarea rows={2} value={formulario.motivoPrioridade} onChange={(e) => setFormulario({ ...formulario, motivoPrioridade: e.target.value })} className={AREA} placeholder="Motivo da prioridade..."></textarea>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-black tracking-wide text-indigo-700 border-b border-indigo-100 pb-2">Dificuldades apresentadas pelo aluno</h2>
              <div>
                <label className={ROTULO}>1. Descreva seu aluno e quais dificuldades ele apresenta (cognitivas, emocionais, sociais, comportamentais, de comunicação e alimentares).</label>
                <textarea rows={4} value={formulario.ficha.pergunta1} onChange={(e) => mudarFicha({ pergunta1: e.target.value })} className={AREA}></textarea>
              </div>
              <div>
                <label className={ROTULO}>2. Já foi estabelecido contato com os pais ou responsáveis para discutir as dificuldades? Houve envolvimento da família e entendimento das dificuldades enfrentadas pela criança?</label>
                <textarea rows={4} value={formulario.ficha.pergunta2} onChange={(e) => mudarFicha({ pergunta2: e.target.value })} className={AREA}></textarea>
              </div>
              <div>
                <label className={ROTULO}>3. Quais são os pontos positivos que a criança apresenta, tanto no contexto escolar quanto no âmbito familiar?</label>
                <textarea rows={3} value={formulario.ficha.pergunta3} onChange={(e) => mudarFicha({ pergunta3: e.target.value })} className={AREA}></textarea>
              </div>
              <div>
                <label className={ROTULO}>4. Quais ações foram realizadas pelo professor, pelos pais/responsáveis e pela equipe pedagógica da escola para melhorar ou amenizar as dificuldades da criança?</label>
                <textarea rows={3} value={formulario.ficha.pergunta4} onChange={(e) => mudarFicha({ pergunta4: e.target.value })} className={AREA}></textarea>
              </div>
              <p className="text-xs text-slate-400">A pergunta 5 (profissional necessário) é preenchida automaticamente a partir da necessidade marcada acima.</p>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-black tracking-wide text-indigo-700 border-b border-indigo-100 pb-2">Responsáveis pelo encaminhamento</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {professoresEscola.length === 0 && (
                  <div>
                    <label className={ROTULO}>Professor(es)</label>
                    <input type="text" value={formulario.ficha.respProfessor} onChange={(e) => mudarFicha({ respProfessor: e.target.value })} className={CAMPO} />
                  </div>
                )}
                <div>
                  <label className={ROTULO}>Diretor(a)</label>
                  <input type="text" value={formulario.ficha.respDiretor} onChange={(e) => mudarFicha({ respDiretor: e.target.value })} className={CAMPO} />
                </div>
                <div>
                  <label className={ROTULO}>Coordenador(a)</label>
                  <input type="text" value={formulario.ficha.respCoordenador} onChange={(e) => mudarFicha({ respCoordenador: e.target.value })} className={CAMPO} />
                </div>
                <div>
                  <label className={ROTULO}>Psicopedagogo(a)</label>
                  <input type="text" value={formulario.ficha.respPsicopedagogo} onChange={(e) => mudarFicha({ respPsicopedagogo: e.target.value })} className={CAMPO} />
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-500">
                A assinatura dos pais ou responsáveis é obrigatória e é feita no PDF gerado após o envio (eletronicamente pelo gov.br ou impressa). Anexar cópia da Certidão de Nascimento (obrigatório) e laudo médico, caso tenha.
              </div>
            </section>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button type="submit" className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2"><Save className="w-5 h-5" /> Enviar Encaminhamento</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
