import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listZipEntries, verifyAab, javaMajor, javaSupported, readGradleVar } from "./build-play-aab.mjs";

function crc32(buf) {
  let c, crc = ~0;
  for (const b of buf) {
    c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}

/** Builds a stored (uncompressed) ZIP in memory. */
function makeZip(names) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const name of names) {
    const nameBuf = Buffer.from(name);
    const data = Buffer.from("x");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt32LE(crc32(data), 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    centrals.push(cen, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(names.length, 8);
  eocd.writeUInt16LE(names.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

const GOOD = [
  "BundleConfig.pb",
  "base/manifest/AndroidManifest.xml",
  "base/dex/classes.dex",
  "base/assets/public/index.html",
  "META-INF/UPLOAD.RSA",
  "META-INF/UPLOAD.SF",
];

test("listZipEntries reads names from a central directory", () => {
  const names = listZipEntries(makeZip(GOOD)).map((e) => e.name);
  assert.deepEqual(names, GOOD);
});

test("verifyAab accepts a complete signed bundle and rejects incomplete or unsigned ones", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aab-test-"));
  try {
    const ok = path.join(dir, "ok.aab");
    fs.writeFileSync(ok, makeZip(GOOD));
    const v = verifyAab(ok);
    assert.equal(v.ok, true);
    assert.match(v.sha256, /^[0-9a-f]{64}$/);

    const unsigned = path.join(dir, "unsigned.aab");
    fs.writeFileSync(unsigned, makeZip(GOOD.filter((n) => !n.startsWith("META-INF"))));
    assert.ok(verifyAab(unsigned).errors.some((e) => /not signed/.test(e)));

    const nodex = path.join(dir, "nodex.aab");
    fs.writeFileSync(nodex, makeZip(GOOD.filter((n) => !n.includes("dex"))));
    assert.ok(verifyAab(nodex).errors.some((e) => /dex/.test(e)));

    const junk = path.join(dir, "junk.aab");
    fs.writeFileSync(junk, Buffer.from("not a zip at all, definitely not"));
    assert.throws(() => verifyAab(junk), /not a ZIP/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("JDK detection: only 17-20 are accepted for Gradle 8.2.1", () => {
  assert.equal(javaMajor('openjdk version "17.0.20" 2026-10-20'), 17);
  assert.equal(javaMajor('java version "1.8.0_402"'), 8);
  assert.equal(javaSupported(17), true);
  assert.equal(javaSupported(25), false);
  assert.equal(javaSupported(11), false);
});

test("readGradleVar parses SDK levels", () => {
  assert.equal(readGradleVar("ext {\n    targetSdkVersion = 36\n}", "targetSdkVersion"), 36);
  assert.equal(readGradleVar("nothing", "targetSdkVersion"), null);
});
