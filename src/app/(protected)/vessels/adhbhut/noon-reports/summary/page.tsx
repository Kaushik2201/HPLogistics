import NoonReportsSummary from "./NoonReportsSummary";

type SearchParams = {
  month?: string | string[];
  year?: string | string[];
};

export default async function SummaryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const now = new Date();
  const monthValue = Array.isArray(params.month) ? params.month[0] : params.month;
  const yearValue = Array.isArray(params.year) ? params.year[0] : params.year;
  const requestedMonth = Number(monthValue);
  const requestedYear = Number(yearValue);

  const month =
    Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12
      ? requestedMonth
      : now.getMonth() + 1;
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= now.getFullYear() - 7 &&
    requestedYear <= now.getFullYear() + 7
      ? requestedYear
      : now.getFullYear();

  return <NoonReportsSummary month={month} year={year} />;
}