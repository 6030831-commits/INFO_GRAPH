"use client";

import { useEffect, useRef, useState } from "react";
import { renderSlide } from "@/lib/canvas/renderSlide";
import { loadCanvasFonts } from "@/lib/canvas/fonts";
import type { RenderContext, SlideData } from "@/lib/canvas/types";

function useImage(src?: string | null): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) {
      setImage(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setImage(null);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return image;
}

type Props = {
  slide: SlideData;
  productImageUrl?: string | null;
  customImageUrl?: string | null;
  brand?: string;
  showBrand?: boolean;
  totalSlides?: number;
  className?: string;
};

export default function SlideCanvasPreview({
  slide,
  productImageUrl,
  customImageUrl,
  brand,
  showBrand,
  totalSlides,
  className,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const productImage = useImage(productImageUrl);
  const customImage = useImage(customImageUrl);

  useEffect(() => {
    loadCanvasFonts().then(() => setFontsReady(true));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rc: RenderContext = {
      productImage,
      customImage,
      brand,
      showBrand,
      totalSlides,
    };
    renderSlide(canvas, slide, rc);
  }, [slide, productImage, customImage, brand, showBrand, totalSlides, fontsReady]);

  return <canvas ref={canvasRef} className={className} style={{ width: "100%", display: "block" }} />;
}
