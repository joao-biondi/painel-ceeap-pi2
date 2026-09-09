let contexto: AudioContext | null = null;

const obterContexto = (): AudioContext | null => {
  if (typeof AudioContext === 'undefined') return null;
  if (!contexto) contexto = new AudioContext();
  return contexto;
};

export function tocarSomNotificacao(): void {
  const ctx = obterContexto();
  if (!ctx) return;
  const tocar = () => {
    const agora = ctx.currentTime;
    [880, 1174.66].forEach((frequencia, indice) => {
      const oscilador = ctx.createOscillator();
      const ganho = ctx.createGain();
      const inicio = agora + indice * 0.18;
      oscilador.type = 'sine';
      oscilador.frequency.value = frequencia;
      ganho.gain.setValueAtTime(0.0001, inicio);
      ganho.gain.exponentialRampToValueAtTime(0.25, inicio + 0.02);
      ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.35);
      oscilador.connect(ganho);
      ganho.connect(ctx.destination);
      oscilador.start(inicio);
      oscilador.stop(inicio + 0.4);
    });
  };
  if (ctx.state === 'suspended') {
    ctx.resume().then(tocar).catch(() => {});
  } else {
    tocar();
  }
}
