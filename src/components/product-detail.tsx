"use client";

import Image, { getImageProps } from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useCart } from "@/components/cart";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { WishlistButton } from "@/components/wishlist";
import type { DetailTab } from "@/lib/product-details";
import type { ImageLayout, Product, View } from "@/lib/store";

/**
 * Renders one crop rectangle of a collage photo as a background image,
 * padding with a neutral band when the crop's shape differs from the frame.
 * Ported from crop() in Design/Product.dc.html.
 */
function cropStyle(image: string, layout: ImageLayout, view: View, extra?: CSSProperties): CSSProperties {
  const W0 = layout.iw, H0 = layout.ih, A = layout.ar, BG = "#DAC9B5";
  let [, x, y, w, h] = view;
  const ox = x, oy = y, ow = w, oh = h;
  if (w / h < A - 0.005) { const nw = h * A; x -= (nw - w) / 2; w = nw; }
  else if (w / h > A + 0.005) { const nh = w / A; y -= (nh - h) / 2; h = nh; }
  const pos = (o: number, s: number, S: number) => (Math.abs(S - s) < 0.5 ? 0 : (o / (S - s)) * 100);
  const layers: string[] = [], sizes: string[] = [], positions: string[] = [];
  const band = `linear-gradient(to bottom,${BG},${BG})`;
  if (ow !== w) {
    const a = ((ox - x) / w) * 100, b = ((ox + ow - x) / w) * 100;
    if (a > 0) { layers.push(band); sizes.push(`${a + 0.2}% 100%`); positions.push("0 0"); }
    if (b < 100) { layers.push(band); sizes.push(`${100 - b + 0.2}% 100%`); positions.push("100% 0"); }
  }
  if (oh !== h) {
    const a = ((oy - y) / h) * 100, b = ((oy + oh - y) / h) * 100;
    layers.push(`linear-gradient(to bottom,${BG} ${a}%,transparent ${a}%,transparent ${b}%,${BG} ${b}%)`);
    sizes.push("100% 100%");
    positions.push("0 0");
  }
  layers.push(`url("${image}")`);
  sizes.push(`${(W0 / w) * 100}% ${(H0 / h) * 100}%`);
  positions.push(`${pos(x, w, W0)}% ${pos(y, h, H0)}%`);
  return {
    display: "block",
    width: "100%",
    aspectRatio: String(A),
    backgroundImage: layers.join(","),
    backgroundRepeat: "no-repeat",
    backgroundColor: layers.length > 1 ? BG : "#F3EAD3",
    backgroundSize: sizes.join(","),
    backgroundPosition: positions.join(","),
    ...extra,
  };
}

/**
 * The gallery draws crops as CSS backgrounds, which next/image can't
 * optimise on its own. This asks the image optimiser for one AVIF/WebP copy,
 * 1080px wide (the full collage fills a ~500px box, so this is sharp on a 2x
 * screen). Thumbnails reuse it.
 */
const galleryImage = (src: string) => getImageProps({ src, alt: "", width: 540, height: 540 }).props.src;

/**
 * The photos sit side by side in a strip that scrolls one photo at a time:
 * swipe on a phone, arrows or the trackpad on a computer, or tap a thumbnail
 * or dot to jump to a photo. Real photos open full screen when tapped or
 * clicked, and zoom there; nothing zooms on hover.
 */
