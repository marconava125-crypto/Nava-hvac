export async function postJsonSafe<T>(
  url: string,
  body: unknown,
  fallbackError: string,
  timeoutMs = 35000
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId =
    controller && timeoutMs > 0
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}),
    });

    const rawText = await res.text();
    let parsed: (T & { error?: string }) | null = null;

    if (rawText && !rawText.trimStart().startsWith('<')) {
      try {
        parsed = JSON.parse(rawText) as T & { error?: string };
      } catch {
        parsed = null;
      }
    }

    if (!parsed) {
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        throw new Error(
          'El tutor IA está tardando o saturado en este momento. Intenta de nuevo en unos segundos.'
        );
      }
      throw new Error(fallbackError);
    }

    return {
      ok: res.ok,
      status: res.status,
      data: parsed,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'La respuesta tardó demasiado. Intenta de nuevo en unos segundos.'
      );
    }
    if (
      err instanceof Error &&
      /pattern|unexpected token|json/i.test(err.message)
    ) {
      throw new Error(fallbackError);
    }
    throw err;
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}
