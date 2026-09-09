import { describe, expect, it } from 'vitest';
import { aplicarMascaraTelefone } from './mascaras';

describe('aplicarMascaraTelefone', () => {
  it('retorna vazio sem dígitos', () => {
    expect(aplicarMascaraTelefone('')).toBe('');
    expect(aplicarMascaraTelefone('abc')).toBe('');
  });

  it('formata celular de 11 dígitos', () => {
    expect(aplicarMascaraTelefone('45999998888')).toBe('(45) 99999-8888');
  });

  it('formata fixo de 10 dígitos', () => {
    expect(aplicarMascaraTelefone('4532688388')).toBe('(45) 3268-8388');
  });

  it('ignora caracteres não numéricos e excesso', () => {
    expect(aplicarMascaraTelefone('(45) 99999-8888 ramal 999')).toBe('(45) 99999-8888');
  });

  it('formata parcialmente enquanto digita', () => {
    expect(aplicarMascaraTelefone('45')).toBe('(45');
    expect(aplicarMascaraTelefone('4599')).toBe('(45) 99');
  });
});
