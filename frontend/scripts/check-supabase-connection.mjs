import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const envPath = resolve(dirname(fileURLToPath(import.meta.url)), "../../.env");
const tableName = "demographics_timeseries";

function parseEnv(contents) {
  return Object.fromEntries(
    contents.split(/\r?\n/).flatMap((line) => {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) return [];

      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      } else {
        value = value.replace(/\s+#.*$/, "").trim();
      }

      return [[match[1], value]];
    }),
  );
}

function report(status, step, detail = "") {
  console.log(`${status} ${step}${detail ? ` — ${detail}` : ""}`);
}

function errorCategory(error) {
  const status = error?.status;
  if (status === 401) return "authentication rejected (HTTP 401)";
  if (status === 403) return "permission denied (HTTP 403)";
  if (status === 404) return "table or API route not found (HTTP 404)";
  if (status >= 500) return `Supabase service error (HTTP ${status})`;
  if (status) return `HTTP ${status}`;

  const code = error?.cause?.code;
  if (["ENOTFOUND", "ECONNRESET", "ETIMEDOUT", "ECONNREFUSED", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"].includes(code)) {
    return `network/TLS error (${code})`;
  }
  return "request failed before an HTTP response";
}

let envContents;
try {
  envContents = await readFile(envPath, "utf8");
  report("PASS", "project .env exists and is readable");
} catch {
  report("FAIL", "project .env exists and is readable");
  process.exitCode = 1;
}

if (envContents !== undefined) {
  const env = parseEnv(envContents);
  const url = env.SUPABASE_URL;
  const secretKey = env.SUPABASE_SECRET_KEY;
  const hasUrl = typeof url === "string" && url.trim().length > 0;
  const hasSecret = typeof secretKey === "string" && secretKey.trim().length > 0;

  report(hasUrl ? "PASS" : "FAIL", "SUPABASE_URL is present and non-empty");
  report(hasSecret ? "PASS" : "FAIL", "SUPABASE_SECRET_KEY is present and non-empty");

  let validUrl = false;
  if (hasUrl) {
    try {
      const parsedUrl = new URL(url);
      validUrl = parsedUrl.protocol === "https:";
    } catch {
      validUrl = false;
    }
  }
  report(validUrl ? "PASS" : "FAIL", "SUPABASE_URL is a valid HTTPS URL");

  if (!hasUrl || !hasSecret || !validUrl) {
    report("FAIL", "Supabase Data API request skipped because configuration is incomplete");
    process.exitCode = 1;
  } else {
    report("SKIP", "Supabase MCP", "no Supabase MCP is connected; table selected from repository migration");
    try {
      const supabase = createClient(url, secretKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
      });
      const { data, error, status } = await supabase
        .from(tableName)
        .select("id")
        .limit(1)
        .abortSignal(AbortSignal.timeout(15000));

      if (error) {
        report("FAIL", `Data API request (${tableName})`, `${errorCategory(error)}${status ? `; HTTP ${status}` : ""}`);
        report("FAIL", "Data API read", "no row data returned");
        process.exitCode = 1;
      } else {
        report("PASS", `Data API request (${tableName})`, `HTTP ${status}`);
        report("PASS", "Data API read", Array.isArray(data) && data.length > 0 ? "at least one row is readable" : "request succeeded; table has no visible row");
      }

      const { count, error: unitsError, status: unitsStatus } = await supabase
        .from("admin_units")
        .select("id", { count: "exact", head: true })
        .abortSignal(AbortSignal.timeout(15000));

      if (unitsError) {
        report("FAIL", "Reference Data API read (admin_units)", `${errorCategory(unitsError)}${unitsStatus ? `; HTTP ${unitsStatus}` : ""}`);
        process.exitCode = 1;
      } else {
        report("PASS", "Reference Data API read (admin_units)", `HTTP ${unitsStatus}; ${count ?? 0} readable rows`);
      }
    } catch (error) {
      report("FAIL", `Data API request (${tableName})`, errorCategory(error));
      report("FAIL", "Data API read", "no row data returned");
      process.exitCode = 1;
    }
  }
}
