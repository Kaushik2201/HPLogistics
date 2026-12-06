import { parse } from "csv-parse/sync";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";


export const runtime = "nodejs";

const REPORTS = "adhbhut-noon-reports";
const CHARTER_PARTY = "adhbhut/charter-party-data";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const CRITICAL_RESERVE_DAYS = 10;

type RawReport = {
  date: string;
  lpoc: string;
  operation: "Loading" | "Discharge" | "At Sea";
  npoc: string;
  vlsfoRob: number | null;
  hfhsdRob: number | null;
  freshWaterRob: number | null;
  lastVlsfoReceived: { quantity: string; port: string; date: string };
  lastHfhsdReceived: { quantity: string; port: string; date: string };
  lastFreshWaterReceived: { quantity: string; port: string; date: string };
};

function cell(row: string[], index: number): string {
  return (row[index] ?? "").trim();
}

function numberCell(value: string): number | null {
  if (!value || /^(N\/A|NA|-)$/i.test(value)) return null;

  const number = Number(value.replaceAll(",", ""));
  return Number.isFinite(number) ? number : null;
}

function displayCell(value: string): string {
  return !value || /^(N\/A|NA)$/i.test(value) ? "-" : value;
}

function receivedQuantityCell(value: string): string {
  const cleaned = displayCell(value);
  return numberCell(cleaned) === 0 ? "-" : cleaned;
}

