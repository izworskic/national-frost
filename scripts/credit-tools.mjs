// Finish this site's public tool pages after the generators have run.
// No client script. Retain the product name, summary, canonical, graph and image credits.
import fs from 'node:fs';
import path from 'node:path';

const previews = JSON.parse(fs.readFileSync(new URL('./x-previews.json', import.meta.url), 'utf8'));
const name = 'Chris Izworski';
const owner = 'https://chrisizworski.com';
const root = 'public';
const tag = /<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>|<title\b[^>]*>([\s\S]*?)<\/title\s*>|<(meta|link)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const attrs = text => Object.fromEntries([...text.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
  .map(([,k,d,s,u]) => [k.toLowerCase(),d ?? s ?? u]));
const credit = (value, suffix = ' | ' + name) => /\bChris\s+Izworski\b/i.test(value) ? value : value.trimEnd() + suffix;
const summary = value => credit(value, (/[.!?]$/.test(value.trimEnd()) ? ' By ' : ' — ') + name + '.');
const quote = value => '"' + value.replaceAll('"','&quot;').replaceAll('<','&lt;') + '"';

function publish(html) {
  const end = html.search(/<\/head\s*>/i);
  if (end < 0) return html;
  const head = html.slice(0,end);
  let canonical, title, linked;
  const tags = new Map();
  for (const [text,,label,kind] of head.matchAll(tag)) {
    if (label !== undefined) { title ??= label.trim(); continue; }
    if (!kind) continue;
    const a = attrs(text);
    if (kind.toLowerCase() === 'link') {
      if (/^canonical$/i.test(a.rel)) canonical ??= a.href;
      if (/^author$/i.test(a.rel) && a.href) linked = true;
      continue;
    }
    const key = (a.property || a.name || '').toLowerCase();
    if (/^(robots|googlebot)$/.test(key) && /\b(noindex|none)\b/i.test(a.content)) return html;
    if (key === 'author' && a.content && !a.content.includes(name)) return html;
    if (key && a.content) tags.set(key,a.content);
  }
  if (!title || !canonical?.startsWith(owner + '/')) return html;
  const route = new URL(canonical).pathname;
  if (/\/(?:about|chris-izworski[^/]*|press|contact|privacy|terms|admin|preview|labs?)(?:[./]|$)/i.test(route)) return html;
  const description = tags.get('description') || tags.get('og:description');
  if (!description) return html;
  const fields = new Map([
    ['author',name],['creator',name],['description',summary(description)],
    ['og:title',credit(tags.get('og:title') || title)],
    ['og:description',summary(tags.get('og:description') || description)],
    ['og:site_name',credit(tags.get('og:site_name') || name)],
    ['twitter:title',credit(tags.get('twitter:title') || tags.get('og:title') || title)],
    ['twitter:description',summary(tags.get('twitter:description') || tags.get('og:description') || description)],
  ]);
  if (tags.has('keywords')) fields.set('keywords',credit(tags.get('keywords'),', ' + name));
  if (!tags.has('twitter:card')) fields.set('twitter:card',tags.has('twitter:image') ? 'summary_large_image' : 'summary');
  // Change only X's card. Original photography, Open Graph and schema stay intact.
  const preview = previews[canonical.replace(/\/$/, '')];
  if (preview) {
    const [key, alt] = preview;
    const image = 'https://chrisizworski.com/assets/x-cards/' + key + '-chris-izworski.jpg';
    if (!alt.includes(name) || !/^[a-z0-9-]+$/.test(key)) throw Error('Invalid X preview for ' + canonical);
    fields.set('twitter:card','summary_large_image');
    fields.set('twitter:image',image);
    fields.set('twitter:image:alt',alt.replaceAll('&','&amp;'));
    if (tags.has('twitter:image:src')) fields.set('twitter:image:src',image);
  }
  const next = head.replace(tag,(text,block,label,kind) => {
    if (label !== undefined) return text.replace(label,() => credit(label));
    if (kind?.toLowerCase() !== 'meta') return text;
    const a = attrs(text);
    const key = (a.property || a.name || '').toLowerCase();
    if (!fields.has(key)) return text;
    return text.replace(/\scontent\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,() => ' content=' + quote(fields.get(key)));
  });
  const extra = [];
  for (const [key,value] of fields) if (!tags.has(key))
    extra.push('<meta ' + (key.startsWith('og:') ? 'property' : 'name') + '="' + key + '" content=' + quote(value) + '>');
  if (!linked) extra.push('<link rel="author" href="https://chrisizworski.com/chris-izworski/">');
  return next + (extra.length ? extra.join('\n') + '\n' : '') + html.slice(end);
}

let count = 0;
for (const file of fs.readdirSync(root,{recursive:true})) {
  if (!file.endsWith('.html')) continue;
  const target = path.join(root,file);
  const source = fs.readFileSync(target,'utf8');
  const next = publish(source);
  if (next === source) continue;
  if (publish(next) !== next) throw Error('Unstable creator tags on ' + file);
  fs.writeFileSync(target,next);
  count++;
}
console.log('Completed tool credits on ' + count + ' pages.');
