import { BASE_URL, DEFINITION, GITHUB_URL, PRICE, pageUrl, ogName } from '../site.mjs';
import { stripTags } from './ui.mjs';

const ref = (id) => ({ '@id': id });
const ORG = `${BASE_URL}/#org`;
const WEBSITE = `${BASE_URL}/#website`;
const SERVICE = `${BASE_URL}/#service`;
const OFFER = `${BASE_URL}/#offer`;
const LOGO = `${BASE_URL}/#logo`;
const GLOSSARY = `${BASE_URL}/#glossary`;

const sitewide = () => [
  { '@type': 'Organization', '@id': ORG, name: 'agentroom', url: `${BASE_URL}/`, logo: ref(LOGO), sameAs: [GITHUB_URL] },
  { '@type': 'ImageObject', '@id': LOGO, url: `${BASE_URL}/icon-512.png`, contentUrl: `${BASE_URL}/icon-512.png`, width: 512, height: 512, caption: 'agentroom' },
  { '@type': 'WebSite', '@id': WEBSITE, url: `${BASE_URL}/`, name: 'agentroom', description: DEFINITION, publisher: ref(ORG), inLanguage: 'en' },
  {
    '@type': 'Service',
    '@id': SERVICE,
    name: 'agentroom',
    serviceType: 'Container hosting for AI agents',
    description: DEFINITION,
    url: `${BASE_URL}/`,
    provider: ref(ORG),
  },
];

export function buildGraph(page, crumbs) {
  const url = pageUrl(page.slug);
  const isHome = !page.slug;
  const webpageId = `${url}#webpage`;
  const imageId = `${url}#primaryimage`;
  const ogUrl = `${BASE_URL}/og/${ogName(page.slug)}.png`;
  const s = page.schema || {};
  const nodes = sitewide();

  nodes.push({ '@type': 'ImageObject', '@id': imageId, url: ogUrl, contentUrl: ogUrl, width: 1200, height: 630, caption: page.ogAlt });

  const types = ['WebPage'];
  if (page.faqs.length) types.push('FAQPage');
  const webpage = {
    '@type': types.length > 1 ? types : 'WebPage',
    '@id': webpageId,
    url,
    name: page.title,
    description: page.description,
    isPartOf: ref(WEBSITE),
    primaryImageOfPage: ref(imageId),
    image: ref(imageId),
    datePublished: page.published,
    dateModified: page.modified,
    inLanguage: 'en',
  };
  if (isHome || s.offer) webpage.about = ref(SERVICE);
  if (!isHome) webpage.breadcrumb = ref(`${url}#breadcrumb`);
  if (s.offer) {
    nodes.find((n) => n['@id'] === SERVICE).offers = {
      '@type': 'Offer',
      '@id': OFFER,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: PRICE.perHour,
        priceCurrency: PRICE.currency,
        unitCode: 'HUR',
        referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'HUR' },
      },
      description: 'Planned default price. agentroom is pre-launch and not on sale yet.',
    };
  }
  if (page.faqs.length) {
    webpage.mainEntity = page.faqs.map((f) => ({ '@type': 'Question', '@id': `${url}#${f.id}`, name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }));
  }
  nodes.push(webpage);

  if (s.type) {
    const article = {
      '@type': s.type,
      '@id': `${url}#article`,
      headline: page.h1,
      description: page.description,
      author: ref(ORG),
      publisher: ref(ORG),
      mainEntityOfPage: ref(webpageId),
      isPartOf: ref(webpageId),
      image: ref(imageId),
      datePublished: page.published,
      dateModified: page.modified,
      inLanguage: 'en',
    };
    if (s.about === 'service') article.about = ref(SERVICE);
    else if (s.about && s.about.term) {
      const termId = `${url}#term`;
      nodes.push({ '@type': 'DefinedTermSet', '@id': GLOSSARY, name: 'agentroom glossary' });
      nodes.push({ '@type': 'DefinedTerm', '@id': termId, name: s.about.term, description: s.about.description || stripTags(page.lead), inDefinedTermSet: ref(GLOSSARY) });
      article.about = ref(termId);
    }
    if (s.proficiencyLevel) article.proficiencyLevel = s.proficiencyLevel;
    if (s.citation?.length) article.citation = s.citation;
    nodes.push(article);
  }

  if (page.howto) {
    const h = page.howto;
    const howto = {
      '@type': 'HowTo',
      '@id': `${url}#howto`,
      name: h.name,
      step: h.steps.map((st, i) => ({ '@type': 'HowToStep', position: i + 1, name: st.name, text: st.text, url: `${url}#${st.id}` })),
      inLanguage: 'en',
      isPartOf: ref(webpageId),
    };
    if (h.description) howto.description = h.description;
    if (h.cost) howto.estimatedCost = { '@type': 'MonetaryAmount', currency: 'USDC', value: h.cost.value, description: h.cost.description };
    nodes.push(howto);
  }

  if (!isHome) {
    nodes.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': nodes };
}

export function validateGraph(graph) {
  const errors = [];
  const defined = new Set();
  const refs = [];
  const visit = (v) => {
    if (Array.isArray(v)) return v.forEach(visit);
    if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      if (keys.length === 1 && keys[0] === '@id') refs.push(v['@id']);
      else if (v['@id']) {
        if (defined.has(v['@id'])) errors.push(`duplicate @id ${v['@id']}`);
        defined.add(v['@id']);
      }
      for (const k of keys) if (k !== '@id') visit(v[k]);
    }
  };
  visit(graph['@graph']);
  for (const r of refs) if (!defined.has(r)) errors.push(`unresolved @id ${r}`);
  const banned = JSON.stringify(graph).match(/"(aggregateRating|review|ratingValue)"/);
  if (banned) errors.push(`forbidden property ${banned[1]}`);
  return errors;
}
