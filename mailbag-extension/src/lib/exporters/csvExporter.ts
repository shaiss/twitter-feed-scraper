import type { ScrapedData } from '../../types/types';

export function escapeCSV(value: string | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCSV(data: ScrapedData): string {
  const rows: string[] = [];
  
  // Header
  rows.push(['Handle', 'Name', 'Text', 'Likes', 'Replies', 'Reposts', 'Followers', 'Bio', 'Link'].join(','));
  
  // Main tweet
  if (data.mainTweet) {
    const m = data.mainTweet;
    rows.push([
      escapeCSV(m.handle),
      escapeCSV(m.name),
      escapeCSV(m.text),
      m.metrics.likes,
      m.metrics.replies,
      m.metrics.reposts,
      '', // Followers not fetched for main tweet usually
      '', // Bio
      escapeCSV(m.link)
    ].join(','));
  }
  
  // Replies
  data.replies.forEach(reply => {
    rows.push([
      escapeCSV(reply.handle),
      escapeCSV(reply.name),
      escapeCSV(reply.text),
      reply.metrics.likes,
      reply.metrics.replies,
      reply.metrics.reposts,
      reply.profile.followers,
      escapeCSV(reply.profile.bio),
      escapeCSV(reply.link)
    ].join(','));
  });
  
  return rows.join('\n');
}

export async function downloadCSV(data: ScrapedData): Promise<void> {
  const csv = formatCSV(data);
  const filename = `mailbag-${Date.now()}.csv`;
  
  // Content scripts can't use chrome.downloads directly
  // Create a temporary download link and click it
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up after a delay
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

