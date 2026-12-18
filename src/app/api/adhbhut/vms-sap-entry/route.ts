import ExcelJS from "exceljs";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";
import { ADHBHUT_PORTS } from "@/lib/adhbhut-ports";

export const runtime = "nodejs";

const yesNoSchema = z.enum(["Yes", "No"]).default("No");

const portSchema = z
  .object({
    port: z.string().min(1),
    arrivalDate: z.string(),
    arrivalTime: z.string(),
    berthingDate: z.string(),
    berthingTime: z.string(),
    hoseDisconnectionDate: z.string(),
    hoseDisconnectionTime: z.string(),
    sailingDate: z.string(),
    sailingTime: z.string(),
    products: z.array(
      z.object({
        productId: z.string().min(1),
        productName: z.string().min(1),
        quantity: z.number().finite().positive(),
      }),
    ),
    vmsEntryDone: yesNoSchema,
    sapEntryDone: yesNoSchema,
    vmsRemarks: z.string().max(2000).default(""),
    sapRemarks: z.string().max(2000).default(""),
  })
  .passthrough();

const activitySchema = z
  .object({
    activity: z.enum(["Loading", "Discharging"]),
    portDetails: z.array(portSchema),
  })
  .passthrough();

const entrySchema = z
  .object({
    activities: z.array(activitySchema),
  })
  .passthrough();

const updateSchema = z.object({
  voyageId: z.string().min(1),
  activityIndex: z.number().int().min(0),
  portIndex: z.number().int().min(0),
  expectedActivity: z.enum(["Loading", "Discharging"]),
  expectedPort: z.string().min(1),
  expectedArrivalDate: z.string(),
  entryType: z.enum(["VMS", "SAP"]),
  status: z.enum(["Pending", "Completed"]),
  remarks: z.string().max(2000),
});

type EntryType = "VMS" | "SAP";
type EntryStatus = "Pending" | "Completed";

type EntryRow = {
  id: string;
  voyageId: string;
  voyageNumber: string;
  voyageStatus: "Open" | "Closed";
  vesselName: string;
  activityIndex: number;
  portIndex: number;
  activity: "Loading" | "Discharging";
  portCode: string;
  portName: string;
  arrivalDate: string;
  arrivalTime: string;
  berthingDate: string;
  berthingTime: string;
  hoseDisconnectionDate: string;
  hoseDisconnectionTime: string;
  sailingDate: string;
  sailingTime: string;
  cargoGrade: string;
  vmsStatus: EntryStatus;
  sapStatus: EntryStatus;
  vmsRemarks: string;
  sapRemarks: string;
};

function timestampMillis(value: unknown): number {
  return value instanceof Timestamp ? value.toMillis() : 0;
}

async function getCurrentEntry(
  voyageRef: FirebaseFirestore.DocumentReference,
) {
  const entries = voyageRef.collection("loading-discharging-data");
  const current = await entries.doc("current").get();

  if (current.exists) return current;

  const legacyEntries = await entries.get();
  const candidates = legacyEntries.docs.filter((doc) => doc.id !== "current");

  candidates.sort((a, b) => {
    const aTime =
      timestampMillis(a.get("lastChangedAt")) ||
      timestampMillis(a.get("createdAt"));
    const bTime =
      timestampMillis(b.get("lastChangedAt")) ||
      timestampMillis(b.get("createdAt"));
    return bTime - aTime;
  });

  return candidates[0] ?? null;
}

function displayPortName(port: string): string {
  return port === "SSPL" ? "CHENNAI" : port.toUpperCase();
}

