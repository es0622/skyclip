export async function parseJsonResponse<T = Record<string, unknown>>(
  res: Response
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  const trimmed = text.trim();

  if (
    !contentType.toLowerCase().includes('application/json') &&
    !trimmed.startsWith('{') &&
    !trimmed.startsWith('[')
  ) {
    throw new Error('Server took too long. Please try again.');
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Server took too long. Please try again.');
  }
}
