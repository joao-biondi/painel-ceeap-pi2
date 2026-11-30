import { firestoreConfigurado } from './config-firebase';

export async function excluirDocumentoPermanente(colecao: string, id: string): Promise<void> {
  if (firestoreConfigurado()) {
    const [{ doc, deleteDoc }, { obterDb, obterOrgId }] = await Promise.all([
      import('firebase/firestore'),
      import('./firebase'),
    ]);
    await deleteDoc(doc(obterDb(), 'orgs', obterOrgId(), colecao, id));
    return;
  }
  const chave = `ceeap_${colecao}`;
  const bruto = localStorage.getItem(chave);
  const todos = bruto ? (JSON.parse(bruto) as { id: string }[]) : [];
  localStorage.setItem(chave, JSON.stringify(todos.filter((item) => item.id !== id)));
}

export const excluirAlunoPermanente = (id: string): Promise<void> =>
  (async () => {
    if (firestoreConfigurado()) {
      const [{ httpsCallable }, { obterFunctions }] = await Promise.all([
        import('firebase/functions'),
        import('./firebase'),
      ]);
      const remover = httpsCallable<{ alunoId: string }, { ok: boolean }>(
        obterFunctions(),
        'deleteStudentRecord',
      );
      await remover({ alunoId: id });
      return;
    }
    await excluirDocumentoPermanente('alunos', id);
  })();
