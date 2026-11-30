import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import type { PapelUsuario, RegistroHistorico } from '../types/dominio';
import { obterDb, obterOrgId } from '../lib/firebase';
import { usandoFirestore } from '../lib/repositorios';

export function useHistoricoAluno(
  alunoId: string | null,
  papel: PapelUsuario,
  habilitado = true,
): RegistroHistorico[] {
  const [registros, setRegistros] = useState<RegistroHistorico[]>([]);

  useEffect(() => {
    setRegistros([]);
    if (!usandoFirestore || !habilitado || !alunoId || papel === 'recepcionista') return;

    return onSnapshot(
      collection(obterDb(), 'orgs', obterOrgId(), 'alunos', alunoId, 'historico'),
      (snapshot) => {
        const itens = snapshot.docs.map((registro) => ({
          id: registro.id,
          ...registro.data(),
        }) as RegistroHistorico);
        itens.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
        setRegistros(itens);
      },
    );
  }, [alunoId, habilitado, papel]);

  return registros;
}
