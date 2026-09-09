import { useState, type FormEvent } from 'react';
import { LogIn, KeyRound, ShieldCheck, Loader2 } from 'lucide-react';
import { completarEmail, entrar, redefinirSenha } from '../lib/auth';

export function TelaLogin() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const [enviandoReset, setEnviandoReset] = useState(false);

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    setEntrando(true);
    try {
      await entrar(email.trim(), senha);
    } catch (err) {
      console.error('Falha no login:', err);
      setErro('E-mail ou senha incorretos. Verifique e tente novamente.');
    } finally {
      setEntrando(false);
    }
  };

  const aoEsquecerSenha = async () => {
    setErro(null);
    setAviso(null);
    const alvo = email.trim();
    if (!alvo) {
      setErro('Digite seu e-mail acima para receber o link de redefinição.');
      return;
    }
    setEnviandoReset(true);
    try {
      await redefinirSenha(alvo);
      setAviso(`Enviamos um link de redefinição de senha para ${completarEmail(alvo)}.`);
    } catch (err) {
      console.error('Falha ao redefinir senha:', err);
      setErro('Não foi possível enviar o link. Confira o e-mail e tente novamente.');
    } finally {
      setEnviandoReset(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          <div className="bg-gradient-to-br from-blue-800 to-blue-600 px-8 pt-8 pb-10 text-center">
            <div className="inline-flex items-center justify-center w-24 h-24 bg-white/95 rounded-2xl shadow-lg mb-4 p-2">
              <img
                src="/prefeitura-santa-helena.png"
                alt="Brasão de Santa Helena — PR"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">Painel CEEAP</h1>
            <p className="text-blue-100 mt-1 text-sm font-medium">
              Centro Especializado de Encaminhamento e Apoio Pedagógico
            </p>
            <p className="text-blue-200 mt-0.5 text-xs">Prefeitura Municipal de Santa Helena — PR</p>
          </div>

          <div className="px-8 py-8">
            <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold mb-6 justify-center">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Acesso da equipe do CEEAP
            </div>

            <form onSubmit={aoSubmeter} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">E-mail ou usuário</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 focus:bg-white transition-colors"
                  placeholder="seu-usuario ou seu-email@exemplo.com"
                />
                <p className="text-xs text-slate-400 mt-1">Sem "@", completamos com <span className="font-medium">@gmail.com</span> automaticamente.</p>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">Senha</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 focus:bg-white transition-colors"
                  placeholder="••••••••"
                />
              </div>

              {erro && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800">{erro}</div>
              )}
              {aviso && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-sm text-emerald-800">{aviso}</div>
              )}

              <button
                type="submit"
                disabled={entrando}
                className="w-full bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white px-8 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
              >
                {entrando ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
                {entrando ? 'A entrar...' : 'Entrar'}
              </button>

              <button
                type="button"
                onClick={aoEsquecerSenha}
                disabled={enviandoReset}
                className="w-full text-slate-500 hover:text-blue-700 disabled:text-slate-400 text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                {enviandoReset ? 'Enviando link...' : 'Esqueci minha senha'}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-slate-400 text-xs mt-6">
          Sistema de gestão de triagem e encaminhamentos escolares
        </p>
      </div>
    </div>
  );
}
