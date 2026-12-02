// Lista de países (nomes em português de Portugal) para escolher, por exemplo, a nacionalidade.
// Os códigos são ISO 3166-1; os nomes vêm do próprio navegador (Intl), por isso não há lista
// de texto para manter.
import { fold } from './text';

const CODES = (
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT ' +
  'BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ' +
  'ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ' +
  'ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT ' +
  'LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI ' +
  'NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG ' +
  'SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US ' +
  'UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

/** Os países de língua portuguesa vêm primeiro: são os mais escolhidos. */
const FEATURED_CODES = ['PT', 'BR', 'MZ', 'AO', 'CV', 'GW', 'ST', 'TL'];

export interface CountryOptions {
  featured: string[];
  others: string[];
}

/**
 * Nomes de uso corrente onde o do navegador sai estranho («Côte d’Ivoire (Costa do Marfim)»,
 * «RAE da China»…). Também fixam o texto que fica gravado, para não depender da versão do navegador.
 */
const NAME_OVERRIDES: Record<string, string> = {
  CI: 'Costa do Marfim',
  MM: 'Mianmar',
  HK: 'Hong Kong',
  MO: 'Macau',
  PS: 'Palestina',
  CD: 'República Democrática do Congo',
  CG: 'Congo',
  MF: 'São Martinho (França)',
  SX: 'São Martinho (Países Baixos)',
  SZ: 'Essuatíni',
  MK: 'Macedónia do Norte',
};

let cached: CountryOptions | null = null;

/** Nomes dos países, em português: os mais usados primeiro e depois todos por ordem alfabética. */
export const getCountryOptions = (): CountryOptions => {
  if (cached) return cached;
  const names = new Intl.DisplayNames(['pt-PT'], { type: 'region' });
  const nameOf = (code: string): string | null => {
    const name = NAME_OVERRIDES[code] ?? names.of(code);
    // Sem dados para o código, o navegador devolve o próprio código: não serve de nome.
    return name && name !== code ? name : null;
  };
  const featured = FEATURED_CODES.map(nameOf).filter((name): name is string => !!name);
  const others = CODES.filter(code => !FEATURED_CODES.includes(code))
    .map(nameOf)
    .filter((name): name is string => !!name)
    .sort((a, b) => a.localeCompare(b, 'pt'));
  cached = { featured, others };
  return cached;
};

/** O valor é um dos países da lista (ignora maiúsculas e acentos)? */
export const isListedCountry = (value: string): boolean => {
  const { featured, others } = getCountryOptions();
  const target = fold(value.trim());
  return [...featured, ...others].some(name => fold(name) === target);
};
