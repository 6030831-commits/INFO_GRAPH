"use client";

import { useEffect, useRef, useState } from "react";

let renderCounter = 0;

export default function MermaidDiagram({ source }: { source: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          themeVariables: {
            darkMode: true,
            background: "#16181A",
            primaryColor: "#25282C",
            primaryTextColor: "#E9E7E2",
            primaryBorderColor: "#34393F",
            lineColor: "#5B6C7A",
            secondaryColor: "#1F2225",
            tertiaryColor: "#1F2225",
            fontFamily: "Inter, sans-serif",
          },
        });
        renderCounter += 1;
        const { svg } = await mermaid.render(`info-graph-mmd-${renderCounter}`, source);
        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg;
          setError("");
        }
      } catch {
        if (!cancelled) {
          setError("Не удалось отрисовать диаграмму — проверьте синтаксис mermaid");
          if (containerRef.current) containerRef.current.innerHTML = "";
        }
      }
      // mermaid.render may leave an orphaned temp element behind on parse errors
      document.querySelectorAll('[id^="dinfo-graph-mmd-"]').forEach((el) => el.remove());
    })();

    return () => {
      cancelled = true;
    };
  }, [source]);

  return (
    <div>
      <div ref={containerRef} className="overflow-x-auto [&_svg]:mx-auto [&_svg]:max-w-full" />
      {error && <div className="font-mono text-xs text-warn">{error}</div>}
    </div>
  );
}
