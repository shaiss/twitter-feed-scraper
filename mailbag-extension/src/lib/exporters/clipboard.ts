import type { ScrapedData } from '../../types/types';
import { formatCSV } from './csvExporter';

export async function copyCSVToClipboard(data: ScrapedData): Promise<void> {
  const csv = formatCSV(data);
  await navigator.clipboard.writeText(csv);
}

