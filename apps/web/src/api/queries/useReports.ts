import { useQuery } from '@tanstack/react-query';
import {
  downloadWeeklyReportPdf,
  getMailStatus,
  getWeeklyReport,
  sendWeeklyReport,
} from '@/api/services';
import { useApiMutation } from './useApiMutation';

export const useWeeklyReport = (date: string) =>
  useQuery({
    queryKey: ['reports', 'weekly', date],
    queryFn: () => getWeeklyReport(date),
  });

export const useMailStatus = () =>
  useQuery({ queryKey: ['reports', 'mail-status'], queryFn: getMailStatus });

export const useDownloadReportPdf = () =>
  useApiMutation({
    mutationFn: (date: string) => downloadWeeklyReportPdf(date),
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
    successTitle: 'Raporti javor u dërgua',
    successMessage: ({ sentTo, skipped }) =>
      `U dërgua te ${sentTo.join(', ')}${skipped.length ? `. U anashkaluan (pa email): ${skipped.join(', ')}` : ''}`,
  });
