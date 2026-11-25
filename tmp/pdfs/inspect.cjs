const fs = require("fs");
const zlib = require("zlib");
const pdf = fs.readFileSync("C:\\Users\\Ian\\Downloads\\POS System Design and Data Models.pdf").toString("latin1");
const objects = new Map();
const streams = new Map();
const re = /(\d+) 0 obj([\s\S]*?)endobj/g;
let m;
while ((m = re.exec(pdf))) {
  const id = Number(m[1]);
  const body = m[2];
  objects.set(id, body);
  const sm = /stream\r?\n([\s\S]*?)endstream/.exec(body);
  if (sm) {
    let data = Buffer.from(sm[1], "latin1");
    try { if (body.includes("FlateDecode")) data = zlib.inflateSync(data); } catch { continue; }
    streams.set(id, data.toString("latin1"));
  }
}
for (const [id, body] of objects) {
  const ref = /\/ToUnicode\s+(\d+)\s+0\s+R/.exec(body);
  if (ref) console.log("FONT", id, "CMAP", ref[1], "DATA", (streams.get(Number(ref[1])) || "").slice(0, 2400));
}
