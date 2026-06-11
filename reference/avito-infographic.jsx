import React, { useState, useRef, useEffect, useCallback } from "react";

// ── Палитра «цех»: сталь, графит, сигнальный оранжевый ──
const C = {
  base: "#16181A", panel: "#1F2225", panel2: "#25282C",
  line: "#34393F", lineSoft: "#2A2E33",
  ink: "#E9E7E2", mute: "#8B9197",
  steel: "#5B6C7A", warn: "#E0B341",
};

const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600&display=swap";

const ACCENTS = ["#F97316", "#E0B341", "#3E9B57", "#3F7AE0", "#C8453C"];

// ── 7 слайдов воронки ──
const SLIDE_DEFS = [
  { id: "main",     n: 1, name: "Главное фото",   hint: "Чистое фото + цена" },
  { id: "benefits", n: 2, name: "Преимущества",   hint: "4 ключевых плюса" },
  { id: "specs",    n: 3, name: "Характеристики", hint: "Тех. параметры" },
  { id: "sizes",    n: 4, name: "Размеры",        hint: "Варианты исполнения" },
  { id: "prod",     n: 5, name: "Производство",   hint: "Свой цех — доверие" },
  { id: "delivery", n: 6, name: "Доставка",       hint: "Доставка и оплата" },
  { id: "cta",      n: 7, name: "Призыв",         hint: "Напишите в сообщения" },
];

const emptyContent = () => ({
  title: "", subtitle: "", price: "",
  benefits: ["", "", "", ""],
  specs: [["", ""], ["", ""], ["", ""]],
  sizes: ["", "", ""],
  prodFacts: ["", "", ""],
  delivery: ["", "", ""],
  ctaTitle: "", ctaSub: "",
});

