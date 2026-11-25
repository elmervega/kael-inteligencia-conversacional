import { NextResponse } from "next/server";
import { checkRateLimitRedis } from "@/lib/rateLimitRedis";
import { promptAgrivi, tokenAgriviValido } from "@/lib/agrivi-integracion";

// Endpoint servidor-a-servidor para Agrivi. Autenticado con KAEL_AGRIVI_TOKEN
// (no usa sesión NextAuth). Recibe { message, history, contexto }.

const MAX_MENSAJE = 2000;
const MAX_CONTEXTO = 20_000; // caracteres del JSON de contexto

export async function POST(req: Request) {
  try {
    const auth = req.headers.get("authorization") ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!tokenAgriviValido(token, process.env.KAEL_AGRIVI_TOKEN)) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { allowed } = await checkRateLimitRedis("agrivi-chat", 60, 3_600_000);
    if (!allowed) {
      return NextResponse.json({ error: "Límite de mensajes alcanzado. Intenta más tarde." }, { status: 429 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      message?: unknown;
      history?: unknown;
      contexto?: unknown;
    };
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > MAX_MENSAJE) {
      return NextResponse.json({ error: "Mensaje inválido" }, { status: 400 });
    }
    const contextoJson = JSON.stringify(body.contexto ?? null);
    if (!body.contexto || typeof body.contexto !== "object" || contextoJson.length > MAX_CONTEXTO) {
      return NextResponse.json({ error: "Contexto inválido" }, { status: 400 });
    }
    const history = (Array.isArray(body.history) ? body.history : [])
      .filter(
        (m): m is { role: "user" | "assistant"; content: string } =>
          !!m &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.length <= MAX_MENSAJE * 2,
      )
      .slice(-10);

    const openaiApiKey = process.env.OPENAI_API_KEY;
    if (!openaiApiKey) {
      console.error("OPENAI_API_KEY not configured");
      return NextResponse.json({ error: "Servicio no disponible" }, { status: 503 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${openaiApiKey}` },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          max_tokens: 1024,
          messages: [
            { role: "system", content: promptAgrivi(contextoJson) },
            ...history,
            { role: "user", content: message },
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        console.error(`[Agrivi chat] OpenAI error ${res.status}`);
        return NextResponse.json(
          { error: res.status === 429 ? "Servicio saturado. Intenta en unos segundos." : "Error al procesar tu mensaje" },
          { status: res.status === 429 ? 503 : 502 },
        );
      }
      const data = await res.json();
      const respuesta = data.choices?.[0]?.message?.content;
      if (!respuesta) {
        return NextResponse.json({ error: "Respuesta inesperada del servicio" }, { status: 502 });
      }
      return NextResponse.json({ success: true, response: respuesta });
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof Error && err.name === "AbortError") {
        return NextResponse.json({ error: "La respuesta tardó demasiado. Intenta de nuevo." }, { status: 504 });
      }
      throw err;
    }
  } catch (error) {
    console.error("[Agrivi chat] error inesperado:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
