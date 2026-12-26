export async function onRequest({ request, env }) {
  if (!env.RENDER_API_ORIGIN || !env.API_PROXY_SECRET) {
    return Response.json({ error: "AeroFarm’s API is not configured yet." }, { status: 503 });
  }

  const url = new URL(request.url);
  const target = new URL(env.RENDER_API_ORIGIN);
  target.pathname = url.pathname;
  target.search = url.search;
  try {
    const upstream = new Request(target, request);
    upstream.headers.set("x-aerofarm-proxy", env.API_PROXY_SECRET);
    upstream.headers.set("x-aerofarm-client-ip", request.headers.get("CF-Connecting-IP") || "127.0.0.1");
    const response = await fetch(upstream, { redirect: "manual" });
    const result = new Response(response.body, response);
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  } catch {
    return Response.json({ error: "The AeroFarm API could not be reached. Please try again." }, { status: 502 });
  }
}