async function getEntryRows(): Promise<EntryRow[]> {
  const voyages = await adminDb.collection("adhbhut-voyages").get();

  const rows = await Promise.all(
    voyages.docs.map(async (voyageDoc) => {
      const voyageData = voyageDoc.data();

      if (
        typeof voyageData.voyageNumber !== "string" ||
        (voyageData.status !== "Open" && voyageData.status !== "Closed")
      ) {
        throw new Error(`Invalid voyage document: ${voyageDoc.id}`);
      }

      const entry = await getCurrentEntry(voyageDoc.ref);
      if (!entry?.exists) return [];

      const parsed = entrySchema.safeParse(entry.data());
      if (!parsed.success) {
        throw new Error(`Invalid loading/discharging data: ${voyageDoc.id}`);
      }

      return parsed.data.activities.flatMap((activity, activityIndex) =>
        activity.portDetails.flatMap((port, portIndex) => {
          const cargoGrades = [
            ...new Set(
              port.products
                .flatMap((item) => item.productName.split(","))
                .map((grade) => grade.trim())
                .filter((grade) => grade.length > 0),
            ),
          ];

          return cargoGrades.map(
            (cargoGrade, productIndex): EntryRow => ({
              id: `${voyageDoc.id}:${activityIndex}:${portIndex}:${productIndex}`,
              voyageId: voyageDoc.id,
              voyageNumber: voyageData.voyageNumber,
              voyageStatus: voyageData.status,
              vesselName: "ADHBHUT",
              activityIndex,
              portIndex,
              activity: activity.activity,
              portCode: port.port,
              portName: displayPortName(port.port),
              arrivalDate: port.arrivalDate,
              arrivalTime: port.arrivalTime,
              berthingDate: port.berthingDate,
              berthingTime: port.berthingTime,
              hoseDisconnectionDate: port.hoseDisconnectionDate,
              hoseDisconnectionTime: port.hoseDisconnectionTime,
              sailingDate: port.sailingDate,
              sailingTime: port.sailingTime,
              cargoGrade,
              vmsStatus: port.vmsEntryDone === "Yes" ? "Completed" : "Pending",
              sapStatus: port.sapEntryDone === "Yes" ? "Completed" : "Pending",
              vmsRemarks: port.vmsRemarks,
              sapRemarks: port.sapRemarks,
            }),
          );
        }),
      );
    }),
  );

  return rows
    .flat()
    .sort(
      (a, b) =>
        a.voyageNumber.localeCompare(b.voyageNumber, undefined, {
          numeric: true,
          sensitivity: "base",
        }) ||
        a.arrivalDate.localeCompare(b.arrivalDate) ||
        a.arrivalTime.localeCompare(b.arrivalTime),
    );
}

function formatExcelDateTime(date: string, time: string): string {
  if (!date) return "";

  const [year, month, day] = date.split("-");
  const formattedDate = `${day}-${month}-${year}`;
  const formattedTime = time ? time.replace(":", "") : "";

  return formattedTime
    ? `${formattedDate}/${formattedTime} HRS`
    : formattedDate;
}

