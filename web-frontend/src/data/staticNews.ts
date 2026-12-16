export interface NewsArticle {
  _id?: string;
  id?: string;
  slug?: string;
  title: string;
  excerpt: string;
  content: string;
  author: string | { name: string };
  publishedAt: string;
  category: string;
  image: string | { url: string };
  readTime: string;
  featured: boolean;
  tags: string[];
  source?: string;
  checkedOn?: string;
  views?: number;
}
