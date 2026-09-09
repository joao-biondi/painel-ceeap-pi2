import type { Aluno, Necessidade, StatusAluno } from '../types/dominio';
import { ROTULO_STATUS } from './alunos-util';

interface ContextoResumo {
  nomeInstituicaoPorId: Map<string, string>;
  nomeProfissionalPorId: Map<string, string>;
}

type ChaveStatus = 'statusFono' | 'statusPsi' | 'statusMulti';

const NOME_AREA: Record<Necessidade, string> = {
  FONO: 'Fonoaudiologia',
  PSI: 'Psicologia',
  MULTI: 'Multidisciplinar',
};

const rotuloStatus = (valor: StatusAluno | null | undefined): string =>
  valor ? ROTULO_STATUS[valor] : 'sem atendimento';

export function resumirAlteracoes(
  anterior: Aluno | undefined,
  dados: Partial<Aluno>,
  contexto: ContextoResumo,
): string {
  if (!anterior) return '';
  const partes: string[] = [];

  const areasStatus: [ChaveStatus, Necessidade][] = [
    ['statusFono', 'FONO'],
    ['statusPsi', 'PSI'],
    ['statusMulti', 'MULTI'],
  ];
  for (const [campo, area] of areasStatus) {
    const novo = dados[campo];
    if (novo !== undefined && novo !== anterior[campo]) {
      partes.push(`${NOME_AREA[area]} mudou de ${rotuloStatus(anterior[campo])} para ${rotuloStatus(novo)}`);
    }
  }

  if (dados.nome !== undefined && dados.nome !== anterior.nome) {
    partes.push(`Nome alterado para ${dados.nome}`);
  }
  if (dados.instituicaoId !== undefined && dados.instituicaoId !== anterior.instituicaoId) {
    partes.push(`Instituição alterada para ${contexto.nomeInstituicaoPorId.get(dados.instituicaoId) ?? 'desconhecida'}`);
  }

  if (dados.profissionalIds !== undefined) {
    const antes = new Set(anterior.profissionalIds);
    const depois = new Set(dados.profissionalIds);
    const nome = (id: string) => contexto.nomeProfissionalPorId.get(id) ?? id;
    const adicionados = dados.profissionalIds.filter((id) => !antes.has(id)).map(nome);
    const removidos = anterior.profissionalIds.filter((id) => !depois.has(id)).map(nome);
    if (adicionados.length) partes.push(`Profissional adicionada: ${adicionados.join(', ')}`);
    if (removidos.length) partes.push(`Profissional removida: ${removidos.join(', ')}`);
  }

  if (dados.prioridade !== undefined && (dados.prioridade ?? null) !== (anterior.prioridade ?? null)) {
    partes.push(dados.prioridade ? `Prioridade definida: ${dados.prioridade}` : 'Prioridade removida');
  }
  if (dados.observacoes !== undefined && dados.observacoes !== anterior.observacoes) {
    partes.push('Observações atualizadas');
  }

  if (dados.agendaPorProfissional !== undefined) {
    const antes = anterior.agendaPorProfissional ?? {};
    const depois = dados.agendaPorProfissional;
    const nome = (id: string) => contexto.nomeProfissionalPorId.get(id) ?? id;
    const ids = new Set([...Object.keys(antes), ...Object.keys(depois)]);
    for (const id of ids) {
      if (JSON.stringify(antes[id]) !== JSON.stringify(depois[id])) {
        partes.push(`Agenda de ${nome(id)} atualizada (dias e horário)`);
      }
    }
  }

  if (dados.telefone !== undefined && (dados.telefone ?? '') !== (anterior.telefone ?? '')) {
    partes.push('Telefone de contato atualizado');
  }

  if (dados.fichaAssinada !== undefined) {
    if (dados.fichaAssinada && !anterior.fichaAssinada) partes.push('Ficha de encaminhamento assinada anexada');
    else if (!dados.fichaAssinada && anterior.fichaAssinada) partes.push('Ficha assinada removida');
  }
  if (dados.isNew === false && anterior.isNew) {
    partes.push('Encaminhamento aceito');
  }
  if (dados.motivoArquivamento) {
    partes.push(`Arquivado — motivo: ${dados.motivoArquivamento}`);
  }

  return partes.join(' · ');
}
