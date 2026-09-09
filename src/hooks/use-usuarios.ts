import { useEffect, useState } from 'react';
import { usandoFirestore } from '../lib/repositorios';
import { observarUsuarios } from '../lib/gestao-usuarios';
import type { Usuario } from '../types/dominio';

export function useUsuarios(habilitado: boolean): Usuario[] {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);

  useEffect(() => {
    if (!usandoFirestore || !habilitado) {
      setUsuarios([]);
      return;
    }
    return observarUsuarios(setUsuarios, () => setUsuarios([]));
  }, [habilitado]);

  return usuarios;
}
