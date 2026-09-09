import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, KeyRound, Loader2, LogIn, ShieldAlert } from 'lucide-react';
import { confirmarRedefinicao, verificarCodigoRedefinicao } from '../lib/auth';
import { BRASAO_SANTA_HELENA } from '../lib/brasao-santa-helena';

interface TelaRedefinirSenhaProps {
  oobCode: string;
  aoConcluir: () => void;
}

type Estado = 'verificando' | 'valido' | 'invalido' | 'concluido';

export function TelaRedefinirSenha({ oobCode, aoConcluir }: TelaRedefinirSenhaProps) {
  const [estado, setEstado] = useState<Estado>('verificando');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    verificarCodigoRedefinicao(oobCode)
      .then((emailConta) => {
        if (cancelado) return;
        setEmail(emailConta);
        setEstado('valido');
      })
      .catch(() => {
        if (cancelado) return;
        setEstado('invalido');
      });
    return () => {
      cancelado = true;
    };
  }, [oobCode]);

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (senha.length < 6) {
      setErro('A senha precisa ter ao menos 6 caracteres.');
      return;
    }
    if (senha !== confirmacao) {
      setErro('As senhas não conferem.');
      return;
    }
    setSalvando(true);
    try {
      await confirmarRedefinicao(oobCode, senha);
      setEstado('concluido');
    } catch (err) {
      console.error('Falha ao redefinir senha:', err);
      setErro('Não foi possível redefinir. O link pode ter expirado — peça um novo.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          <div className="bg-gradient-to-br from-blue-800 to-blue-600 px-8 pt-8 pb-10 text-center">
            <div className="inline-flex items-center justify-center w-24 h-24 bg-white/95 rounded-2xl shadow-lg mb-4 p-2">
              <img src={BRASAO_SANTA_HELENA} alt="Brasão de Santa Helena — PR" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">Painel CEEAP</h1>
            <p className="text-blue-100 mt-1 text-sm font-medium">Redefinição de senha</p>
          </div>

          <div className="px-8 py-8">
            {estado === 'verificando' && (
              <div className="flex flex-col items-center gap-3 py-6 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                <p className="text-sm font-medium">Validando o link...</p>
              </div>
            )}

            {estado === 'invalido' && (
              <div className="text-center py-4">
                <div className="inline-flex items-center justify-center w-14 h-14 bg-red-100 rounded-full mb-4">
                  <ShieldAlert className="w-7 h-7 text-red-600" />
                </div>
                <h2 className="font-bold text-slate-800 mb-1">Link inválido ou expirado</h2>
                <p className="text-sm text-slate-500 mb-6">Peça um novo link em "Esqueci minha senha" na tela de acesso.</p>
                <button onClick={aoConcluir} className="w-full bg-blue-700 hover:bg-blue-800 text-white px-8 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors">
                  <LogIn className="w-5 h-5" /> Voltar ao acesso
                </button>
              </div>
            )}

            {estado === 'concluido' && (
              <div className="text-center py-4">
                <div className="inline-flex items-center justify-center w-14 h-14 bg-emerald-100 rounded-full mb-4">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                </div>
                <h2 className="font-bold text-slate-800 mb-1">Senha redefinida!</h2>
                <p className="text-sm text-slate-500 mb-6">Já pode entrar com a nova senha.</p>
                <button onClick={aoConcluir} className="w-full bg-blue-700 hover:bg-blue-800 text-white px-8 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors">
                  <LogIn className="w-5 h-5" /> Ir para o acesso
                </button>
              </div>
            )}

            {estado === 'valido' && (
              <form onSubmit={aoSubmeter} className="space-y-5">
                <p className="text-sm text-slate-500 text-center">
                  Definindo nova senha para <span className="font-semibold text-slate-700">{email}</span>
                </p>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Nova senha</label>
                  <input type="password" required autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="mínimo 6 caracteres" className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 focus:bg-white transition-colors" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Confirmar nova senha</label>
                  <input type="password" required autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} placeholder="repita a senha" className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 focus:bg-white transition-colors" />
                </div>

                {erro && <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800">{erro}</div>}

                <button type="submit" disabled={salvando} className="w-full bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white px-8 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors">
                  {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                  {salvando ? 'Salvando...' : 'Redefinir senha'}
                </button>
              </form>
            )}
          </div>
        </div>
        <p className="text-center text-slate-400 text-xs mt-6">Sistema de gestão de triagem e encaminhamentos escolares</p>
      </div>
    </div>
  );
}
