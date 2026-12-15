export function isSameOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const requestUrl = new URL(request.url);
    const originUrl = new URL(origin);
    const host = request.headers.get("host") ?? requestUrl.host;
    return originUrl.host === host && originUrl.protocol === requestUrl.protocol;
  } catch {
    return false;
  }
}