export default function App() {
  const [photos, setPhotos] = useState({});      // slideId -> {src, el}
  const [mainPhoto, setMainPhoto] = useState(null); // {src, el, b64, mime}
  const [active, setActive] = useState("main");
  const [context, setContext] = useState("");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [showBrand, setShowBrand] = useState(true);
  const [brand, setBrand] = useState("ЛЕМ-СТИЛЬ");
  const [c, setC] = useState(emptyContent());
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [fontsReady, setFontsReady] = useState(false);

  const canvasRef = useRef(null);
  const fileMainRef = useRef(null);
  const fileSlideRef = useRef(null);

  useEffect(() => {
    if (!document.querySelector(`link[href="${FONT_LINK}"]`)) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = FONT_LINK;
      document.head.appendChild(l);
    }
    const want = ['700 64px Oswald','600 40px Oswald','500 28px Oswald','400 22px "IBM Plex Mono"','500 24px "IBM Plex Mono"'];
    Promise.all(want.map((f) => document.fonts.load(f)))
      .then(() => document.fonts.ready).then(() => setFontsReady(true))
      .catch(() => setFontsReady(true));
  }, []);

  const readFile = (file, cb) => {
    if (!file || !file.type.startsWith("image/")) { setError("Нужен файл изображения (JPG или PNG)."); return; }
    setError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target.result;
      const el = new Image();
      el.onload = () => cb({ src, el, b64: src.split(",")[1], mime: file.type });
      el.src = src;
    };
    reader.readAsDataURL(file);
  };

  const setSlidePhoto = (file) => readFile(file, (p) => setPhotos((ph) => ({ ...ph, [active]: p })));
  const setMain = (file) => readFile(file, (p) => setMainPhoto(p));

  const photoFor = (slideId) => photos[slideId] || mainPhoto;

  // ── анализ: Claude пишет тексты для всех 7 слайдов ──
  const analyze = async () => {
    if (!mainPhoto) { setError("Сначала загрузите главное фото изделия."); return; }
    setLoading(true); setError("");
    const prompt = `Ты — копирайтер объявлений Авито для производителя металлоизделий и мебели (лазерная резка, сварка, гибка, покраска, ЧПУ, собственный цех).
Проанализируй фото изделия и контекст продавца. Составь тексты для воронки из 7 фото-слайдов галереи Авито.
Правила: честно, без выдуманных характеристик, коротко, без телефонов/контактов, без агрессивных плашек.
Контекст продавца: "${context || "не указан"}".

Верни СТРОГО JSON без markdown, на русском:
{
 "title": "название изделия, до 26 символов",
 "subtitle": "материал/назначение, до 32 символов",
 "price": "строка 'от N ₽' или '' если оценить нельзя",
 "benefits": ["4 преимущества, каждое до 26 символов"],
 "specs": [["Параметр","Значение"], "3-5 пар, значения короткие"],
 "sizes": ["3 варианта размеров или исполнений, до 30 символов каждый; если неизвестно — типовые для такого изделия с пометкой 'под заказ'"],
 "prodFacts": ["3 факта о производстве, до 30 символов: напр. лазерная резка, сварка, порошковая покраска"],
 "delivery": ["3 пункта про доставку/оплату, до 32 символов: напр. 'Доставка по РФ (ТК)', 'Самовывоз из цеха', 'Оплата при получении'"],
 "ctaTitle": "призыв до 30 символов, напр. 'Изготовим под ваш размер'",
 "ctaSub": "вторая строка до 40 символов, напр. 'Напишите нам в сообщениях Авито'"
}`;
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: [
            { type: "image", source: { type: "base64", media_type: mainPhoto.mime, data: mainPhoto.b64 } },
            { type: "text", text: prompt },
          ]}],
        }),
      });
      const data = await res.json();
      const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text)
        .join("\n").replace(/```json|```/g, "").trim();
      const p = JSON.parse(text);
      setC({
        title: p.title || "", subtitle: p.subtitle || "", price: p.price || "",
        benefits: (p.benefits || []).slice(0, 4).concat(["","","",""]).slice(0,4),
        specs: (p.specs || []).filter((s) => Array.isArray(s)).slice(0, 5),
        sizes: (p.sizes || []).slice(0, 3).concat(["","",""]).slice(0,3),
        prodFacts: (p.prodFacts || []).slice(0, 3).concat(["","",""]).slice(0,3),
        delivery: (p.delivery || []).slice(0, 3).concat(["","",""]).slice(0,3),
        ctaTitle: p.ctaTitle || "", ctaSub: p.ctaSub || "",
      });
    } catch {
      setError("Не удалось разобрать ответ. Попробуйте ещё раз или впишите тексты вручную.");
    } finally { setLoading(false); }
  };

  // ── рендер одного слайда на произвольный canvas ──
  const renderSlide = useCallback((canvas, slideId) => {
    const W = 1200, H = 900;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const photo = photoFor(slideId);

    ctx.fillStyle = "#0E0F11"; ctx.fillRect(0, 0, W, H);

    if (photo?.el) {
      const ir = photo.el.width / photo.el.height, cr = W / H;
      let dw, dh, dx, dy;
      if (ir > cr) { dh = H; dw = H * ir; dx = (W - dw) / 2; dy = 0; }
      else { dw = W; dh = W / ir; dx = 0; dy = (H - dh) / 2; }
      ctx.drawImage(photo.el, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = "#1A1C1E"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.mute; ctx.font = '400 26px "IBM Plex Mono"'; ctx.textAlign = "center";
      ctx.fillText("Загрузите фото", W / 2, H / 2); ctx.textAlign = "left";
    }

    const rr = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };
    const wrap = (text, x, y, maxW, lh, font, color) => {
      ctx.font = font; ctx.fillStyle = color;
      const words = String(text).split(" ");
      let line = "", yy = y;
      for (const w of words) {
        const t = line ? line + " " + w : w;
        if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; }
        else line = t;
      }
      ctx.fillText(line, x, yy);
      return yy + lh;
    };
    const scrim = (from = 0.35) => {
      const g = ctx.createLinearGradient(0, H * from, 0, H);
      g.addColorStop(0, "rgba(14,15,17,0)");
      g.addColorStop(0.55, "rgba(14,15,17,0.72)");
      g.addColorStop(1, "rgba(14,15,17,0.94)");
      ctx.fillStyle = g; ctx.fillRect(0, H * from, W, H * (1 - from));
    };
    const drawPrice = () => {
      if (!c.price) return;
      ctx.font = '600 38px Oswald';
      const tw = ctx.measureText(c.price).width;
      rr(48, 48, tw + 56, 70, 8); ctx.fillStyle = accent; ctx.fill();
      ctx.fillStyle = "#0E0F11"; ctx.textBaseline = "middle";
      ctx.fillText(c.price, 76, 48 + 37);
      ctx.textBaseline = "alphabetic";
    };
    const drawBrand = () => {
      if (!showBrand || !brand) return;
      ctx.font = '500 24px "IBM Plex Mono"';
      const tw = ctx.measureText(brand).width;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      rr(W - tw - 72, H - 78, tw + 40, 50, 6); ctx.fill();
      ctx.fillStyle = C.ink; ctx.fillText(brand, W - tw - 52, H - 45);
    };
    const tick = (x, y) => { ctx.fillStyle = accent; rr(x, y - 18, 16, 16, 3); ctx.fill(); };
    const sectionHeader = (label) => {
      scrim(0.3);
      ctx.fillStyle = accent; ctx.fillRect(56, H - 360, 8, 56);
      ctx.font = '700 48px Oswald'; ctx.fillStyle = C.ink;
      ctx.fillText(label, 84, H - 316);
    };
    const listRows = (items, startY) => {
      items.filter(Boolean).forEach((b, i) => {
        const y = startY + i * 62;
        tick(84, y);
        ctx.font = '500 30px Oswald'; ctx.fillStyle = C.ink;
        ctx.fillText(b, 116, y);
      });
    };

    // номер слайда (фирменная деталь — маркировка как на чертеже)
    const slideNum = SLIDE_DEFS.find((s) => s.id === slideId)?.n || 1;
    const drawNum = () => {
      ctx.font = '500 22px "IBM Plex Mono"';
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillText(`${slideNum} / 7`, W - 110, 70);
    };

    if (slideId === "main") {
      if (c.title) {
        scrim(0.62);
        ctx.fillStyle = accent; ctx.fillRect(56, H - 178, 8, 52);
        wrap(c.title, 84, H - 136, W - 160, 50, '700 52px Oswald', C.ink);
        if (c.subtitle) {
          ctx.font = '400 24px "IBM Plex Mono"'; ctx.fillStyle = C.mute;
          ctx.fillText(c.subtitle.toUpperCase(), 84, H - 78);
        }
      }
      drawPrice(); drawBrand();
    }

    if (slideId === "benefits") {
      scrim(0.32);
      ctx.fillStyle = accent; ctx.fillRect(56, H - 330, 8, 64);
      let y = H - 282;
      y = wrap(c.title || "Преимущества", 84, y, W - 140, 50, '700 52px Oswald', C.ink);
      const list = c.benefits.filter(Boolean);
      const colX = [84, 624];
      (list.length ? list : ["—"]).slice(0, 4).forEach((b, i) => {
        const x = colX[i % 2], row = y + 18 + Math.floor(i / 2) * 58;
        tick(x, row);
        ctx.font = '500 28px Oswald'; ctx.fillStyle = C.ink;
        ctx.fillText(b, x + 28, row);
      });
      drawBrand();
    }

    if (slideId === "specs") {
      const pw = 440;
      ctx.fillStyle = "rgba(14,15,17,0.86)"; ctx.fillRect(W - pw, 0, pw, H);
      ctx.fillStyle = accent; ctx.fillRect(W - pw, 0, 6, H);
      let y = 96;
      y = wrap(c.title || "Характеристики", W - pw + 44, y, pw - 80, 44, '700 42px Oswald', C.ink);
      if (c.subtitle) {
        y = wrap(c.subtitle.toUpperCase(), W - pw + 44, y - 6, pw - 80, 28, '400 22px "IBM Plex Mono"', C.mute);
      }
      y += 16;
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath(); ctx.moveTo(W - pw + 44, y); ctx.lineTo(W - 44, y); ctx.stroke();
      y += 46;
      const sp = c.specs.filter((r) => r[0] || r[1]);
      (sp.length ? sp : [["Параметр", "—"]]).slice(0, 5).forEach(([k, v]) => {
        ctx.font = '400 22px "IBM Plex Mono"'; ctx.fillStyle = C.mute;
        ctx.fillText(String(k).toUpperCase(), W - pw + 44, y);
        ctx.font = '600 26px Oswald'; ctx.fillStyle = C.ink; ctx.textAlign = "right";
        ctx.fillText(String(v), W - 44, y); ctx.textAlign = "left";
        y += 56;
      });
      drawBrand();
    }

    if (slideId === "sizes") {
      sectionHeader("Размеры и варианты");
      listRows(c.sizes, H - 250);
      ctx.font = '400 22px "IBM Plex Mono"'; ctx.fillStyle = C.mute;
      ctx.fillText("ИЗГОТОВИМ ПОД ВАШ РАЗМЕР", 84, H - 60);
      drawBrand();
    }

    if (slideId === "prod") {
      sectionHeader("Собственное производство");
      listRows(c.prodFacts, H - 250);
      drawBrand();
    }

    if (slideId === "delivery") {
      sectionHeader("Доставка и оплата");
      listRows(c.delivery, H - 250);
      drawBrand();
    }

    if (slideId === "cta") {
      // затемнение всего кадра — финальный слайд
      ctx.fillStyle = "rgba(14,15,17,0.62)"; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.fillStyle = accent; ctx.fillRect(W / 2 - 40, H / 2 - 150, 80, 8);
      wrap(c.ctaTitle || "Изготовим под заказ", W / 2 - 440, H / 2 - 60, 880, 70, '700 64px Oswald', C.ink);
      // wrap использует textAlign=center с координатой центра
      ctx.font = '400 28px "IBM Plex Mono"'; ctx.fillStyle = C.mute;
      ctx.fillText((c.ctaSub || "Напишите нам в сообщениях Авито").toUpperCase(), W / 2, H / 2 + 40);
      if (c.price) {
        ctx.font = '600 40px Oswald'; ctx.fillStyle = accent;
        ctx.fillText(c.price, W / 2, H / 2 + 130);
      }
      ctx.textAlign = "left";
      drawBrand();
    }

    drawNum();

    // регистрационные уголки
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2;
    const m = 24, s = 26;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * s); ctx.lineTo(x, y); ctx.lineTo(x + sx * s, y);
      ctx.stroke();
    });
  }, [photos, mainPhoto, c, accent, showBrand, brand, fontsReady]);

  // превью активного слайда
  useEffect(() => {
    if (canvasRef.current) renderSlide(canvasRef.current, active);
  }, [renderSlide, active]);

  const downloadCanvas = (canvas, name) =>
    new Promise((resolve) => {
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = name; a.click();
        URL.revokeObjectURL(url);
        resolve();
      }, "image/png");
    });

  const exportOne = async () => {
    const off = document.createElement("canvas");
    renderSlide(off, active);
    const n = SLIDE_DEFS.find((s) => s.id === active)?.n;
    await downloadCanvas(off, `avito-${String(n).padStart(2, "0")}-${active}.png`);
  };

  const exportAll = async () => {
    setExporting(true);
    for (const s of SLIDE_DEFS) {
      const off = document.createElement("canvas");
      renderSlide(off, s.id);
      await downloadCanvas(off, `avito-${String(s.n).padStart(2, "0")}-${s.id}.png`);
      await new Promise((r) => setTimeout(r, 400)); // чтобы браузер не глотал загрузки
    }
    setExporting(false);
  };

  const updArr = (key, i, val) =>
    setC((prev) => ({ ...prev, [key]: prev[key].map((x, j) => (j === i ? val : x)) }));
  const updSpec = (i, k, val) =>
    setC((prev) => ({ ...prev, specs: prev.specs.map((row, j) => (j === i ? (k === 0 ? [val, row[1]] : [row[0], val]) : row)) }));

  // ── стили ──
  const label = { fontFamily: '"IBM Plex Mono", monospace', fontSize: 11, letterSpacing: 1.5, color: C.mute, textTransform: "uppercase", display: "block", marginBottom: 8 };
  const inp = { width: "100%", background: C.base, border: `1px solid ${C.line}`, borderRadius: 6, color: C.ink, padding: "10px 12px", fontFamily: "Inter, sans-serif", fontSize: 14, outline: "none", boxSizing: "border-box" };
  const btn = (active2) => ({ background: active2 ? accent : C.line, color: active2 ? "#0E0F11" : C.mute, border: "none", borderRadius: 7, padding: "12px", fontWeight: 600, fontFamily: "Oswald, sans-serif", fontSize: 15, letterSpacing: 0.5, cursor: active2 ? "pointer" : "default", textTransform: "uppercase" });

  const slideDef = SLIDE_DEFS.find((s) => s.id === active);
  const hasOwnPhoto = !!photos[active];

  return (
    <div style={{ minHeight: "100vh", background: C.base, color: C.ink, fontFamily: "Inter, sans-serif",
      backgroundImage: `linear-gradient(${C.lineSoft} 1px, transparent 1px), linear-gradient(90deg, ${C.lineSoft} 1px, transparent 1px)`,
      backgroundSize: "44px 44px" }}>
      <div style={{ maxWidth: 1320, margin: "0 auto", padding: "28px 20px 64px" }}>

        <header style={{ display: "flex", alignItems: "baseline", gap: 16, flexWrap: "wrap", marginBottom: 20, paddingBottom: 18, borderBottom: `1px solid ${C.line}` }}>
          <div style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: 11, letterSpacing: 2, color: accent }}>ЛЕМ-СТИЛЬ · ЦЕХ</div>
          <h1 style={{ fontFamily: "Oswald, sans-serif", fontWeight: 700, fontSize: 30, margin: 0, letterSpacing: 0.5 }}>
            Воронка Авито — 7 фото
          </h1>
          <div style={{ marginLeft: "auto", fontFamily: '"IBM Plex Mono", monospace', fontSize: 11, color: C.mute }}>
            4:3 · 1200×900 · PNG
          </div>
        </header>

        {/* лента слайдов */}
        <div style={{ display: "flex", gap: 8, marginBottom: 20, overflowX: "auto", paddingBottom: 4 }}>
          {SLIDE_DEFS.map((s) => (
            <button key={s.id} onClick={() => setActive(s.id)}
              style={{ minWidth: 132, textAlign: "left", background: active === s.id ? C.panel2 : C.panel,
                border: `1px solid ${active === s.id ? accent : C.line}`, borderRadius: 8, padding: "10px 12px",
                cursor: "pointer", color: C.ink, flexShrink: 0 }}>
              <div style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: 10, color: active === s.id ? accent : C.mute }}>
                {s.n} / 7 {photos[s.id] ? "· своё фото" : ""}
              </div>
              <div style={{ fontFamily: "Oswald, sans-serif", fontSize: 15, fontWeight: 600, marginTop: 2 }}>{s.name}</div>
            </button>
          ))}
        </div>

        <div className="ai-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 380px) 1fr", gap: 24, alignItems: "start" }}>

          {/* левая колонка */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>

            <section style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
              <span style={label}>01 · Главное фото изделия</span>
              <div onClick={() => fileMainRef.current?.click()}
                onDrop={(e) => { e.preventDefault(); setMain(e.dataTransfer.files?.[0]); }}
                onDragOver={(e) => e.preventDefault()}
                style={{ border: `1.5px dashed ${mainPhoto ? C.line : C.steel}`, borderRadius: 8, padding: mainPhoto ? 8 : 24, textAlign: "center", cursor: "pointer", background: C.base }}>
                {mainPhoto ? <img src={mainPhoto.src} alt="" style={{ width: "100%", borderRadius: 5, display: "block" }} />
                  : <div style={{ color: C.mute, fontSize: 13 }}>Перетащите фото<br /><span style={{ fontSize: 11 }}>используется на всех слайдах по умолчанию</span></div>}
              </div>
              <input ref={fileMainRef} type="file" accept="image/*" hidden onChange={(e) => setMain(e.target.files?.[0])} />
            </section>

            <section style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
              <span style={label}>02 · Что это за изделие</span>
              <textarea value={context} onChange={(e) => setContext(e.target.value)}
                placeholder="Напр.: мангал из стали 3 мм, лазерная резка, гибка, цена от 4500 ₽, доставка ТК по РФ"
                rows={3} style={{ ...inp, resize: "vertical", marginBottom: 12 }} />
              <button onClick={analyze} disabled={loading || !mainPhoto} style={{ ...btn(!loading && mainPhoto), width: "100%" }}>
                {loading ? "Анализирую…" : "Тексты на все 7 слайдов"}
              </button>
              {error && <div style={{ color: C.warn, fontSize: 12, marginTop: 10, fontFamily: '"IBM Plex Mono", monospace' }}>{error}</div>}
            </section>

            <section style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
              <span style={label}>03 · Фото для слайда «{slideDef?.name}»</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => fileSlideRef.current?.click()}
                  style={{ flex: 1, background: C.base, border: `1px solid ${C.line}`, color: C.ink, borderRadius: 7, padding: "10px", cursor: "pointer", fontSize: 13 }}>
                  {hasOwnPhoto ? "Заменить фото" : "Своё фото для этого слайда"}
                </button>
                {hasOwnPhoto && (
                  <button onClick={() => setPhotos((ph) => { const n = { ...ph }; delete n[active]; return n; })}
                    style={{ background: C.base, border: `1px solid ${C.line}`, color: C.mute, borderRadius: 7, padding: "10px 14px", cursor: "pointer", fontSize: 13 }}>
                    ✕
                  </button>
                )}
              </div>
              <input ref={fileSlideRef} type="file" accept="image/*" hidden onChange={(e) => setSlidePhoto(e.target.files?.[0])} />
              <div style={{ fontSize: 11, color: C.mute, marginTop: 8, fontFamily: '"IBM Plex Mono", monospace' }}>
                {hasOwnPhoto ? "На этом слайде — своё фото." : "Сейчас используется главное фото."}
              </div>
            </section>

            <section style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
              <span style={label}>04 · Оформление</span>
              <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                {ACCENTS.map((a) => (
                  <button key={a} onClick={() => setAccent(a)}
                    style={{ width: 30, height: 30, borderRadius: 6, background: a, border: accent === a ? `2px solid ${C.ink}` : "2px solid transparent", cursor: "pointer" }} />
                ))}
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer", marginBottom: 10 }}>
                <input type="checkbox" checked={showBrand} onChange={(e) => setShowBrand(e.target.checked)} />
                Бренд на фото
              </label>
              {showBrand && <input value={brand} onChange={(e) => setBrand(e.target.value)} style={inp} />}
              <div style={{ fontSize: 11, color: C.mute, marginTop: 8, fontFamily: '"IBM Plex Mono", monospace', lineHeight: 1.5 }}>
                ⚠ Без телефонов и контактов на фото — Авито банит.
              </div>
            </section>
          </div>

          {/* правая колонка */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: "hidden", background: "#0E0F11" }}>
              <canvas ref={canvasRef} style={{ width: "100%", display: "block" }} />
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button onClick={exportOne} disabled={!mainPhoto}
                style={{ ...btn(!!mainPhoto), flex: 1, minWidth: 180, background: mainPhoto ? C.ink : C.line, color: mainPhoto ? C.base : C.mute }}>
                ↓ Этот слайд
              </button>
              <button onClick={exportAll} disabled={!mainPhoto || exporting}
                style={{ ...btn(!!mainPhoto && !exporting), flex: 2, minWidth: 220 }}>
                {exporting ? "Выгружаю…" : "↓ Все 7 слайдов PNG"}
              </button>
            </div>

            {/* правка текста активного слайда */}
            <section style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
              <span style={label}>Тексты — слайд {slideDef?.n}: {slideDef?.name}</span>

              {(active === "main" || active === "benefits" || active === "specs") && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 4 }}>
                  <div>
                    <span style={{ ...label, fontSize: 10 }}>Заголовок</span>
                    <input value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} style={inp} />
                  </div>
                  <div>
                    <span style={{ ...label, fontSize: 10 }}>Цена</span>
                    <input value={c.price} onChange={(e) => setC({ ...c, price: e.target.value })} style={inp} placeholder="от 0 ₽" />
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <span style={{ ...label, fontSize: 10 }}>Подзаголовок / материал</span>
                    <input value={c.subtitle} onChange={(e) => setC({ ...c, subtitle: e.target.value })} style={inp} />
                  </div>
                </div>
              )}

              {active === "benefits" && (
                <div style={{ marginTop: 10 }}>
                  <span style={{ ...label, fontSize: 10 }}>Преимущества</span>
                  {[0, 1, 2, 3].map((i) => (
                    <input key={i} value={c.benefits[i] || ""} onChange={(e) => updArr("benefits", i, e.target.value)}
                      style={{ ...inp, marginBottom: 8 }} placeholder={`Преимущество ${i + 1}`} />
                  ))}
                </div>
              )}

              {active === "specs" && (
                <div style={{ marginTop: 10 }}>
                  <span style={{ ...label, fontSize: 10 }}>Характеристики</span>
                  {(c.specs.length ? c.specs : [["", ""]]).map((row, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                      <input value={row[0]} onChange={(e) => updSpec(i, 0, e.target.value)} style={{ ...inp, flex: 1 }} placeholder="Параметр" />
                      <input value={row[1]} onChange={(e) => updSpec(i, 1, e.target.value)} style={{ ...inp, flex: 1 }} placeholder="Значение" />
                    </div>
                  ))}
                  {c.specs.length < 5 && (
                    <button onClick={() => setC({ ...c, specs: [...c.specs, ["", ""]] })}
                      style={{ background: "transparent", border: `1px dashed ${C.line}`, color: C.mute, borderRadius: 6, padding: "8px", width: "100%", cursor: "pointer", fontSize: 13 }}>
                      + строка
                    </button>
                  )}
                </div>
              )}

              {active === "sizes" && (
                <div>
                  <span style={{ ...label, fontSize: 10 }}>Размеры / варианты исполнения</span>
                  {[0, 1, 2].map((i) => (
                    <input key={i} value={c.sizes[i] || ""} onChange={(e) => updArr("sizes", i, e.target.value)}
                      style={{ ...inp, marginBottom: 8 }} placeholder={`Вариант ${i + 1}`} />
                  ))}
                </div>
              )}

              {active === "prod" && (
                <div>
                  <span style={{ ...label, fontSize: 10 }}>Факты о производстве</span>
                  {[0, 1, 2].map((i) => (
                    <input key={i} value={c.prodFacts[i] || ""} onChange={(e) => updArr("prodFacts", i, e.target.value)}
                      style={{ ...inp, marginBottom: 8 }} placeholder={["Лазерная резка металла", "Сварка и гибка", "Порошковая покраска"][i]} />
                  ))}
                </div>
              )}

              {active === "delivery" && (
                <div>
                  <span style={{ ...label, fontSize: 10 }}>Доставка и оплата</span>
                  {[0, 1, 2].map((i) => (
                    <input key={i} value={c.delivery[i] || ""} onChange={(e) => updArr("delivery", i, e.target.value)}
                      style={{ ...inp, marginBottom: 8 }} placeholder={["Доставка по РФ (ТК)", "Самовывоз из цеха", "Оплата при получении"][i]} />
                  ))}
                </div>
              )}

              {active === "cta" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10 }}>
                  <div>
                    <span style={{ ...label, fontSize: 10 }}>Призыв</span>
                    <input value={c.ctaTitle} onChange={(e) => setC({ ...c, ctaTitle: e.target.value })} style={inp} placeholder="Изготовим под ваш размер" />
                  </div>
                  <div>
                    <span style={{ ...label, fontSize: 10 }}>Вторая строка</span>
                    <input value={c.ctaSub} onChange={(e) => setC({ ...c, ctaSub: e.target.value })} style={inp} placeholder="Напишите нам в сообщениях Авито" />
                  </div>
                  <div>
                    <span style={{ ...label, fontSize: 10 }}>Цена</span>
                    <input value={c.price} onChange={(e) => setC({ ...c, price: e.target.value })} style={inp} placeholder="от 0 ₽" />
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 880px) { .ai-grid { grid-template-columns: 1fr !important; } }
        ::placeholder { color: ${C.steel}; }
      `}</style>
    </div>
  );
}
