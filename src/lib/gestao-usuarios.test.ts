import { describe, expect, it, vi } from 'vitest';
import {
  createUserManagementService,
  gerarSenhaInicial,
  type DependenciasGestaoUsuarios,
} from './gestao-usuarios';
import type { DadosNovoUsuario } from './gestao-usuarios';

const dadosNovoUsuario: DadosNovoUsuario = {
  nome: 'Profissional Demo',
  email: 'profissional@example.test',
  papel: 'profissional',
  profissionalId: 'profissional-demo',
};

function criarDependencias(): DependenciasGestaoUsuarios {
  return {
    criarConta: vi.fn().mockResolvedValue({ uid: 'uid-novo', remover: vi.fn().mockResolvedValue(undefined) }),
    salvarPerfil: vi.fn().mockResolvedValue(undefined),
    removerPerfil: vi.fn().mockResolvedValue(undefined),
    enviarRedefinicaoSenha: vi.fn().mockResolvedValue(undefined),
  };
}

describe('gestão segura de usuários', () => {
  it('gera senha inicial com 32 bytes criptográficos em hexadecimal', () => {
    const senha = gerarSenhaInicial();

    expect(senha).toMatch(/^[0-9a-f]{64}$/);
    expect(gerarSenhaInicial()).not.toBe(senha);
  });

  it('cria perfil e envia redefinição sem receber senha humana', async () => {
    const dependencias = criarDependencias();
    const servico = createUserManagementService(dependencias);

    await expect(servico.criarUsuarioComLogin(dadosNovoUsuario)).resolves.toBeUndefined();

    expect(dependencias.criarConta).toHaveBeenCalledOnce();
    expect(dependencias.criarConta).toHaveBeenCalledWith(
      dadosNovoUsuario.email,
      expect.stringMatching(/^[0-9a-f]{64}$/),
      dadosNovoUsuario.nome,
    );
    expect(dependencias.salvarPerfil).toHaveBeenCalledWith('uid-novo', {
      nome: dadosNovoUsuario.nome,
      papel: dadosNovoUsuario.papel,
      profissionalId: dadosNovoUsuario.profissionalId,
    });
    expect(dependencias.enviarRedefinicaoSenha).toHaveBeenCalledWith(dadosNovoUsuario.email);
  });

  it('remove perfil e conta se o e-mail de redefinição falhar', async () => {
    const dependencias = criarDependencias();
    const removerConta = vi.fn().mockResolvedValue(undefined);
    vi.mocked(dependencias.criarConta).mockResolvedValue({ uid: 'uid-novo', remover: removerConta });
    vi.mocked(dependencias.enviarRedefinicaoSenha).mockRejectedValue(new Error('SMTP indisponível'));
    const servico = createUserManagementService(dependencias);

    await expect(servico.criarUsuarioComLogin(dadosNovoUsuario)).rejects.toThrow(/revertid/i);
    expect(dependencias.removerPerfil).toHaveBeenCalledWith('uid-novo');
    expect(removerConta).toHaveBeenCalledOnce();
  });

  it('remove a conta se a gravação do perfil falhar', async () => {
    const dependencias = criarDependencias();
    const removerConta = vi.fn().mockResolvedValue(undefined);
    vi.mocked(dependencias.criarConta).mockResolvedValue({ uid: 'uid-novo', remover: removerConta });
    vi.mocked(dependencias.salvarPerfil).mockRejectedValue(new Error('Firestore indisponível'));
    const servico = createUserManagementService(dependencias);

    await expect(servico.criarUsuarioComLogin(dadosNovoUsuario)).rejects.toThrow(/revertid/i);
    expect(dependencias.removerPerfil).toHaveBeenCalledWith('uid-novo');
    expect(removerConta).toHaveBeenCalledOnce();
    expect(dependencias.enviarRedefinicaoSenha).not.toHaveBeenCalled();
  });
});
