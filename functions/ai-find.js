// AI 找包裝（測試版）— 蛋糕盒。看圖 → 比對烘焙蛋糕目錄 → 回最接近的幾款。
// Cloudflare Pages Function，同源 /ai-find。需要 Pages 專案環境變數 OPENAI_API_KEY。

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const json = (obj, status = 200) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { "Content-Type": "application/json", ...CORS },
    });

  try {
    if (!env.OPENAI_API_KEY) {
      return json({ error: "no_key", message: "後端還沒設定 OPENAI_API_KEY（請在官網 Pages 專案的環境變數加上它）。" }, 503);
    }

    const body = await request.json().catch(() => ({}));
    let image = body.image || "";
    if (!image) return json({ error: "no_image", message: "沒有收到圖片。" }, 400);
    // 接受 dataURL 或純 base64；統一成 dataURL
    if (!image.startsWith("data:")) image = "data:image/jpeg;base64," + image;

    // 載入蛋糕盒目錄（同源靜態檔）
    const catUrl = new URL("/bakery-catalog.json", request.url).toString();
    const cat = await fetch(catUrl).then((r) => (r.ok ? r.json() : [])).catch(() => []);
    if (!cat.length) return json({ error: "no_catalog", message: "目錄讀取失敗。" }, 500);

    const list = cat
      .map((p) => `${p.id} | ${p.title} | ${p.spec || "-"} | 內徑 ${(p.inner || []).join("x") || "-"} mm`)
      .join("\n");

    const sys =
      "你是薪鼎包裝的選品助手。客人會上傳一張他想要的『蛋糕盒 / 烘焙盒』照片。" +
      "請只從下面這份『薪鼎蛋糕盒目錄』裡，挑出最接近的 3～5 款（依盒型、開窗與否、手提與否、尺寸、用途判斷），由最接近排到次接近。" +
      "只回 JSON，格式：{\"ids\":[\"id1\",\"id2\",...],\"note\":\"一句話說明你依據什麼挑的\"}。" +
      "ids 必須是目錄裡實際存在的 id。若照片看起來完全不是蛋糕盒/烘焙盒，ids 回空陣列、note 說明。\n\n" +
      "=== 薪鼎蛋糕盒目錄（id | 品名 | 規格 | 內徑）===\n" + list;

    const payload = {
      model: "gpt-4o",
      temperature: 0.2,
      max_tokens: 400,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: sys },
        {
          role: "user",
          content: [
            { type: "text", text: "這是客人想找的盒子照片，請挑最接近的款式。" },
            { type: "image_url", image_url: { url: image, detail: "low" } },
          ],
        },
      ],
    };

    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const t = await resp.text();
      return json({ error: "openai_error", status: resp.status, message: t.slice(0, 300) }, 502);
    }
    const data = await resp.json();
    let parsed = {};
    try { parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}"); } catch (e) { parsed = {}; }
    const ids = Array.isArray(parsed.ids) ? parsed.ids.map(String) : [];

    const byId = Object.fromEntries(cat.map((p) => [String(p.id), p]));
    const matches = ids
      .map((id) => byId[id])
      .filter(Boolean)
      .slice(0, 5)
      .map((p) => ({ id: p.id, title: p.title, spec: p.spec, url: p.url, img: p.img }));

    return json({ matches, note: parsed.note || "", count: matches.length });
  } catch (err) {
    return json({ error: "server_error", message: String(err).slice(0, 300) }, 500);
  }
}