export function Gallery({ p }: { p: Product }) {
  const photos = p.images;
  const real = photos.length > 0;
  const views: View[] = real
    ? photos.map((_, i): View => [`Photo ${i + 1}`, 0, 0, 1, 1])
    : p.layout.views?.length
      ? p.layout.views
      : [["Full view", 0, 0, p.layout.iw, p.layout.ih]];
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const current = views[index] ?? views[0];
  const image = real ? "" : galleryImage(p.image);
  const many = views.length > 1;
  const ar = real ? "3 / 4" : String(p.layout.ar);

  const goTo = (i: number, smooth = true) => {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(views.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? "smooth" : "instant" });
  };
  // The photo in view decides which thumbnail and dot are lit.
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  };

  return (
    <div className="gallery">
      {many && (
        <div role="tablist" aria-label="Product images" className="gallery-thumbs">
          {views.map((v, i) => (
            <button
              key={v[0]}
              role="tab"
              aria-selected={i === index}
              aria-label={v[0]}
              onClick={() => goTo(i)}
              className={i === index ? "thumb is-on" : "thumb"}
              style={{ aspectRatio: ar }}
            >
              {real ? (
                <span className="thumb-photo">
                  <Image src={photos[i]} alt="" fill sizes="80px" style={{ objectFit: "cover" }} />
                </span>
              ) : (
                <span style={cropStyle(image, p.layout, v, { height: "100%" })} />
              )}
            </button>
          ))}
        </div>
      )}
      <div className="gallery-main">
        <div
          ref={track}
          className="gallery-track"
          onScroll={onScroll}
          tabIndex={many ? 0 : -1}
          aria-label={many ? `${p.name}: photos, use the arrow keys to move between them` : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
          }}
        >
          {views.map((v, i) => (
            <div key={v[0]} className="gallery-slide" aria-hidden={i !== index}>
              {real ? (
                <GalleryPhoto src={photos[i]} alt={`${p.name}, photo ${i + 1} of ${photos.length}`} priority={i === 0} onOpen={() => setViewer(i)} />
              ) : (
                <div role="img" aria-label={`${p.name}: ${v[0]}`} style={cropStyle(image, p.layout, v)} />
              )}
            </div>
          ))}
        </div>
        <span className="badge-painted" style={{ left: 20, top: 20, fontSize: 11 }}>Hand-painted</span>
        {real && (
          <button type="button" className="gallery-expand" onClick={() => setViewer(index)} aria-label="View photos full screen">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
        {many && (
          <>
            {!real && <span className="view-label">{current[0]}</span>}
            <button type="button" className="gallery-arrow is-prev" aria-label="Previous photo" onClick={() => goTo(index - 1)} disabled={index === 0}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="gallery-arrow is-next" aria-label="Next photo" onClick={() => goTo(index + 1)} disabled={index === views.length - 1}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <div className="gallery-dots" aria-hidden="true">
              {views.map((v, i) => (
                <button key={v[0]} type="button" tabIndex={-1} className={i === index ? "is-on" : undefined} onClick={() => goTo(i)} />
              ))}
            </div>
          </>
        )}
      </div>
      {viewer !== null && (
        <PhotoViewer
          photos={photos}
          name={p.name}
          start={viewer}
          onClose={(last) => {
            setViewer(null);
            // Come back to the photo they ended on.
            goTo(last, false);
          }}
        />
      )}
    </div>
  );
}

/** A gallery photo. Tap or click opens it full screen, where it can be zoomed. */
function GalleryPhoto({ src, alt, priority, onOpen }: { src: string; alt: string; priority: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="zoom-frame" onClick={onOpen} aria-label={`${alt}. Open full screen`}>
      <Image src={src} alt="" fill priority={priority} sizes="(max-width: 759px) 100vw, 50vw" quality={85} style={{ objectFit: "cover" }} />
    </button>
  );
}

/**
 * Full-screen photos: swipe or arrow keys to move, tap to zoom in where you
 * tapped and drag to look around, Esc or the cross to close.
 */
