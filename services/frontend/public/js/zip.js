// Minimaler ZIP-Leser für den Browser. Liest das Inhaltsverzeichnis und entpackt nur ausgewählte
// Dateien. So muss ein mehrere GB grosser Garmin-Export nicht ganz in den Speicher geladen werden.
// Unterstützt Stored/Deflate und ZIP64.

const u16 = (v, o) => v.getUint16(o, true);
const u32 = (v, o) => v.getUint32(o, true);
const u64 = (v, o) => Number(v.getBigUint64(o, true));

async function bytes(blob, start, end) {
  return new DataView(await blob.slice(start, end).arrayBuffer());
}

async function findDirectory(blob) {
  const tailLen = Math.min(blob.size, 65557 + 22 + 20);
  const tailStart = blob.size - tailLen;
  const tail = await bytes(blob, tailStart, blob.size);
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (u32(tail, i) !== 0x06054b50) continue;
    let count = u16(tail, i + 10), size = u32(tail, i + 12), offset = u32(tail, i + 16);
    if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) {
      // ZIP64: Locator liegt direkt vor dem EOCD
      const loc = i - 20;
      if (loc >= 0 && u32(tail, loc) === 0x07064b50) {
        const rec = await bytes(blob, u64(tail, loc + 8), u64(tail, loc + 8) + 56);
        count = u64(rec, 32); size = u64(rec, 40); offset = u64(rec, 48);
      }
    }
    return { count, size, offset };
  }
  throw new Error('Keine gültige ZIP-Datei.');
}

async function listEntries(blob) {
  const dir = await findDirectory(blob);
  const v = await bytes(blob, dir.offset, dir.offset + dir.size);
  const entries = [];
  let p = 0;
  while (p + 46 <= v.byteLength && u32(v, p) === 0x02014b50) {
    const method = u16(v, p + 10);
    let comp = u32(v, p + 20), uncomp = u32(v, p + 24), localOffset = u32(v, p + 42);
    const nameLen = u16(v, p + 28), extraLen = u16(v, p + 30), commentLen = u16(v, p + 32);
    const name = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, nameLen));
    // ZIP64-Zusatzfeld (0x0001): enthält nur die Werte, die im Hauptteil 0xFFFFFFFF sind
    let e = p + 46 + nameLen;
    const extraEnd = e + extraLen;
    while (e + 4 <= extraEnd) {
      const id = u16(v, e), len = u16(v, e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (uncomp === 0xffffffff) { uncomp = u64(v, q); q += 8; }
        if (comp === 0xffffffff) { comp = u64(v, q); q += 8; }
        if (localOffset === 0xffffffff) { localOffset = u64(v, q); }
      }
      e += 4 + len;
    }
    entries.push({ name, method, comp, uncomp, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function extractText(blob, entry) {
  const head = await bytes(blob, entry.localOffset, entry.localOffset + 30);
  if (u32(head, 0) !== 0x04034b50) throw new Error(`Beschädigter Eintrag: ${entry.name}`);
  const start = entry.localOffset + 30 + u16(head, 26) + u16(head, 28);
  const raw = blob.slice(start, start + entry.comp);
  if (entry.method === 0) return raw.text();
  if (entry.method !== 8) throw new Error(`Nicht unterstützte Komprimierung (${entry.method}): ${entry.name}`);
  const stream = raw.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

// Liefert die Namen aller Dateien und die Texte der Dateien, die `filter(name)` annehmen.
export async function readZip(blob, filter) {
  const entries = (await listEntries(blob)).filter((e) => !e.name.endsWith('/'));
  const picked = [];
  for (const entry of entries.filter((e) => filter(e.name))) {
    picked.push({ name: entry.name, text: await extractText(blob, entry) });
  }
  return { names: entries.map((e) => e.name), files: picked };
}
