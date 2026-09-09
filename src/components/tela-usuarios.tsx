import { useMemo, useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, Trash2, UserCog, UserPlus } from 'lucide-react';
import type { PapelUsuario, Profissional, Usuario } from '../types/dominio';
import { normalizarNome, ordenarPorNome } from '../lib/alunos-util';
import type { DadosNovoUsuario } from '../lib/gestao-usuarios';

interface TelaUsuariosProps {
  usuarios: Usuario[];
  profissionais: Profissional[];
  aoCriar: (dados: DadosNovoUsuario) => Promise<boolean>;
  aoRemover: (uid: string, nome: string) => void;
  uidAtual: string | null;
}

const ROTULO_PAPEL: Record<PapelUsuario, string> = {
  gestora: 'Gestora (acesso total)',
  profissional: 'Profissional (só seus casos)',
  recepcionista: 'Recepcionista (só Frequência)',
};

const BADGE_PAPEL: Record<PapelUsuario, { rotulo: string; cor: string }> = {
  gestora: { rotulo: 'Gestora', cor: 'bg-blue-100 text-blue-800' },
  profissional: { rotulo: 'Profissional', cor: 'bg-purple-100 text-purple-800' },
  recepcionista: { rotulo: 'Recepcionista', cor: 'bg-amber-100 text-amber-800' },
};

export function TelaUsuarios({ usuarios, profissionais, aoCriar, aoRemover, uidAtual }: TelaUsuariosProps) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [papel, setPapel] = useState<PapelUsuario>('profissional');
  const [profissionalId, setProfissionalId] = useState('');
  const [salvando, setSalvando] = useState(false);

  const nomeProfissionalPorId = useMemo(
    () => new Map(profissionais.map((p) => [p.id, p.nome])),
    [profissionais],
  );

  const aoSubmeter = async (e: FormEvent) => {
    e.preventDefault();
    const nomeLimpo = normalizarNome(nome);
    if (!nomeLimpo || !email.trim() || senha.length < 6) return;
    if (papel === 'profissional' && !profissionalId) return;
    setSalvando(true);
    const ok = await aoCriar({
      nome: nomeLimpo,
      email: email.trim(),
      senha,
      papel,
      profissionalId: papel === 'profissional' ? profissionalId : null,
    });
    setSalvando(false);
    if (ok) {
      setNome('');
      setEmail('');
      setSenha('');
      setProfissionalId('');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={aoSubmeter} className="bg-indigo-50/50 p-6 rounded-2xl border border-indigo-100 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-indigo-900 font-bold">
          <UserPlus className="w-5 h-5" /> Criar acesso para a equipe
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-indigo-900 mb-1">Nome</label>
            <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Dra. Ana Silva" className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-indigo-900 mb-1">E-mail de acesso</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ana@exemplo.com" className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-indigo-900 mb-1">Senha provisória</label>
            <input type="text" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="mínimo 6 caracteres" className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            <p className="text-xs text-indigo-700/70 mt-1">A pessoa troca depois em "Esqueci minha senha".</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-indigo-900 mb-1">Papel</label>
            <select aria-label="Papel" value={papel} onChange={(e) => setPapel(e.target.value as PapelUsuario)} className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
              <option value="profissional">{ROTULO_PAPEL.profissional}</option>
              <option value="recepcionista">{ROTULO_PAPEL.recepcionista}</option>
              <option value="gestora">{ROTULO_PAPEL.gestora}</option>
            </select>
          </div>
          {papel === 'profissional' && (
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-indigo-900 mb-1">Vincular ao profissional</label>
              <select aria-label="Profissional vinculado" required value={profissionalId} onChange={(e) => setProfissionalId(e.target.value)} className="w-full px-4 py-2.5 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
                <option value="">Selecione o cadastro...</option>
                {ordenarPorNome(profissionais).map((prof) => (
                  <option key={prof.id} value={prof.id}>{prof.nome}</option>
                ))}
              </select>
              {profissionais.length === 0 && (
                <p className="text-xs text-amber-700 mt-1">Cadastre a pessoa na aba Profissionais antes de criar o acesso.</p>
              )}
            </div>
          )}
        </div>
        <button type="submit" disabled={salvando} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-60">
          <KeyRound className="w-5 h-5" /> {salvando ? 'Criando acesso...' : 'Criar acesso'}
        </button>
      </form>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="bg-slate-50 p-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-800 flex items-center gap-2"><UserCog className="w-5 h-5 text-slate-500" /> Contas de acesso</h2>
        </div>
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm tracking-wide">
              <th className="p-4 font-semibold">Nome</th>
              <th className="p-4 font-semibold w-56 text-center">Papel</th>
              <th className="p-4 font-semibold w-56">Profissional vinculado</th>
              <th className="p-4 font-semibold w-24 text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usuarios.length === 0 ? (
              <tr><td colSpan={4} className="p-8 text-center text-slate-500">Nenhuma conta criada por aqui ainda.</td></tr>
            ) : (
              [...usuarios].sort((a, b) => a.nome.localeCompare(b.nome)).map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50">
                  <td className="p-4 font-medium text-slate-900">{u.nome || '—'}</td>
                  <td className="p-4 text-center">
                    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${BADGE_PAPEL[u.papel].cor}`}>
                      {u.papel === 'gestora' && <ShieldCheck className="w-3.5 h-3.5" />}
                      {BADGE_PAPEL[u.papel].rotulo}
                    </span>
                  </td>
                  <td className="p-4 text-slate-600">
                    {u.profissionalId ? (nomeProfissionalPorId.get(u.profissionalId) ?? 'Cadastro removido') : '—'}
                  </td>
                  <td className="p-4 text-center">
                    {u.uid === uidAtual ? (
                      <span className="text-xs text-slate-400">você</span>
                    ) : (
                      <button
                        onClick={() => aoRemover(u.uid, u.nome)}
                        className="p-2 rounded-lg transition-colors text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Excluir conta de acesso"
                      >
                        <Trash2 className="w-5 h-5 mx-auto" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
