import { getAllLessons, GLOSSARY_ITEMS } from '../data/curriculum';
import { UserProgress } from '../types/learning';
import { computeSkillAverage, sanitizeProgress } from './storage';

export const PROGRESS_SPREADSHEET_NAME = 'HVAC English Pro - Progreso';

export const TAB_SUMMARY = 'Resumen_Progreso';
export const TAB_HISTORY = 'Historial_Sesiones';
export const TAB_STATE = 'Estado_App';

const CHUNK_SIZE = 38000;

export interface GoogleUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface SpreadsheetInfo {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
}

export interface CloudProgressReadResult {
  spreadsheet: SpreadsheetInfo;
  progress: UserProgress | null;
  lastSyncedAt: string | null;
}

export class WorkspaceAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function workspaceFetch(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError(
      'Tu sesión de Google expiró. Vuelve a iniciar sesión para sincronizar con Google Sheets.'
    );
  }

  return res;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as {
      error?: { message?: string; status?: string };
    };
    if (data?.error?.message) {
      return `${fallback} (${data.error.message})`;
    }
  } catch {
    // ignore json parse errors
  }
  return `${fallback} (HTTP ${res.status})`;
}

export function parseSpreadsheetId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export async function findProgressSpreadsheet(
  accessToken: string
): Promise<SpreadsheetInfo | null> {
  const query = encodeURIComponent(
    `name = '${PROGRESS_SPREADSHEET_NAME}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink)&orderBy=modifiedTime desc&pageSize=5`;

  const res = await workspaceFetch(url, accessToken);
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudo buscar tu hoja de progreso en Google Drive'
      )
    );
  }

  const data = (await res.json()) as {
    files?: Array<{ id?: string; name?: string; webViewLink?: string }>;
  };

  const first = data.files?.[0];
  if (!first?.id) return null;

  return getSpreadsheetMetadata(accessToken, first.id);
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetInfo> {
  const encodedId = encodeURIComponent(spreadsheetId);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`;

  const res = await workspaceFetch(url, accessToken);
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudo leer la hoja de cálculo en Google Sheets'
      )
    );
  }

  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const sheetTitles = (data.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? PROGRESS_SPREADSHEET_NAME,
    spreadsheetUrl:
      data.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheetTitles,
  };
}

export async function readProgressFromSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<CloudProgressReadResult> {
  const metadata = await getSpreadsheetMetadata(accessToken, spreadsheetId);

  if (!metadata.sheetTitles.includes(TAB_STATE)) {
    return {
      spreadsheet: metadata,
      progress: null,
      lastSyncedAt: null,
    };
  }

  const encodedId = encodeURIComponent(spreadsheetId);
  const range = encodeURIComponent(`${TAB_STATE}!A1:B20`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}/values/${range}`;

  const res = await workspaceFetch(url, accessToken);
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudo leer el estado guardado en Google Sheets'
      )
    );
  }

  const data = (await res.json()) as { values?: string[][] };
  const rows = data.values ?? [];

  if (rows.length < 2) {
    return {
      spreadsheet: metadata,
      progress: null,
      lastSyncedAt: null,
    };
  }

  const lastSyncedAt = rows[1]?.[0] ?? null;
  const jsonChunks = rows
    .slice(1)
    .map((r) => r[1] ?? '')
    .join('');

  if (!jsonChunks.trim()) {
    return {
      spreadsheet: metadata,
      progress: null,
      lastSyncedAt,
    };
  }

  try {
    const parsed = JSON.parse(jsonChunks) as Partial<UserProgress>;
    return {
      spreadsheet: metadata,
      progress: sanitizeProgress(parsed),
      lastSyncedAt,
    };
  } catch {
    return {
      spreadsheet: metadata,
      progress: null,
      lastSyncedAt,
    };
  }
}

