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

type FeedItem = {
  title?: string;
  description?: string;
  link?: string;
  author?: string;
  pubDate?: string;
  thumbnail?: string;
  enclosure?: { link?: string; type?: string };
};

type FeedResponse = { status?: string; items?: FeedItem[]; message?: string };

const endpoint = 'https://api.rss2json.com/v1/api.json';

function cleanText(value = '') {
  const document = new DOMParser().parseFromString(value, 'text/html');
  return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function googleNewsFeed(query: string) {
  const feedUrl = new URL('https://news.google.com/rss/search');
  feedUrl.searchParams.set('q', query);
  feedUrl.searchParams.set('hl', 'uk');
  feedUrl.searchParams.set('gl', 'UA');
  feedUrl.searchParams.set('ceid', 'UA:uk');
  return feedUrl.toString();
}

async function fetchFeed(query: string, category: NewsCategory, city: string): Promise<Article[]> {
  const params = new URLSearchParams({ rss_url: googleNewsFeed(query) });
  const response = await fetch(`${endpoint}?${params}`);
  if (!response.ok) throw new Error('Не вдалося завантажити стрічку новин.');
  const data = (await response.json()) as FeedResponse;
  if (data.status !== 'ok') throw new Error(data.message || 'Джерело новин тимчасово недоступне.');

  return (data.items ?? []).flatMap((item) => {
    const rawTitle = cleanText(item.title);
    const publisherSeparator = rawTitle.lastIndexOf(' - ');
    const title = publisherSeparator > 0 ? rawTitle.slice(0, publisherSeparator).trim() : rawTitle;
    const publisher = publisherSeparator > 0 ? rawTitle.slice(publisherSeparator + 3).trim() : '';
    if (!title || !item.link) return [];
    const description = cleanText(item.description);
    const image = item.thumbnail || (item.enclosure?.type?.startsWith('image/') ? item.enclosure.link : undefined);
    const publishedAt = item.pubDate || new Date().toISOString();
    return [{
      id: item.link,
      title,
      summary: description || `Читайте головне про ${category === 'Місто' ? city : category.toLowerCase()} у матеріалі джерела.`,
      url: item.link,
      source: cleanText(item.author) || publisher || 'Google News',
      publishedAt,
      image,
      category,
    }];
  });
}

export async function loadNews(city: string): Promise<Article[]> {
  const [local, national, world] = await Promise.all([
    fetchFeed(`(${city} OR ${city === 'Одеса' ? 'Одесса' : city}) when:7d`, 'Місто', city),
    fetchFeed('Україна новини when:7d', 'Україна', city),
    fetchFeed('світ новини when:7d', 'Світ', city),
  ]);

  const seen = new Set<string>();
  return [...local, ...national, ...world]
    .filter((article) => {
      const key = article.title.toLocaleLowerCase('uk');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}
