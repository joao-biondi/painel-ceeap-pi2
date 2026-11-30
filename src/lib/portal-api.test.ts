import { describe, expect, it, vi } from 'vitest';
import { createPortalApi } from './portal-api';
import type { EnvioPortal } from '../types/portal';

const referral: EnvioPortal = {
  nome: 'Aluna Demo',
  instituicaoId: 'escola-demo',
  necessidadeFono: true,
  necessidadePsi: false,
  necessidadeMulti: false,
  observacoes: 'Descrição sintética.',
  ficha: {
    cgm: 'DEMO-001',
    dataNascimento: '2016-01-01',
    sexo: '',
    anoSerie: '3º ano',
    turma: '',
    periodo: '',
    mae: '',
    pai: '',
    endereco: '',
    telefone: '',
    dataEncaminhamento: '2026-11-28',
    sintese: 'Descrição sintética.',
    pergunta1: '',
    pergunta2: '',
    pergunta3: '',
    pergunta4: '',
    pergunta5: '',
    respProfessor: '',
    respDiretor: '',
    respCoordenador: '',
    respPsicopedagogo: '',
  },
  prioridade: '',
  motivoPrioridade: '',
  enviadoPor: null,
};

const criarApi = (call: (name: string, payload: unknown) => Promise<unknown>) =>
  createPortalApi({ isAnonymousSession: () => true, call });

describe('portal-api', () => {
  it('envia apenas token e referral à callable e devolve o aluno criado', async () => {
    const call = vi.fn().mockResolvedValue({ alunoId: 'aluno-demo-123456' });
    const api = criarApi(call);

    await expect(api.enviarEncaminhamento('0123456789abcdef0123456789abcdef', referral))
      .resolves.toEqual({ alunoId: 'aluno-demo-123456' });
    expect(call).toHaveBeenCalledOnce();
    expect(call).toHaveBeenCalledWith('submitPortalReferral', {
      token: '0123456789abcdef0123456789abcdef',
      referral,
    });
  });

  it('rejeita token ausente ou inválido antes de chamar o servidor', async () => {
    const call = vi.fn().mockResolvedValue({ alunoId: 'unused' });
    const api = criarApi(call);

    await expect(api.enviarEncaminhamento('', referral)).rejects.toThrow(/token/i);
    await expect(api.enviarEncaminhamento('token-curto', referral)).rejects.toThrow(/token/i);
    expect(call).not.toHaveBeenCalled();
  });

  it('exige sessão anônima do portal', async () => {
    const call = vi.fn().mockResolvedValue({ alunoId: 'unused' });
    const api = createPortalApi({ isAnonymousSession: () => false, call });

    await expect(api.enviarEncaminhamento('0123456789abcdef0123456789abcdef', referral))
      .rejects.toThrow(/sessão anônima/i);
    expect(call).not.toHaveBeenCalled();
  });

  it('propaga erro da callable sem converter em sucesso local', async () => {
    const erro = new Error('Token inválido.');
    const call = vi.fn().mockRejectedValue(erro);
    const api = criarApi(call);

    await expect(api.enviarEncaminhamento('0123456789abcdef0123456789abcdef', referral))
      .rejects.toBe(erro);
  });

  it('anexa apenas os dados PDF esperados e usa o aluno e token fornecidos', async () => {
    const call = vi.fn().mockResolvedValue({ ok: true });
    const api = criarApi(call);
    const fichaAssinada = {
      nomeArquivo: 'ficha-assinada.pdf',
      dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
      anexadaEm: 'data-local-ignorada',
    };

    await expect(api.anexarFichaAssinada(
      '0123456789abcdef0123456789abcdef',
      'aluno-demo-123456',
      fichaAssinada,
    )).resolves.toBeUndefined();
    expect(call).toHaveBeenCalledWith('attachSignedReferral', {
      token: '0123456789abcdef0123456789abcdef',
      alunoId: 'aluno-demo-123456',
      fichaAssinada: {
        nomeArquivo: 'ficha-assinada.pdf',
        dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
      },
    });
  });
});
