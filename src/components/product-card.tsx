import Image from "next/image";
import Link from "next/link";
import { WishlistButton } from "@/components/wishlist";
import { availabilityLabel, cardCrop, cardMeta, inr, productHref, type Product } from "@/lib/store";

/** A gold vine for the card's corners; one drawing, turned for each corner. */
function Corner({ at }: { at: "tl" | "tr" | "bl" | "br" }) {
  return (
    <svg className={`pcard-corner is-${at}`} width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <path d="M3 31V9c0-3.3 2.7-6 6-6h22" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M7 27c1-6 4-11 10-14" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M11 20c-3-1-4-4-3-6 3 0 4 3 3 6zM16 14c-1-3 0-6 3-6 1 3-1 5-3 6z" fill="currentColor" opacity="0.85" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" />
    </svg>
  );
}

/**
 * The catalogue card: a framed panel with an arched photo, the motif as a
 * small heading, then name, fabric, price and a link to the product.
 */
export function ProductCard({ p }: { p: Product }) {
  const crop = cardCrop(p);
  const status = p.sold ? "Sold" : availabilityLabel(p);
  return (
    <article className={p.sold ? "card pcard is-sold" : "card pcard"}>
      <Corner at="tl" />
      <Corner at="tr" />
      <Corner at="bl" />
      <Corner at="br" />

      <div className="pcard-photo">
        <Link href={productHref(p.id)} className={p.images.length > 1 ? "card-photo pcard-arch has-alt" : "card-photo pcard-arch"} tabIndex={-1} aria-hidden="true">
          {p.images.length ? (
            <>
              <Image src={p.images[0]} alt="" fill sizes="(max-width: 760px) 50vw, 30vw" className="card-img" />
              {/* A second angle on hover, on devices with a pointer. */}
              {p.images[1] && <Image src={p.images[1]} alt="" fill sizes="(max-width: 760px) 50vw, 30vw" className="card-img card-img-alt" />}
            </>
          ) : (
            <Image
              src={p.image}
              alt=""
              width={p.layout.iw}
              height={p.layout.ih}
              sizes="(max-width: 760px) 80vw, 40vw"
              className="crop-img"
              style={{ width: crop.width, objectFit: crop.fit, objectPosition: crop.position }}
            />
          )}
        </Link>
        <span className={p.sold ? "pcard-badge is-sold" : "pcard-badge"}>{status}</span>
        <WishlistButton id={p.id} variant="card" />
      </div>

      <div className="card-body pcard-body">
        <span className="pcard-eyebrow"><span>{p.motif}<span className="pcard-eyebrow-more"> motif</span></span></span>
        <Link href={productHref(p.id)} className="card-name pcard-name">{p.name}</Link>
        <span className="pcard-meta">
          {cardMeta(p).split(" • ").map((part, i) => (
            <span key={part} className={i ? "pcard-meta-more" : undefined}>{i ? ` • ${part}` : part}</span>
          ))}
        </span>
        <div className="pcard-foot">
          <span className="pcard-price">{inr(p.price)}</span>
          <Link href={productHref(p.id)} className="pcard-cta" aria-label={`Explore ${p.name}`}>
            Explore <span className="pcard-cta-more">Product</span> <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
