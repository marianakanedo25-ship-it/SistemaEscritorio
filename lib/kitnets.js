// Cálculo da energia das kitnets (servidor e navegador).
import { diasAte, data } from './format';

export function calcLeitura(l) {
  const consumo = (Number(l.leitura_atual) || 0) - (Number(l.leitura_anterior) || 0);
  const franquia = Number(l.franquia_kwh) || 0;
  const excedente = Math.max(0, consumo - franquia);
  const total = Math.round(excedente * (Number(l.valor_kwh) || 0) * 100) / 100;
  return { consumo, franquia, excedente, total, inconsistente: consumo < 0 };
}

/** "02" ou "02 Fundo": número com dois dígitos e o complemento, se houver. */
export function rotuloKitnet(numero, complemento) {
  return `${String(numero ?? '').padStart(2, '0')}${complemento ? ' ' + String(complemento).trim() : ''}`;
}
export function nomeUnidade(u) {
  return `Kitnet ${rotuloKitnet(u.numero, u.complemento)}`;
}

/** Situação do contrato: texto e tom da etiqueta. */
export function situacaoContrato(u) {
  if (!u.fim) return { texto: 'Sem data de fim', tom: 'mute' };
  const n = diasAte(u.fim);
  if (n < 0) return { texto: `Venceu em ${data(u.fim)}`, tom: 'bad' };
  if (n <= 60) return { texto: `Vence em ${n} dia${n === 1 ? '' : 's'}`, tom: 'warn' };
  return { texto: `Até ${data(u.fim)}`, tom: 'ok' };
}

/** Bairros que sempre aparecem como aba, mesmo sem kitnet cadastrada. */
export const GRUPOS_KITNET = ['Centro', 'Nossa Senhora de Fátima', 'Nossa Senhora de Fátima 2'];
/** Bairro de onde vêm os dados do locador e o modelo da vistoria, quando o bairro não tem os seus. */
export const GRUPO_BASE = { 'Nossa Senhora de Fátima 2': 'Nossa Senhora de Fátima' };
