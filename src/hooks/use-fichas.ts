import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import type { FichaAluno, PapelUsuario } from '../types/dominio';
import { obterDb, obterOrgId } from '../lib/firebase';
import { usandoFirestore } from '../lib/repositorios';

export type FichasPorAluno = Record<string, Partial<FichaAluno>>;

export function useFichas(
  alunoIds: string[],
  papel: PapelUsuario,
  habilitado = true,
): FichasPorAluno {
  const [fichas, setFichas] = useState<FichasPorAluno>({});
  const idsKey = JSON.stringify([...new Set(alunoIds)].sort());

  useEffect(() => {
    setFichas({});
    if (!usandoFirestore || !habilitado || papel === 'recepcionista') return;

    const db = obterDb();
    const orgId = obterOrgId();
    if (papel === 'gestora') {
      return onSnapshot(
        collection(db, 'orgs', orgId, 'fichas'),
        (snapshot) => {
          const novosDados: FichasPorAluno = {};
          snapshot.docs.forEach((ficha) => {
            novosDados[ficha.id] = ficha.data() as Partial<FichaAluno>;
          });
          setFichas(novosDados);
        },
      );
    }

    const ids = JSON.parse(idsKey) as string[];
    const porId: FichasPorAluno = {};
    const cancelar = ids.map((alunoId) => onSnapshot(
      doc(db, 'orgs', orgId, 'fichas', alunoId),
      (snapshot) => {
        if (snapshot.exists()) porId[alunoId] = snapshot.data() as Partial<FichaAluno>;
        else delete porId[alunoId];
        setFichas({ ...porId });
      },
    ));
    return () => cancelar.forEach((unsub) => unsub());
  }, [habilitado, idsKey, papel]);

  return fichas;
}