function PhotoViewer({ photos, name, start, onClose }: { photos: string[]; name: string; start: number; onClose: (last: number) => void }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; zx: number; zy: number; moved: boolean } | null>(null);
  const swipe = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useScrollLock(true);

  const go = useCallback(
    (d: number) => {
      setZoom(null);
      setI((n) => Math.max(0, Math.min(photos.length - 1, n + d)));
    },
    [photos.length],
  );

  useEffect(() => {
    closeBtn.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(i);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i, onClose]);

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={`${name}: photo ${i + 1} of ${photos.length}`}>
      <div className="viewer-bar">
        <span>{i + 1} / {photos.length}</span>
        <button ref={closeBtn} type="button" className="viewer-close" onClick={() => onClose(i)} aria-label="Close">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div
        className={zoom ? "viewer-stage is-zoomed" : "viewer-stage"}
        onPointerDown={(e) => {
          if (zoom) drag.current = { x: e.clientX, y: e.clientY, zx: zoom.x, zy: zoom.y, moved: false };
          else swipe.current = e.clientX;
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !zoom) return;
          const r = e.currentTarget.getBoundingClientRect();
          // Dragging moves the photo with the finger, so the zoom point goes the other way.
          const nx = Math.max(0, Math.min(100, d.zx - ((e.clientX - d.x) / r.width) * 100));
          const ny = Math.max(0, Math.min(100, d.zy - ((e.clientY - d.y) / r.height) * 100));
          if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) d.moved = true;
          setZoom({ x: nx, y: ny });
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (zoom) {
            if (!d?.moved) setZoom(null);
            return;
          }
          const from = swipe.current;
          swipe.current = null;
          if (from !== null && Math.abs(e.clientX - from) > 50) {
            go(e.clientX < from ? 1 : -1);
            return;
          }
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
      >
        <Image
          key={photos[i]}
          src={photos[i]}
          alt={`${name}, photo ${i + 1} of ${photos.length}`}
          fill
          // The original file: zooming in shows every brushstroke.
          unoptimized
          draggable={false}
          style={{ objectFit: "contain", transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%" }}
        />
      </div>
      <p className="viewer-hint">{zoom ? "Drag to look around · tap to zoom out" : "Tap to zoom · swipe for more"}</p>
      {photos.length > 1 && (
        <>
          <button type="button" className="gallery-arrow is-prev viewer-arrow" aria-label="Previous photo" onClick={() => go(-1)} disabled={i === 0}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="gallery-arrow is-next viewer-arrow" aria-label="Next photo" onClick={() => go(1)} disabled={i === photos.length - 1}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </>
      )}
    </div>
  );
}

export function BuyBox({ p }: { p: Product }) {
  const { add } = useCart();
  const [choice, setChoice] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const mustChoose = p.optionLabel === "Size" && p.options.length > 1;

  if (p.sold) {
    return (
      <div className="sold-note">
        <button className="btn btn-primary" disabled style={{ width: "100%", minHeight: 54, fontSize: 17 }}>Sold</button>
        <p style={{ margin: 0, fontSize: 15, color: "var(--muted)", textAlign: "center" }}>
          This one-of-a-kind piece has found its home.
        </p>
      </div>
    );
  }

  const label = added ? "Added to bag" : choice === null && mustChoose ? "Select a size" : "Add to bag";

  return (
    <>
      {p.optionLabel && p.options.length > 0 && (
        <fieldset style={{ border: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          <legend style={{ fontWeight: 600, fontSize: 15.5, padding: 0, marginBottom: 10 }}>{p.optionLabel}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {p.options.map((o, i) => (
              <button key={o} onClick={() => { setChoice(i); setAdded(false); }} aria-pressed={choice === i} className="option-btn">
                {o}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div style={{ display: "flex", gap: 10 }}>
        <button
          className="btn btn-primary"
          style={{ minHeight: 54, fontSize: 17, flex: 1 }}
          disabled={choice === null && mustChoose}
          onClick={() => {
            add(p, p.options[choice ?? 0] ?? null);
            setAdded(true);
          }}
        >
          {label}
        </button>
        <WishlistButton id={p.id} variant="detail" />
      </div>
    </>
  );
}

export function DetailsAccordion({ tabs }: { tabs: DetailTab[] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="details">
      {tabs.map((t, i) => (
        <div key={t.title} style={{ borderBottom: "1px solid var(--line)" }}>
          <button className="details-toggle" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            {t.title}
            <span style={{ fontSize: 22, color: "var(--maroon)" }}>{open === i ? "−" : "+"}</span>
          </button>
          {open === i && (
            <dl className="details-rows">
              {t.rows.map((r) => (
                <div key={r.k} style={{ display: "contents" }}>
                  <dt>{r.k}</dt>
                  <dd>{r.v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ))}
    </div>
  );
}
