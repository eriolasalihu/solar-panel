import { IssueStatus, Prisma } from '@prisma/client';
import { format } from 'date-fns';
import { FIELD_PHASE_BY_KEY } from './field-process';

type Tx = Prisma.TransactionClient;

const TITLE_MAX = 200;

/**
 * Keeps a daily field report's "Problemet" on the project's "Problemet"
 * tab: one issue per report (ProjectIssue.fieldReportId), opened when the
 * report is sent with problems, rewritten when the report is edited.
 * Problems taken out of the report remove the issue while it is still
 * open; a resolved one is history and stays. Never reopens an issue.
 */
export async function syncReportIssue(tx: Tx, reportId: number) {
  const report = await tx.fieldReport.findUniqueOrThrow({
    where: { id: reportId },
    select: {
      id: true,
      projectId: true,
      phase: true,
      date: true,
      problems: true,
      submittedById: true,
      issue: { select: { id: true, status: true } },
    },
  });
  const problems = report.problems?.trim() ?? '';
  const issue = report.issue;

  if (!problems) {
    if (issue?.status === IssueStatus.OPEN) {
      await tx.projectIssue.delete({ where: { id: issue.id } });
    }
    return;
  }

  const firstLine = problems.split('\n')[0].trim();
  const title =
    firstLine.length > TITLE_MAX
      ? `${firstLine.slice(0, TITLE_MAX - 1)}…`
      : firstLine;
  const detail = `${problems}\n\nNga raporti ditor i ${format(report.date, 'dd.MM.yyyy')} · ${FIELD_PHASE_BY_KEY[report.phase].short}`;

  if (issue) {
    await tx.projectIssue.update({
      where: { id: issue.id },
      data: { title, detail },
    });
    return;
  }
  await tx.projectIssue.create({
    data: {
      projectId: report.projectId,
      title,
      detail,
      createdById: report.submittedById,
      fieldReportId: report.id,
    },
  });
  await tx.projectActivity.create({
    data: {
      projectId: report.projectId,
      userId: report.submittedById,
      text: `U hap problemi nga terreni: ${title}`,
    },
  });
}