function buildSummaryRows(
  user: GoogleUserSummary,
  progress: UserProgress,
  syncedAtIso: string
): (string | number)[][] {
  const avgSkills = computeSkillAverage(progress.skills);
  return [
    ['HVAC English Pro — Progreso del Usuario', 'Valor'],
    [
      'Usuario',
      progress.displayName?.trim() || user.displayName || user.email || 'Usuario',
    ],
    ['Correo Google', user.email || 'Sin correo'],
    ['Última sincronización', syncedAtIso],
    ['Nivel MCER', progress.cefrLevel],
    ['Diagnóstico completado', progress.diagnosticCompleted ? 'Sí' : 'No'],
    ['XP total', progress.xp],
    ['XP de hoy', `${progress.dailyXp} / ${progress.dailyGoal}`],
    ['Racha (días)', progress.streakDays],
    ['Vidas actuales', `${progress.hearts} / ${progress.maxHearts}`],
    ['Minutos totales de estudio', progress.studyMinutesTotal],
    [
      'Lecciones dominadas',
      `${progress.masteredLessonIds.length} / ${getAllLessons().length}`,
    ],
    [
      'Términos HVAC dominados',
      `${progress.masteredTermIds.length} / ${GLOSSARY_ITEMS.length}`,
    ],
    ['Promedio habilidades (%)', `${avgSkills}%`],
    ['Listening (%)', progress.skills.listening],
    ['Reading (%)', progress.skills.reading],
    ['Grammar (%)', progress.skills.grammar],
    ['Technical Vocab (%)', progress.skills.technicalVocab],
    ['Pronunciation (%)', progress.skills.pronunciation],
    ['Conversation (%)', progress.skills.conversation],
    ['Technical Explanation (%)', progress.skills.technicalExplanation],
  ];
}

function buildHistoryHeaderRow(): string[] {
  return [
    'Fecha y hora',
    'Evento',
    'Nivel MCER',
    'XP Total',
    'XP Hoy',
    'Racha (días)',
    'Lecciones Dominadas',
    'Términos HVAC',
    'Minutos Totales',
    'Promedio Habilidades (%)',
  ];
}

function buildHistoryEntryRow(
  progress: UserProgress,
  syncedAtIso: string,
  eventLabel: string
): (string | number)[] {
  return [
    syncedAtIso,
    eventLabel,
    progress.cefrLevel,
    progress.xp,
    progress.dailyXp,
    progress.streakDays,
    progress.masteredLessonIds.length,
    progress.masteredTermIds.length,
    progress.studyMinutesTotal,
    computeSkillAverage(progress.skills),
  ];
}

function buildStateRows(
  progress: UserProgress,
  syncedAtIso: string
): string[][] {
  const json = JSON.stringify(progress);
  const chunks: string[] = [];
  for (let i = 0; i < json.length; i += CHUNK_SIZE) {
    chunks.push(json.slice(i, i + CHUNK_SIZE));
  }
  const rows: string[][] = [['syncedAt', 'progressJsonChunk']];
  chunks.forEach((chunk, index) => {
    rows.push([index === 0 ? syncedAtIso : '', chunk]);
  });
  return rows;
}

async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetInfo: SpreadsheetInfo
): Promise<SpreadsheetInfo> {
  const required = [TAB_SUMMARY, TAB_HISTORY, TAB_STATE];
  const missing = required.filter(
    (name) => !spreadsheetInfo.sheetTitles.includes(name)
  );

  if (missing.length === 0) {
    return spreadsheetInfo;
  }

  const encodedId = encodeURIComponent(spreadsheetInfo.spreadsheetId);
  const res = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: {
            properties: { title },
          },
        })),
      }),
    }
  );

  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudieron preparar las pestañas en Google Sheets'
      )
    );
  }

  return {
    ...spreadsheetInfo,
    sheetTitles: [...spreadsheetInfo.sheetTitles, ...missing],
  };
}

