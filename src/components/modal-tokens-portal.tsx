import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Link2, Plus, Trash2, X } from 'lucide-react';
import {
  atualizarProfessoresToken,
  criarTokenEscola,
  observarTokenEscola,
  removerToken,
  type TokenEscolaRegistro,
} from '../lib/tokens-portal';
import { normalizarNome } from '../lib/alunos-util';

interface ModalTokensPortalProps {
  instituicaoId: string;
  nomeInstituicao: string;
  aoFechar: () => void;
}

function montarLink(token: string): string {
  return `${window.location.origin}/?tab=portal&token=${token}`;
}

export function ModalTokensPortal({ instituicaoId, nomeInstituicao, aoFechar }: ModalTokensPortalProps) {
  const [tokenEscola, setTokenEscola] = useState<TokenEscolaRegistro | null>(null);
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const cancelar = observarTokenEscola(
      instituicaoId,
      setTokenEscola,
      (e) => setErro(e.message),
    );
    return cancelar;
  }, [instituicaoId]);

  const aoGerarLink = async () => {
    setErro(null);
    setSalvando(true);
    try {
      await criarTokenEscola(instituicaoId, []);
    } catch (err) {
      console.error('Falha ao gerar link:', err);
      setErro('Não foi possível gerar o link. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  const aoAdicionarProfessor = async (e: FormEvent) => {
    e.preventDefault();
    if (!tokenEscola) return;
    const nomeLimpo = normalizarNome(nome);
    if (!nomeLimpo) return;
    if (tokenEscola.professores.some((p) => p.toLowerCase() === nomeLimpo.toLowerCase())) {
      setNome('');
      return;
    }
    setErro(null);
    try {
      await atualizarProfessoresToken(tokenEscola.token, [...tokenEscola.professores, nomeLimpo]);
      setNome('');
    } catch (err) {
      console.error('Falha ao adicionar professor:', err);
      setErro('Não foi possível adicionar o professor.');
    }
  };

  const aoRemoverProfessor = async (nomeProfessor: string) => {
    if (!tokenEscola) return;
    setErro(null);
    try {
      await atualizarProfessoresToken(
        tokenEscola.token,
        tokenEscola.professores.filter((p) => p !== nomeProfessor),
      );
    } catch (err) {
      console.error('Falha ao remover professor:', err);
      setErro('Não foi possível remover o professor.');
    }
  };

  const aoCopiar = async () => {
    if (!tokenEscola) return;
    try {
      await navigator.clipboard.writeText(montarLink(tokenEscola.token));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch (err) {
      console.error('Falha ao copiar:', err);
      setErro('Não foi possível copiar. Copie o link manualmente.');
    }
  };

  const aoRevogarLink = async () => {
    if (!tokenEscola) return;
    setErro(null);
    try {
      await removerToken(tokenEscola.token);
    } catch (err) {
      console.error('Falha ao revogar:', err);
      setErro('Não foi possível revogar o link.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-5 h-5 text-blue-600 shrink-0" />
            <h2 className="font-bold text-slate-800 truncate">Acesso ao portal — {nomeInstituicao}</h2>
          </div>
          <button onClick={aoFechar} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <p className="text-sm text-slate-500">
            Um único link por escola. Cadastre os professores dela: ao abrir o link, o professor escolhe o próprio nome na lista e a instituição já vem travada.
          </p>

          {erro && <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800">{erro}</div>}

          {!tokenEscola ? (
            <div className="text-center py-6">
              <p className="text-sm text-slate-400 mb-4">Nenhum link gerado ainda para esta escola.</p>
              <button
                onClick={aoGerarLink}
                disabled={salvando}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white px-5 py-2.5 rounded-lg font-medium inline-flex items-center gap-2"
              >
                <Link2 className="w-5 h-5" /> {salvando ? 'Gerando...' : 'Gerar link da escola'}
              </button>
            </div>
          ) : (
            <>
              <div className="border border-slate-200 rounded-xl p-3 flex items-center gap-3 bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold tracking-wide text-slate-500 mb-0.5">Link da escola</p>
                  <p className="text-xs text-slate-500 truncate">{montarLink(tokenEscola.token)}</p>
                </div>
                <button
                  onClick={aoCopiar}
                  className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 shrink-0"
                  title="Copiar link"
                >
                  {copiado ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
                </button>
                <button
                  onClick={aoRevogarLink}
                  className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                  title="Revogar link (gera um novo depois)"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              <div>
                <p className="text-xs font-bold tracking-wide text-slate-500 mb-2">Professores da escola</p>
                <form onSubmit={aoAdicionarProfessor} className="flex flex-col sm:flex-row gap-3 mb-3">
                  <input
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Nome do professor"
                    className="flex-1 px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium flex items-center justify-center gap-2"
                  >
                    <Plus className="w-5 h-5" /> Adicionar
                  </button>
                </form>

                {tokenEscola.professores.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-4">Nenhum professor cadastrado ainda.</p>
                ) : (
                  <ul className="space-y-2">
                    {tokenEscola.professores.map((p) => (
                      <li key={p} className="border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-3">
                        <span className="font-medium text-slate-800 truncate flex-1">{p}</span>
                        <button
                          onClick={() => aoRemoverProfessor(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                          title="Remover professor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