function parseReportDate(value: string): string | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
  if (!match) return null;

  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${yearText}-${monthText}-${dayText}`;
}

function previousDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function parseDataRow(row: string[], date: string): RawReport {
  const activity = cell(row, 9).toUpperCase();

  return {
    date,
    lpoc: cell(row, 6),
    operation: activity.startsWith("LOA")
      ? "Loading"
      : activity.startsWith("DIS")
        ? "Discharge"
        : "At Sea",
    npoc: cell(row, 10),
    vlsfoRob: numberCell(cell(row, 23)), // X
    hfhsdRob: numberCell(cell(row, 27)), // AB
    freshWaterRob: numberCell(cell(row, 31)), // AF
    lastVlsfoReceived: {
      quantity: receivedQuantityCell(cell(row, 34)),
      port: displayCell(cell(row, 35)),
      date: displayCell(cell(row, 36)),
    },
    lastHfhsdReceived: {
      quantity: receivedQuantityCell(cell(row, 38)),
      port: displayCell(cell(row, 39)),
      date: displayCell(cell(row, 40)),
    },
    lastFreshWaterReceived: {
      quantity: receivedQuantityCell(cell(row, 42)),
      port: displayCell(cell(row, 43)),
      date: displayCell(cell(row, 44)),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validMonthYear(month: number, year: number): boolean {
  const currentYear = new Date().getFullYear();
  return (
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12 &&
    Number.isInteger(year) &&
    year >= currentYear - 7 &&
    year <= currentYear + 7
  );
}

function isCriticalRob(rob: unknown, dailyCp: unknown): boolean {
  return (
    typeof rob === "number" &&
    Number.isFinite(rob) &&
    typeof dailyCp === "number" &&
    Number.isFinite(dailyCp) &&
    rob < dailyCp * CRITICAL_RESERVE_DAYS
  );
}

export async function GET(request: Request) {
  if (!(await getSessionUsername())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = new URL(request.url);
  const month = Number(url.searchParams.get("month"));
  const year = Number(url.searchParams.get("year"));

  if (!validMonthYear(month, year)) {
    return NextResponse.json(
      { error: "Select a valid month and year." },
      { status: 400 },
    );
  }

  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  try {
    const snapshot = await adminDb
      .collection(REPORTS)
      .where(FieldPath.documentId(), ">=", start)
      .where(FieldPath.documentId(), "<=", end)
      .orderBy(FieldPath.documentId())
      .get();

    const latestChangedDoc = snapshot.docs.reduce(
      (latest, document) => {
        const currentTime =
          document.get("lastChangedAt")?.toMillis?.() ??
          document.get("uploadedAt")?.toMillis?.() ??
          0;
        const latestTime =
          latest?.get("lastChangedAt")?.toMillis?.() ??
          latest?.get("uploadedAt")?.toMillis?.() ??
          -1;

        return currentTime > latestTime ? document : latest;
      },
      snapshot.docs[0],
    );

    return NextResponse.json({
      reports: snapshot.docs.map((document) => {
        const data = document.data();
        return {
          ...data,
          vlsfoCritical: isCriticalRob(data.vlsfoRob, data.vlsfoCp),
          hfhsdCritical: isCriticalRob(data.hfhsdRob, data.hfhsdCp),
          freshWaterCritical: isCriticalRob(
            data.freshWaterRob,
            data.freshWaterCp,
          ),
        };
      }),
      lastChangedBy: latestChangedDoc?.get("lastChangedBy") ?? null,
    });
  } catch (error) {
    console.error("Could not load noon reports:", error);
    return NextResponse.json(
      { error: "Could not load noon reports." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json(
        { error: "Select a CSV file." },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "The CSV must be non-empty and no larger than 10 MB." },
        { status: 400 },
      );
    }

    const rows = parse(await file.text(), {
      bom: true,
      from_line: 5,
      relax_column_count: true,
      skip_empty_lines: true,
    }) as string[][];

    const latestByDate = new Map<string, RawReport>();

    for (const row of rows) {
      const date = parseReportDate(cell(row, 0));

      if (!date) {
        continue;
      }

      const parsedReport = parseDataRow(row, date);
      latestByDate.set(date, parsedReport);
    }

    if (latestByDate.size === 0) {
      return NextResponse.json(
        { error: "No report rows with DD.MM.YYYY dates were found from CSV row 5 onward." },
        { status: 400 },
      );
    }

    if (latestByDate.size > 450) {
      return NextResponse.json(
        { error: "This CSV contains too many report dates to upload at once." },
        { status: 400 },
      );
    }

    const datesToRead = new Set<string>();
    for (const date of latestByDate.keys()) {
      datesToRead.add(date);
      datesToRead.add(previousDate(date));
    }

    const reportCollection = adminDb.collection(REPORTS);
    const existingSnapshots = await adminDb.getAll(
      ...Array.from(datesToRead, (date) => reportCollection.doc(date)),
    );
    const existingByDate = new Map(
      existingSnapshots.map((snapshot) => [snapshot.id, snapshot]),
    );

    const charterSnapshot = await adminDb.doc(CHARTER_PARTY).get();
    if (!charterSnapshot.exists) {
      return NextResponse.json(
        { error: "Charter-party data was not found." },
        { status: 404 },
      );
    }

    const charterData = charterSnapshot.data() ?? {};
    const speedRows: unknown[] = Array.isArray(charterData.speedConsumption)
      ? charterData.speedConsumption
      : [];

    const ladenGuaranteed = speedRows.find(
      (value) =>
        isRecord(value) &&
        value.speedCondition === "Guaranteed speed" &&
        value.voyageCondition === "Laden",
    );

    if (!isRecord(ladenGuaranteed)) {
      return NextResponse.json(
        { error: "Guaranteed speed / Laden values are missing from charter-party data." },
        { status: 400 },
      );
    }

    const vlsfoCp = numberCell(String(ladenGuaranteed.vlsfo ?? ""));
    const hfhsdCp = numberCell(String(ladenGuaranteed.mgo ?? ""));
    const cargoHeatingCp = numericAmount(charterData.cargoHeating);

    if (vlsfoCp === null || hfhsdCp === null || cargoHeatingCp === null) {
      return NextResponse.json(
        { error: "The charter-party fuel or cargo-heating value is invalid." },
        { status: 400 },
      );
    }

    const batch = adminDb.batch();

    for (const report of latestByDate.values()) {
      const priorDate = previousDate(report.date);
      const priorUploaded = latestByDate.get(priorDate);
      const priorStored = existingByDate.get(priorDate)?.data();

      const priorVlsfo = priorUploaded
        ? priorUploaded.vlsfoRob
        : numberCell(String(priorStored?.vlsfoRob ?? ""));
      const priorHfhsd = priorUploaded
        ? priorUploaded.hfhsdRob
        : numberCell(String(priorStored?.hfhsdRob ?? ""));
      const priorFreshWater = priorUploaded
        ? priorUploaded.freshWaterRob
        : numberCell(String(priorStored?.freshWaterRob ?? ""));

      const existing = existingByDate.get(report.date)?.data();
      const heating = existing?.heating === "Yes" ? "Yes" : "No";
      const rowVlsfoCp = roundToThree(
        vlsfoCp + (heating === "Yes" ? cargoHeatingCp : 0),
      );
      const vlsfoActual = adjustActualForReceived(
        report.vlsfoRob !== null && priorVlsfo !== null
          ? priorVlsfo - report.vlsfoRob
          : null,
        report.lastVlsfoReceived.quantity,
      );
      const hfhsdActual = adjustActualForReceived(
        report.hfhsdRob !== null && priorHfhsd !== null
          ? priorHfhsd - report.hfhsdRob
          : null,
        report.lastHfhsdReceived.quantity,
      );
      const freshWaterActual = adjustActualForReceived(
        report.freshWaterRob !== null && priorFreshWater !== null
          ? priorFreshWater - report.freshWaterRob
          : null,
        report.lastFreshWaterReceived.quantity,
      );

      const rowHfhsdCp = hfhsdCp;
      const rowFreshWaterCp = 10;

      const extraHfhsd =
        hfhsdActual === null
          ? null
          : roundToThree(Math.max(0, hfhsdActual - rowHfhsdCp));

      const extraFreshWater =
        freshWaterActual === null
          ? null
          : roundToThree(Math.max(0, freshWaterActual - rowFreshWaterCp));

      const documentData = {
        ...report,
        month: Number(report.date.slice(5, 7)),
        year: Number(report.date.slice(0, 4)),
        heating,
        vlsfoActual,
        vlsfoCp: rowVlsfoCp,
        extraVlsfo:
          vlsfoActual === null
            ? null
            : roundToThree(Math.max(0, vlsfoActual - rowVlsfoCp)),
        vlsfoCritical: isCriticalRob(report.vlsfoRob, rowVlsfoCp),
        hfhsdActual,
        hfhsdCp: rowHfhsdCp,
        extraHfhsd,
        hfhsdCritical: isCriticalRob(report.hfhsdRob, rowHfhsdCp),
        freshWaterActual,
        freshWaterCp: rowFreshWaterCp,
        extraFreshWater,
        freshWaterCritical: isCriticalRob(
          report.freshWaterRob,
          rowFreshWaterCp,
        ),
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
        uploadedBy: username,
        uploadedAt: FieldValue.serverTimestamp(),
      };

      batch.set(reportCollection.doc(report.date), documentData, { merge: true });
    }

    await batch.commit();

    const months = Array.from(
      new Set(Array.from(latestByDate.keys(), (date) => date.slice(0, 7))),
    );

    return NextResponse.json({
      ok: true,
      importedCount: latestByDate.size,
      months,
    });
  } catch (error) {
    console.error("Could not process noon-report CSV:", error);
    return NextResponse.json(
      { error: "Could not process the CSV file." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!isRecord(body) || !Array.isArray(body.updates) || body.updates.length > 450) {
    return NextResponse.json(
      { error: "Submit a valid list of Heating changes." },
      { status: 400 },
    );
  }

  const updates: { date: string; heating: "Yes" | "No" }[] = [];

  for (const update of body.updates) {
    if (
      !isRecord(update) ||
      typeof update.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(update.date) ||
      (update.heating !== "Yes" && update.heating !== "No")
    ) {
      return NextResponse.json(
        { error: "Each change needs a valid date and Heating value." },
        { status: 400 },
      );
    }

    updates.push({ date: update.date, heating: update.heating });
  }

  const uniqueUpdates = [...new Map(updates.map((item) => [item.date, item])).values()];

  try {
    const charterSnapshot = await adminDb.doc(CHARTER_PARTY).get();
    const charterData = charterSnapshot.data() ?? {};
    const speedRows: unknown[] = Array.isArray(charterData.speedConsumption)
      ? charterData.speedConsumption
      : [];

    const guaranteedLaden = speedRows.find(
      (value) =>
        isRecord(value) &&
        value.speedCondition === "Guaranteed speed" &&
        value.voyageCondition === "Laden",
    );

    if (!isRecord(guaranteedLaden)) {
      return NextResponse.json(
        { error: "Guaranteed speed / Laden charter-party data was not found." },
        { status: 400 },
      );
    }

    const baseVlsfoCp = numberCell(String(guaranteedLaden.vlsfo ?? ""));
    const cargoHeatingCp = numericAmount(charterData.cargoHeating);

    if (baseVlsfoCp === null || cargoHeatingCp === null) {
      return NextResponse.json(
        { error: "The charter-party VLSFO or cargo-heating value is invalid." },
        { status: 400 },
      );
    }

    const collection = adminDb.collection(REPORTS);
    const snapshots = await adminDb.getAll(
      ...uniqueUpdates.map(({ date }) => collection.doc(date)),
    );
    const batch = adminDb.batch();
    const changedReports: {
      date: string;
      heating: "Yes" | "No";
      vlsfoCp: number;
      extraVlsfo: number | null;
      vlsfoCritical: boolean;
    }[] = [];

    for (const snapshot of snapshots) {
      const requested = uniqueUpdates.find((item) => item.date === snapshot.id);
      if (!requested || !snapshot.exists) continue;

      const current = snapshot.data() ?? {};
      const currentHeating = current.heating === "Yes" ? "Yes" : "No";

      if (requested.heating === currentHeating) continue;

      const vlsfoCp = roundToThree(
        baseVlsfoCp + (requested.heating === "Yes" ? cargoHeatingCp : 0),
      );
      const vlsfoActual =
        typeof current.vlsfoActual === "number" ? current.vlsfoActual : null;
      const extraVlsfo =
        vlsfoActual === null
          ? null
          : roundToThree(Math.max(0, vlsfoActual - vlsfoCp));
      const vlsfoCritical = isCriticalRob(current.vlsfoRob, vlsfoCp);

      batch.update(snapshot.ref, {
        heating: requested.heating,
        vlsfoCp,
        extraVlsfo,
        vlsfoCritical,
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      changedReports.push({
        date: snapshot.id,
        heating: requested.heating,
        vlsfoCp,
        extraVlsfo,
        vlsfoCritical,
      });
    }

    if (changedReports.length > 0) {
      await batch.commit();
    }

    return NextResponse.json({
      ok: true,
      updatedCount: changedReports.length,
      reports: changedReports,
      lastChangedBy: changedReports.length > 0 ? username : null,
    });
  } catch (error) {
    console.error("Could not save Heating changes:", error);
    return NextResponse.json(
      { error: "Could not save Heating changes." },
      { status: 500 },
    );
  }
}

function roundToThree(value: number): number {
  return Number(value.toFixed(3));
}

function adjustActualForReceived(
  actual: number | null,
  receivedQuantity: string,
): number | null {
  if (actual === null) return null;

  const received = numberCell(receivedQuantity);

  if (actual < 0 && received !== null && received > 0) {
    return roundToThree(actual + received);
  }

  return roundToThree(actual);
}

function numericAmount(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const match = /^\s*(-?(?:\d+\.?\d*|\.\d+))/.exec(String(value ?? ""));
  if (!match) return null;

  const amount = Number(match[1]);
  return Number.isFinite(amount) ? amount : null;
}