export async function createProgressSpreadsheet(
  accessToken: string,
  user: GoogleUserSummary,
  progress: UserProgress,
  eventLabel = 'Creación inicial de hoja'
): Promise<{ spreadsheet: SpreadsheetInfo; syncedAt: string }> {
  const createRes = await workspaceFetch(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          title: PROGRESS_SPREADSHEET_NAME,
        },
        sheets: [
          { properties: { title: TAB_SUMMARY } },
          { properties: { title: TAB_HISTORY } },
          { properties: { title: TAB_STATE } },
        ],
      }),
    }
  );

  if (!createRes.ok) {
    throw new Error(
      await parseErrorMessage(
        createRes,
        'No se pudo crear la hoja de progreso en Google Sheets'
      )
    );
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const spreadsheet: SpreadsheetInfo = {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title ?? PROGRESS_SPREADSHEET_NAME,
    spreadsheetUrl:
      created.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheetTitles: (created.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
  };

  const syncedAt = await writeProgressData(
    accessToken,
    spreadsheet,
    user,
    progress,
    eventLabel,
    true
  );

  return { spreadsheet, syncedAt };
}

async function writeProgressData(
  accessToken: string,
  spreadsheet: SpreadsheetInfo,
  user: GoogleUserSummary,
  progress: UserProgress,
  eventLabel: string,
  isNewHistorySheet: boolean
): Promise<string> {
  const syncedAtIso = new Date().toISOString();
  const encodedId = encodeURIComponent(spreadsheet.spreadsheetId);

  // Clear state tab first in case previous serialized chunks had more rows
  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}/values/${encodeURIComponent(
      `${TAB_STATE}!A1:B25`
    )}:clear`,
    accessToken,
    { method: 'POST' }
  );

  const summaryRows = buildSummaryRows(user, progress, syncedAtIso);
  const stateRows = buildStateRows(progress, syncedAtIso);

  const batchRes = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `${TAB_SUMMARY}!A1:B${summaryRows.length}`,
            values: summaryRows,
          },
          {
            range: `${TAB_STATE}!A1:B${stateRows.length}`,
            values: stateRows,
          },
        ],
      }),
    }
  );

  if (!batchRes.ok) {
    throw new Error(
      await parseErrorMessage(
        batchRes,
        'No se pudo guardar el resumen de progreso en Google Sheets'
      )
    );
  }

  // Ensure history header exists before appending row
  let needsHistoryHeader = isNewHistorySheet;
  if (!needsHistoryHeader) {
    const checkRes = await workspaceFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}/values/${encodeURIComponent(
        `${TAB_HISTORY}!A1:J1`
      )}`,
      accessToken
    );
    if (checkRes.ok) {
      const checkJson = (await checkRes.json()) as { values?: string[][] };
      needsHistoryHeader = !checkJson.values || checkJson.values.length === 0;
    }
  }

  const historyRowsToAppend: (string | number)[][] = [];
  if (needsHistoryHeader) {
    historyRowsToAppend.push(buildHistoryHeaderRow());
  }
  historyRowsToAppend.push(buildHistoryEntryRow(progress, syncedAtIso, eventLabel));

  const appendRes = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodedId}/values/${encodeURIComponent(
      `${TAB_HISTORY}!A1:J1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: historyRowsToAppend,
      }),
    }
  );

  if (!appendRes.ok) {
    throw new Error(
      await parseErrorMessage(
        appendRes,
        'No se pudo registrar el historial de sesión en Google Sheets'
      )
    );
  }

  return syncedAtIso;
}

export async function saveProgressToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  user: GoogleUserSummary,
  progress: UserProgress,
  eventLabel = 'Sincronización de progreso'
): Promise<{ spreadsheet: SpreadsheetInfo; syncedAt: string }> {
  const initialMeta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const hadHistoryBefore = initialMeta.sheetTitles.includes(TAB_HISTORY);
  const ensured = await ensureRequiredTabs(accessToken, initialMeta);

  const syncedAt = await writeProgressData(
    accessToken,
    ensured,
    user,
    progress,
    eventLabel,
    !hadHistoryBefore
  );

  return { spreadsheet: ensured, syncedAt };
}
