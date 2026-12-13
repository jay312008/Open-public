/**
 * Free Novels Catalog powered by Project Gutenberg (via Gutendex public API)
 * with a built-in starter collection of classic & engaging novels + real cover images.
 */
export interface NovelItem {
  id: string;
  title: string;
  author: string;
  coverUrl: string;
  readUrl: string;
  summary: string;
  subjects: string[];
}

export const STARTER_NOVELS: NovelItem[] = [
  {
    id: 'gut-1342',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    coverUrl: 'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
    readUrl: 'https://www.gutenberg.org/ebooks/1342.html.images',
    summary: 'Elizabeth Bennet navigates family expectations, pride, and first impressions in Regency England.',
    subjects: ['Classic Romance', 'Literature'],
  },
  {
    id: 'gut-84',
    title: 'Frankenstein',
    author: 'Mary Shelley',
    coverUrl: 'https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg',
    readUrl: 'https://www.gutenberg.org/ebooks/84.html.images',
    summary: 'Victor Frankenstein’s ambition to create life leads to an unforgettable tale of science and responsibility.',
    subjects: ['Sci-Fi', 'Gothic'],
  },
  {
    id: 'gut-1661',
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    coverUrl: 'https://www.gutenberg.org/cache/epub/1661/pg1661.cover.medium.jpg',
    readUrl: 'https://www.gutenberg.org/ebooks/1661.html.images',
    summary: 'Twelve brilliant mystery cases solved by detective Sherlock Holmes and Dr. John Watson.',
    subjects: ['Mystery', 'Detective'],
  },
  {
    id: 'gut-11',
    title: "Alice's Adventures in Wonderland",
    author: 'Lewis Carroll',
    coverUrl: 'https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg',
    readUrl: 'https://www.gutenberg.org/ebooks/11.html.images',
    summary: 'Alice tumbles down a rabbit hole into a whimsical world of riddles, tea parties, and talking creatures.',
    subjects: ['Fantasy', 'Adventure'],
  },
  {
    id: 'gut-120',
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    coverUrl: 'https://www.gutenberg.org/cache/epub/120/pg120.cover.medium.jpg',
    readUrl: 'https://www.gutenberg.org/ebooks/120.html.images',
    summary: 'Young Jim Hawkins discovers a pirate map and sets sail on a daring quest for buried treasure.',
    subjects: ['Adventure', 'Pirates'],
  },
  {
    id: 'gut-174',
    title: 'The Picture of Dorian Gray',
    author: 'Oscar Wilde',
    coverUrl: 'https://www.gutenberg.org/cache/epub/174/pg174.cover.medium.jpg',
    readUrl: 'https://www.gutenberg.org/ebooks/174.html.images',
    summary: 'A young man stays forever youthful while his painted portrait ages with every secret choice he makes.',
    subjects: ['Drama', 'Classic'],
  },
];

export async function fetchFreeNovels(query?: string): Promise<NovelItem[]> {
  try {
    const q = query?.trim();
    const url = q
      ? `https://gutendex.com/books/?search=${encodeURIComponent(q)}`
      : 'https://gutendex.com/books/?topic=fiction&languages=en';
    const res = await fetch(url);
    if (!res.ok) return STARTER_NOVELS;
    const json = await res.json();
    const results = Array.isArray(json?.results) ? json.results : [];
    const mapped: NovelItem[] = results
      .filter((b: any) => b?.formats?.['image/jpeg'] && (b?.formats?.['text/html'] || b?.formats?.['text/plain; charset=utf-8']))
      .slice(0, 18)
      .map((b: any) => ({
        id: `gut-${b.id}`,
        title: String(b.title || 'Untitled'),
        author: Array.isArray(b.authors) && b.authors[0]?.name ? String(b.authors[0].name) : 'Classic Author',
        coverUrl: String(b.formats['image/jpeg']),
        readUrl: String(b.formats['text/html'] || b.formats['text/plain; charset=utf-8'] || `https://www.gutenberg.org/ebooks/${b.id}`),
        summary: Array.isArray(b.subjects) && b.subjects.length > 0
          ? b.subjects.slice(0, 2).join(' · ')
          : 'Free public-domain novel from Project Gutenberg.',
        subjects: Array.isArray(b.subjects) ? b.subjects.slice(0, 2) : ['Fiction'],
      }));
    return mapped.length > 0 ? mapped : STARTER_NOVELS;
  } catch {
    return STARTER_NOVELS;
  }
}
