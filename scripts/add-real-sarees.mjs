#!/usr/bin/env node
/**
 * Adds the 10 real sarees (photos in public/images/sarees/<id>/) and hides the
 * 7 AI-made saree listings from Design/sarees.js.
 *
 *   node scripts/add-real-sarees.mjs --schema=preview   local draft copy; empty prices show as a placeholder
 *   node scripts/add-real-sarees.mjs                    the live tables
 *
 * On the live tables a saree without a price is added hidden, at 0. The owner
 * sets its price in /admin/products (which needs at least 1 rupee to save)
 * and unticks Hidden to put it on sale.
 *
 * New sarees are inserted once: re-running never overwrites a price or a
 * "sold" flag changed in the admin. Photos are refreshed from the folders.
 */
import "dotenv/config";
import { readdirSync } from "node:fs";
import pg from "pg";

const schema = process.argv.find((a) => a.startsWith("--schema="))?.split("=")[1] ?? "public";
const live = schema === "public";
const DRAFT_PRICE = 9999;

const MOTIF_TEXT = {
  Fish: "Good fortune and fertility. Fish are painted in pairs for weddings and new beginnings.",
  Lotus: "Purity and prosperity. The lotus rises clean from muddy water.",
  Sun: "Life and energy. A face with radiating rays, often at the centre of a piece.",
  "Radha Krishna": "Divine love and devotion. Radha and Krishna are painted together, often dancing beneath flowering trees.",
};
const MOTIF_HI = { Fish: "मछली", Lotus: "कमल", Sun: "सूर्य", "Radha Krishna": "राधा कृष्ण" };

// Prices are set by the owner in /admin/products. TODO(owner): fabric for each saree.
const SAREES = [
  { id: "purple-radha-krishna-saree", name: "Purple Radha Krishna Saree", colour: "Purple", motif: "Radha Krishna", price: null, fabric: null },
  { id: "lilac-maiden-medallion-saree", name: "Lilac Maiden Medallion Saree", colour: "Lilac", motif: "Maiden", price: null, fabric: null },
  { id: "green-maiden-mandala-saree", name: "Green Maiden Mandala Saree", colour: "Green", motif: "Maiden", price: null, fabric: null },
  { id: "magenta-lotus-maidens-saree", name: "Magenta Lotus and Maidens Saree", colour: "Magenta", motif: "Lotus", price: null, fabric: null },
  { id: "coral-maiden-mandala-saree", name: "Coral Maiden Mandala Saree", colour: "Coral", motif: "Maiden", price: null, fabric: null },
  { id: "mint-fish-medallion-saree", name: "Mint Fish Medallion Saree", colour: "Mint", motif: "Fish", price: null, fabric: null },
  { id: "ivory-fish-pallu-saree", name: "Ivory Fish Pallu Saree", colour: "Ivory", motif: "Fish", price: null, fabric: null },
  { id: "parrot-green-sun-medallion-saree", name: "Parrot Green Sun Medallion Saree", colour: "Parrot green", motif: "Sun", price: null, fabric: null },
  { id: "orange-mandala-saree", name: "Orange Mandala Pallu Saree", colour: "Orange", motif: "Mandala", price: null, fabric: null },
  { id: "purple-maidens-border-saree", name: "Purple Maidens Border Saree", colour: "Purple", motif: "Maiden", price: null, fabric: null },
];
const AI_SAREES = ["saree-1", "saree-2", "saree-3", "saree-4", "saree-5", "saree-6", "saree-7"];

const photos = (id) =>
  readdirSync(`public/images/sarees/${id}`)
    .filter((f) => f.endsWith(".jpg"))
    .sort((a, b) => parseInt(a) - parseInt(b))
    .map((f) => `/images/sarees/${id}/${f}`);

const db = new pg.Client({ connectionString: process.env.DIRECT_URL });
await db.connect();
const T = `"${schema}"."Product"`;
try {
  await db.query("begin");
  for (const [i, s] of SAREES.entries()) {
    const images = photos(s.id);
    if (!images.length) throw new Error(`no photos for ${s.id}`);
    const inserted = await db.query(
      `insert into ${T} (id, name, section, sub, price, motif, "motifHi", "motifText", fabric, colour, style,
         "optionLabel", options, image, images, "imageLayout", "madeToOrder", sold, hidden, position, "updatedAt")
       values ($1,$2,'clothing','Sarees',$3,$4,$5,$6,$7,$8,'Bharni',null,'{}',$9,$10,$11,false,false,$13,$12,now())
       on conflict (id) do nothing`,
      [
        s.id, s.name, s.price ?? (live ? 0 : DRAFT_PRICE), s.motif, MOTIF_HI[s.motif] ?? null, MOTIF_TEXT[s.motif] ?? null, s.fabric, s.colour,
        images[0], images,
        // Real photos are 3:4 and need no collage crop.
        JSON.stringify({ iw: 1080, ih: 1440, ar: 0.75, cardW: "100%", cardPos: "50% 0%" }),
        -100 + i,
        // Live, a saree with no price yet stays off the shop until the owner prices it.
        live && !s.price,
      ],
    );
    // Photos can be re-edited, so always take the current folder.
    await db.query(`update ${T} set image = $2, images = $3 where id = $1`, [s.id, images[0], images]);
    console.log(inserted.rowCount ? "added  " : "exists ", s.id, `(${images.length} photos${live && !s.price ? ", hidden until priced" : ""})`);
  }
  const hidden = await db.query(`update ${T} set hidden = true where id = any($1) and hidden = false`, [AI_SAREES]);
  console.log("hid AI sarees:", hidden.rowCount);
  await db.query("commit");
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  await db.end();
}
console.log(`done (${schema})`);
