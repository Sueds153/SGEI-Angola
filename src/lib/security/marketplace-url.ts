const MARKETPLACE_DOMAINS = [
  "aliexpress.com",
  "aliexpress.us",
  "aliexpress.ru",
  "alix.to",
  "goofish.com",
  "taobao.com",
  "tb.cn",
  "vinted.com",
  "vinted.net",
  "vinted.fr",
  "vinted.de",
  "vinted.it",
  "vinted.es",
  "vinted.nl",
  "vinted.be",
  "vinted.pl",
  "vinted.pt",
  "vinted.co.uk",
  "vinted.at",
  "vinted.cz",
  "vinted.sk",
  "vinted.hu",
  "vinted.ro",
  "vinted.bg",
  "vinted.gr",
  "vinted.se",
  "vinted.dk",
  "vinted.fi",
  "vinted.lt",
  "vinted.ie",
  "shein.com",
  "shein.com.br",
  "shein.co.uk",
  "shein.eu",
  "shein.top",
  "romwe.com",
] as const;

export function isAllowedMarketplaceUrl(input: string): boolean {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    return host === "onelink.shein.com" || MARKETPLACE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}
