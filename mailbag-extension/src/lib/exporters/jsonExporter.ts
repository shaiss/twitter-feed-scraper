import type { ScrapedData } from '../../types/types';

export function formatJSON(data: ScrapedData, url: string): string {
  return JSON.stringify({
    mainTweet: data.mainTweet,
    replies: data.replies,
    scrapedAt: new Date().toISOString(),
    url: url,
    version: '2.0.0'
  }, null, 2);
}

export async function downloadJSON(data: ScrapedData, url: string): Promise<void> {
  const json = formatJSON(data, url);
  const filename = `mailbag-${Date.now()}.json`;
  
  // Content scripts can't use chrome.downloads directly
  // Create a temporary download link and click it
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const blobUrl = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up after a delay
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

