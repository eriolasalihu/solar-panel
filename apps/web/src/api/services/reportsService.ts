import { apiClient } from '@/api/client';
import type { ICompanyReport, IWeeklyReport, MailStatus } from '@/interfaces';
import { getFile } from './transfer';

export async function getWeeklyReport(date?: string): Promise<IWeeklyReport> {
  const { data } = await apiClient.get<IWeeklyReport>('/reports/weekly', {
    params: date ? { date } : undefined,
  });
  return data;
}

/** The "Raport" page: the ISO week that contains `date` (yyyy-MM-dd). */
export async function getCompanyReport(date: string): Promise<ICompanyReport> {
  const { data } = await apiClient.get<ICompanyReport>('/reports/company', {
    params: { date },
  });
  return data;
}

/** Downloads the PDF and hands it to the browser as a file. */
export async function downloadWeeklyReportPdf(date?: string) {
  const { blob, fileName: filename } = await getFile(
    '/reports/weekly/pdf',
    'weekly-report.pdf',
    date ? { date } : undefined,
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return filename;
}

/** The stock manager's week as a PDF, saved by the browser. */
export async function downloadStockWeekPdf(date?: string) {
  const { blob, fileName } = await getFile(
    '/stock/weekly-report/pdf',
    'stoku-java.pdf',
    date ? { date } : undefined,
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
  return fileName;
}

export async function sendWeeklyReport(employeeIds: number[], date?: string) {
  const { data } = await apiClient.post<{
    sentTo: string[];
    skipped: string[];
  }>('/reports/weekly/send', { employeeIds, date });
  return data;
}

export async function getMailStatus(): Promise<MailStatus> {
  const { data } = await apiClient.get<MailStatus>('/reports/mail-status');
  return data;
}
