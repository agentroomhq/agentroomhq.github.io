import { BASE_URL, INDEXNOW_KEY } from '../src/site.mjs';

const host = new URL(BASE_URL).host;
const keyLocation = `${BASE_URL}/${INDEXNOW_KEY}.txt`;

const key = await fetch(keyLocation);
if (!key.ok || (await key.text()).trim() !== INDEXNOW_KEY) {
  console.error(`${keyLocation} does not serve the key yet. Deploy first.`);
  process.exit(1);
}
const sitemap = await fetch(`${BASE_URL}/sitemap.xml`);
if (!sitemap.ok) {
  console.error(`${BASE_URL}/sitemap.xml returned ${sitemap.status}`);
  process.exit(1);
}
const urlList = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation, urlList }),
});
console.log(`IndexNow answered ${res.status} for ${urlList.length} URLs`);
if (res.status >= 300) process.exit(1);
