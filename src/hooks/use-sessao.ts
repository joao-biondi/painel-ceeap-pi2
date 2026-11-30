import { useEffect, useState } from 'react';
import { usandoFirestore } from '../lib/repositorios';
import { observarSessao, type UsuarioSessao } from '../lib/auth';
import { buscarUsuario } from '../lib/usuarios';
import type { PapelUsuario } from '../types/dominio';

export interface EstadoSessao {
  usuario: UsuarioSessao | null;
  verificando: boolean;
  autenticacaoAtiva: boolean;
  papel: PapelUsuario;
  profissionalId: string | null;
  nomeExibicao: string | null;
  perfilConfigurado: boolean;
  perfilResolvido: boolean;
}

export function useSessao(): EstadoSessao {
  const [usuario, setUsuario] = useState<UsuarioSessao | null>(null);
  const [verificando, setVerificando] = useState(usandoFirestore);
  const [papel, setPapel] = useState<PapelUsuario>('gestora');
  const [profissionalId, setProfissionalId] = useState<string | null>(null);
  const [nomeExibicao, setNomeExibicao] = useState<string | null>(null);
  const [perfilConfigurado, setPerfilConfigurado] = useState(true);
  const [perfilResolvido, setPerfilResolvido] = useState(!usandoFirestore);

  useEffect(() => {
    if (!usandoFirestore) return;
    const cancelar = observarSessao((novoUsuario) => {
      setUsuario(novoUsuario);
      setVerificando(false);
    });
    return cancelar;
  }, []);

  useEffect(() => {
    if (!usandoFirestore) return;
    if (!usuario) {
      setPerfilResolvido(false);
      setPapel('gestora');
      setProfissionalId(null);
      setNomeExibicao(null);
      setPerfilConfigurado(true);
      return;
    }
    if (usuario.anonimo) {
      setPapel('profissional');
      setProfissionalId(null);
      setNomeExibicao(null);
      setPerfilConfigurado(false);
      setPerfilResolvido(true);
      return;
    }
    let cancelado = false;
    setPerfilResolvido(false);
    buscarUsuario(usuario.uid)
      .then((perfil) => {
        if (cancelado) return;
        if (perfil) {
          setPapel(perfil.papel);
          setProfissionalId(perfil.profissionalId);
          setNomeExibicao(perfil.nome || usuario.email);
          setPerfilConfigurado(true);
        } else {
          setPapel('profissional');
          setProfissionalId(null);
          setNomeExibicao(usuario.email);
          setPerfilConfigurado(false);
        }
      })
      .catch(() => {
        if (cancelado) return;
        setPapel('profissional');
        setProfissionalId(null);
        setPerfilConfigurado(false);
      })
      .finally(() => {
        if (!cancelado) setPerfilResolvido(true);
      });
    return () => {
      cancelado = true;
    };
  }, [usuario]);

  return {
    usuario,
    verificando,
    autenticacaoAtiva: usandoFirestore,
    papel,
    profissionalId,
    nomeExibicao,
    perfilConfigurado,
    perfilResolvido,
  };
}
