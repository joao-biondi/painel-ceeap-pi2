import { PORTAL_RATE_LIMIT_DEFAULTS, type PortalRateLimits } from './rate-limit';

const MAX_INSTANCES = 10;

export function callableRuntimeOptions(isFunctionsEmulator: boolean) {
  return {
    enforceAppCheck: !isFunctionsEmulator,
    maxInstances: MAX_INSTANCES,
    region: process.env.FUNCTIONS_REGION?.trim() || 'us-central1',
  };
}

function limitePositivo(
  environment: NodeJS.ProcessEnv,
  nome: 'PORTAL_MAX_PER_HOUR' | 'PORTAL_MAX_PER_DAY',
  valorPadrao: number,
): number {
  const configurado = environment[nome]?.trim();
  if (!configurado) return valorPadrao;
  if (!/^[1-9]\d*$/.test(configurado)) throw new Error(`${nome} precisa ser um inteiro positivo.`);
  const valor = Number(configurado);
  if (!Number.isSafeInteger(valor) || valor > 100_000) {
    throw new Error(`${nome} precisa estar entre 1 e 100000.`);
  }
  return valor;
}

export function portalRateLimitsFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): PortalRateLimits {
  return {
    perHour: limitePositivo(environment, 'PORTAL_MAX_PER_HOUR', PORTAL_RATE_LIMIT_DEFAULTS.perHour),
    perDay: limitePositivo(environment, 'PORTAL_MAX_PER_DAY', PORTAL_RATE_LIMIT_DEFAULTS.perDay),
  };
}
