import { preflight, handleError, json, PublicError } from "../_shared/http.ts";
import { requireUser } from "../_shared/supabase.ts";

/**
 * Proxies DSA Tracker Practice Arena submissions to Wandbox so the Edge
 * deployment path matches the Python `/api/execute` endpoint.
 */
Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    await requireUser(req);

    const body = await req.json().catch(() => ({}));
    const compiler = typeof body.compiler === "string" ? body.compiler.trim() : "";
    const code = typeof body.code === "string" ? body.code : "";
    const stdin = typeof body.stdin === "string" ? body.stdin : "";

    if (!compiler) throw new PublicError("Missing compiler identifier.", 400, "missing_compiler");
    if (!code.trim()) throw new PublicError("Submitted code is empty.", 400, "missing_code");
    if (code.length > 20000) throw new PublicError("Code exceeds maximum length.", 400, "code_too_large");

    const response = await fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        compiler,
        code,
        stdin,
        save: false,
      }),
    });

    if (!response.ok) {
      throw new PublicError(
        `Remote code runner returned status ${response.status}.`,
        502,
        "wandbox_error",
      );
    }

    const result = await response.json();
    return json(result);
  } catch (error) {
    return handleError(error);
  }
});
