/** Runs a handler and answers in JSON. Errors are logged by kind only, never with personal details. */
export async function answer(
  name: string,
  handler: () => Promise<{ status: number; body: Record<string, unknown> }>,
): Promise<Response> {
  try {
    const { status, body } = await handler();
    return Response.json(body, { status });
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    console.error(`${name} failed`, typeof code === 'string' ? code : 'unexpected');
    return Response.json({ error: 'Something went wrong. Try again' }, { status: 500 });
  }
}

/** Null when the body is not JSON, or far too long. */
export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 5_000) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