async function createExcel(
  rows: EntryRow[],
  entryType: EntryType,
  status: EntryStatus,
  portCode: string,
  username: string,
): Promise<Response> {
  const filtered = rows.filter((row) => {
    const rowStatus = entryType === "VMS" ? row.vmsStatus : row.sapStatus;
    return rowStatus === status && row.portCode === portCode;
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = username;
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("VMS SAP Entry", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  worksheet.columns = [
    { header: "Sr. No.", key: "serial", width: 8 },
    { header: "Vessel Name", key: "vessel", width: 18 },
    { header: "HPCL Voy No.", key: "voyage", width: 18 },
    { header: "Activity (Load/Discharge)", key: "activity", width: 20 },
    { header: "Port Name", key: "port", width: 16 },
    { header: "Arrival Date & Time", key: "arrival", width: 24 },
    { header: "Berthing Date & Time", key: "berthing", width: 24 },
    {
      header: "Hose Disconnection Date & Time",
      key: "hose",
      width: 28,
    },
    { header: "Sailing Date & Time", key: "sailing", width: 24 },
    { header: "Cargo Grades", key: "grades", width: 24 },
    { header: "Status", key: "status", width: 25 },
    { header: "Remarks", key: "remarks", width: 40 },
  ];

  worksheet.addRows(
    filtered.map((row, index) => ({
      serial: index + 1,
      vessel: row.vesselName,
      voyage: row.voyageNumber,
      activity: row.activity === "Loading" ? "LOAD" : "DISCHARGE",
      port: row.portName,
      arrival: formatExcelDateTime(row.arrivalDate, row.arrivalTime),
      berthing: formatExcelDateTime(row.berthingDate, row.berthingTime),
      hose: formatExcelDateTime(
        row.hoseDisconnectionDate,
        row.hoseDisconnectionTime,
      ),
      sailing: formatExcelDateTime(row.sailingDate, row.sailingTime),
      grades: row.cargoGrade,
      status:
        entryType === "VMS"
          ? row.vmsStatus
          : `${row.voyageStatus} · SAP ${row.sapStatus}`,
      remarks: entryType === "VMS" ? row.vmsRemarks : row.sapRemarks,
    })),
  );

  const border: ExcelJS.Borders = {
    top: { style: "thin", color: { argb: "FF202020" } },
    left: { style: "thin", color: { argb: "FF202020" } },
    bottom: { style: "thin", color: { argb: "FF202020" } },
    right: { style: "thin", color: { argb: "FF202020" } },
    diagonal: { up: false, down: false },
  };

  const header = worksheet.getRow(1);
  header.height = 34;
  header.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFFD966" },
    };
    cell.font = { bold: true, color: { argb: "FF000000" }, size: 10 };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = border;
  });

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    row.height = 48;

    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
      cell.border = border;
    });

    if (rowNumber % 2 === 1) {
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFFF9E6" },
        };
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `VMS_SAP_${entryType}_${status}_${portCode}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request) {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const rows = await getEntryRows();
    const searchParams = new URL(request.url).searchParams;

    if (searchParams.get("export") === "excel") {
      const entryType = searchParams.get("type");
      const status = searchParams.get("status");
      const portCode = searchParams.get("port");

      if (
        (entryType !== "VMS" && entryType !== "SAP") ||
        (status !== "Pending" && status !== "Completed") ||
        !isAdhbhutPort(portCode)
      ) {
        return NextResponse.json(
          { error: "Select a valid entry type, status, and port." },
          { status: 400 },
        );
      }

      return await createExcel(
        rows,
        entryType,
        status,
        portCode,
        username,
      );
    }

    return NextResponse.json({ rows });
  } catch (error) {
    console.error("Could not load VMS/SAP entry data:", error);
    return NextResponse.json(
      { error: "Could not load VMS/SAP entry data." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const parsedBody = updateSchema.safeParse(body);

  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Enter a valid status and remarks." },
      { status: 400 },
    );
  }

  const update = parsedBody.data;
  const voyageRef = adminDb.collection("adhbhut-voyages").doc(update.voyageId);

  try {
    const entrySnapshot = await getCurrentEntry(voyageRef);

    if (!entrySnapshot?.exists) {
      return NextResponse.json(
        { error: "Loading/discharging data not found." },
        { status: 404 },
      );
    }

    const result = await adminDb.runTransaction(async (transaction) => {
      const [voyage, entry] = await Promise.all([
        transaction.get(voyageRef),
        transaction.get(entrySnapshot.ref),
      ]);

      if (!voyage.exists) return "voyage-not-found";
      if (!entry.exists) return "entry-not-found";

      const parsedEntry = entrySchema.safeParse(entry.data());

      if (!parsedEntry.success) return "invalid-entry";

      const targetActivity =
        parsedEntry.data.activities[update.activityIndex];
      const targetPort = targetActivity?.portDetails[update.portIndex];

      if (
        !targetActivity ||
        !targetPort ||
        targetActivity.activity !== update.expectedActivity ||
        targetPort.port !== update.expectedPort ||
        targetPort.arrivalDate !== update.expectedArrivalDate
      ) {
        return "stale-row";
      }

      const doneField =
        update.entryType === "VMS" ? "vmsEntryDone" : "sapEntryDone";
      const remarksField =
        update.entryType === "VMS" ? "vmsRemarks" : "sapRemarks";
      const yesNo = update.status === "Completed" ? "Yes" : "No";

      const activities = parsedEntry.data.activities.map(
        (activity, activityIndex) => ({
          ...activity,
          portDetails: activity.portDetails.map((port, portIndex) =>
            activityIndex === update.activityIndex &&
            portIndex === update.portIndex
              ? {
                  ...port,
                  [doneField]: yesNo,
                  [remarksField]: update.remarks,
                }
              : port,
          ),
        }),
      );

      transaction.update(entrySnapshot.ref, {
        activities,
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      transaction.update(voyageRef, {
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      return "saved";
    });

    if (result === "saved") {
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Could not update the entry. It may have been modified already." },
      { status: 409 },
    );
  } catch (error) {
    console.error("Could not update VMS/SAP entry data:", error);
    return NextResponse.json(
      { error: "Could not update VMS/SAP entry data." },
      { status: 500 },
    );
  }
}

type AdhbhutPort = (typeof ADHBHUT_PORTS)[number];

function isAdhbhutPort(value: string | null): value is AdhbhutPort {
  return value !== null && ADHBHUT_PORTS.some((port) => port === value);
}