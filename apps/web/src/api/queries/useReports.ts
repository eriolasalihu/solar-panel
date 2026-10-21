import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  downloadStockWeekPdf,
  downloadWeeklyReportPdf,
  getCompanyReport,
  getMailStatus,
  getStockWeekReport,
  getWeeklyReport,
  sendWeeklyReport,
} from '@/api/services';
import { useApiMutation } from './useApiMutation';

export const useWeeklyReport = (date: string) =>
  useQuery({
    queryKey: ['reports', 'weekly', date],
    queryFn: () => getWeeklyReport(date),
  });

// Stepping weeks keeps the last week on screen until the next one arrives,
// so the page doesn't flash back to skeletons. Off for the stock manager,
// who may not read it (useStockWeekReport is his).
export const useCompanyReport = (date: string, enabled = true) =>
  useQuery({
    queryKey: ['reports', 'company', date],
    queryFn: () => getCompanyReport(date),
    placeholderData: keepPreviousData,
    enabled,
  });

/** The stock manager's week: the week and its stock only. */
export const useStockWeekReport = (date: string, enabled = true) =>
  useQuery({
    queryKey: ['reports', 'stock', date],
    queryFn: () => getStockWeekReport(date),
    placeholderData: keepPreviousData,
    enabled,
  });

/** Whether email is set up; asked only once "Dërgoje te ekipi" opens. */
export const useMailStatus = (enabled = true) =>
  useQuery({
    queryKey: ['reports', 'mail-status'],
    queryFn: getMailStatus,
    enabled,
  });

export const useDownloadReportPdf = () =>
  useApiMutation({
    mutationFn: (date: string) => downloadWeeklyReportPdf(date),
    successMessage: (filename) => `U ruajt ${filename}`,
  });

/** "Shkarko PDF" on the stock manager's weekly report. */
export const useDownloadStockWeekPdf = () =>
  useApiMutation({
    mutationFn: (date: string) => downloadStockWeekPdf(date),
    successMessage: (filename) => `U ruajt ${filename}`,
  });

export const useSendReport = () =>
  useApiMutation({
    mutationFn: ({
      date,
      employeeIds,
    }: {
      date: string;
      employeeIds: number[];
    }) => sendWeeklyReport(employeeIds, date),
    successTitle: 'Raporti u dërgua',
    successMessage: ({ sentTo, skipped }) =>
      `U dërgua te ${sentTo.join(', ')}${skipped.length ? `. U anashkaluan (pa email): ${skipped.join(', ')}` : ''}`,
  });
