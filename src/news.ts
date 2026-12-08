export type NewsCategory = 'Місто' | 'Україна' | 'Світ';

export type Article = {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  image?: string;
  category: NewsCategory;
};

type FeedSource = {
  url: string;
  category: NewsCategory;
  name: string;
};

const proxy = 'https://proxy.cors.dev/';

const nationalFeed: FeedSource = {
  url: 'https://www.pravda.com.ua/rss/view_news/',
  category: 'Україна',
  name: 'Українська правда',
};

const worldFeed: FeedSource = {
  url: 'https://feeds.bbci.co.uk/ukrainian/rss.xml',
  category: 'Світ',
  name: 'BBC News Україна',
};

const odesaFeed: FeedSource = {
  url: 'https://dumskaya.net/rssnews/',
  category: 'Місто',
  name: 'Думська',
};

function cleanText(value = '') {
  const document = new DOMParser().parseFromString(value, 'text/html');
  return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function normalizeDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function childText(element: Element, names: string[]) {
  for (const name of names) {
    const child = Array.from(element.getElementsByTagName('*')).find((item) =>
      item.localName.toLowerCase() === name.toLowerCase(),
    );
    if (child?.textContent?.trim()) return child.textContent.trim();
  }
  return '';
}

function articleLink(element: Element, atom: boolean) {
  if (atom) {
    const links = Array.from(element.getElementsByTagName('*')).filter((item) => item.localName === 'link');
    const preferred = links.find((link) => link.getAttribute('rel') === 'alternate') ?? links[0];
    return preferred?.getAttribute('href') ?? preferred?.textContent?.trim() ?? '';
  }
  return childText(element, ['link']);
}

function articleImage(element: Element) {
  const imageElement = Array.from(element.getElementsByTagName('*')).find((item) =>
    ['thumbnail', 'content'].includes(item.localName.toLowerCase()) &&
    item.getAttribute('url') &&
    (!item.getAttribute('medium') || item.getAttribute('medium') === 'image'),
  );
  if (imageElement) return imageElement.getAttribute('url') ?? undefined;

  const enclosure = Array.from(element.getElementsByTagName('*')).find((item) =>
    item.localName.toLowerCase() === 'enclosure' &&
    item.getAttribute('type')?.startsWith('image/') &&
    item.getAttribute('url'),
  );
  return enclosure?.getAttribute('url') ?? undefined;
}

async function fetchFeed(source: FeedSource): Promise<Article[]> {
  const response = await fetch(`${proxy}${source.url}`, { headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } });
  if (!response.ok) {
    throw new Error(`${source.name}: HTTP ${response.status}`);
  }

  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (xml.querySelector('parsererror')) {
    throw new Error(`${source.name}: некорректный RSS`);
  }

  const atom = xml.documentElement.localName === 'feed';
  const entries = Array.from(xml.getElementsByTagName('*')).filter((item) =>
    item.localName === (atom ? 'entry' : 'item'),
  );

  return entries.flatMap((entry) => {
    const rawTitle = cleanText(childText(entry, ['title']));
    const link = articleLink(entry, atom);
    if (!rawTitle || !link) return [];

    const title = rawTitle;
    const publishedAt = childText(entry, ['pubDate', 'published', 'updated', 'date']);
    const author = childText(entry, ['name', 'author', 'creator']);
    const description = cleanText(childText(entry, ['encoded', 'description', 'summary', 'content']));

    return [{
      id: childText(entry, ['guid', 'id']) || link,
      title,
      summary: description || `Читайте матеріал «${title}» на сайті ${source.name}.`,
      url: link,
      source: author || source.name,
      publishedAt: publishedAt ? normalizeDate(publishedAt) : new Date().toISOString(),
      image: articleImage(entry),
      category: source.category,
    }];
  });
}

function isAboutCity(article: Article, city: string) {
  const aliases: Record<string, string[]> = {
    Київ: ['київ', 'киев', 'kyiv'],
    Львів: ['львів', 'львов', 'lviv'],
    Одеса: ['одес', 'odesa'],
    Харків: ['харків', 'харьков', 'kharkiv'],
    Дніпро: ['дніпро', 'днепр', 'dnipro'],
    Запоріжжя: ['запоріж', 'запорож', 'zaporizhzhia'],
  };
  const haystack = `${article.title} ${article.summary}`.toLocaleLowerCase('uk');
  return (aliases[city] ?? [city.toLocaleLowerCase('uk')]).some((alias) => haystack.includes(alias));
}

export async function loadNews(city: string): Promise<Article[]> {
  const sources = [nationalFeed, worldFeed, ...(city === 'Одеса' ? [odesaFeed] : [])];
  const results = await Promise.allSettled(sources.map(fetchFeed));
  const available = results.flatMap((result) => result.status === 'fulfilled' ? result.value : []);
  const failures = results.flatMap((result, index) => result.status === 'rejected'
    ? [`${sources[index].name}: ${result.reason instanceof Error ? result.reason.message : 'помилка з’єднання'}`]
    : []);

  if (available.length === 0) {
    throw new Error(failures.length ? failures.join(' · ') : 'Стрічки новин поки порожні.');
  }

  const cityArticles = city === 'Одеса'
    ? available.filter((article) => article.category === 'Місто')
    : available.filter((article) => article.category === 'Україна' && isAboutCity(article, city))
      .map((article) => ({ ...article, category: 'Місто' as const }));
  const articles = [...cityArticles, ...available.filter((article) => article.category !== 'Місто')];
  const seen = new Set<string>();

  return articles
    .filter((article) => {
      const key = article.title.toLocaleLowerCase('uk');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

