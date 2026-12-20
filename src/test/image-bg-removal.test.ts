import { describe, expect, it } from "vitest";
import { hasOpaqueBorderRgba, removeBackgroundFromRgba } from "@/lib/imageBgRemoval";

describe("removeBackgroundFromRgba (remoção automática de fundo para combos)", () => {
  it("remove fundo branco sólido/JPEG ao redor de uma lata ou garrafa preservando rótulo branco interno", () => {
    const w = 40;
    const h = 50;
    const buf = new Uint8ClampedArray(w * h * 4);

    // Preenche fundo branco (#ffffff com leve ruído JPEG 252..255)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const v = (x + y) % 2 === 0 ? 255 : 252;
        buf[idx] = v;
        buf[idx + 1] = v;
        buf[idx + 2] = v;
        buf[idx + 3] = 255;
      }
    }

    // Desenha uma lata de energético central (x: 10..29, y: 6..43) com corpo vermelho/amarelo
    for (let y = 6; y <= 43; y++) {
      for (let x = 10; x <= 29; x++) {
        const idx = (y * w + x) * 4;
        buf[idx] = 220;
        buf[idx + 1] = 45;
        buf[idx + 2] = 60;
        buf[idx + 3] = 255;
      }
    }

    // Desenha um rótulo branco puro (#ffffff) DENTRO da lata (x: 14..25, y: 18..28)
    for (let y = 18; y <= 28; y++) {
      for (let x = 14; x <= 25; x++) {
        const idx = (y * w + x) * 4;
        buf[idx] = 255;
        buf[idx + 1] = 255;
        buf[idx + 2] = 255;
        buf[idx + 3] = 255;
      }
    }

    expect(hasOpaqueBorderRgba(buf, w, h)).toBe(true);

    const res = removeBackgroundFromRgba(buf, w, h, { trim: false });
    expect(res.modified).toBe(true);

    // Cantos externos devem ficar 100% transparentes
    expect(res.data[(0 * w + 0) * 4 + 3]).toBe(0);
    expect(res.data[(0 * w + (w - 1)) * 4 + 3]).toBe(0);
    expect(res.data[((h - 1) * w + 0) * 4 + 3]).toBe(0);

    // O rótulo branco interno (centro x=20, y=23) deve permanecer 100% opaco e branco!
    const centerIdx = (23 * w + 20) * 4;
    expect(res.data[centerIdx]).toBe(255);
    expect(res.data[centerIdx + 3]).toBe(255);
  });

  it("remove fundo quadriculado falso (branco + cinza) de PNG baixado da internet", () => {
    const w = 48;
    const h = 48;
    const buf = new Uint8ClampedArray(w * h * 4);

    // Quadriculado 4x4 alternando branco (255) e cinza (204)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const isGray = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 1;
        const v = isGray ? 204 : 255;
        const idx = (y * w + x) * 4;
        buf[idx] = v;
        buf[idx + 1] = v;
        buf[idx + 2] = v;
        buf[idx + 3] = 255;
      }
    }

    // Garrafa azul/âmbar no centro (x: 16..31, y: 8..39)
    for (let y = 8; y <= 39; y++) {
      for (let x = 16; x <= 31; x++) {
        const idx = (y * w + x) * 4;
        buf[idx] = 240;
        buf[idx + 1] = 155;
        buf[idx + 2] = 20;
        buf[idx + 3] = 255;
      }
    }

    const res = removeBackgroundFromRgba(buf, w, h, { trim: false });
    expect(res.modified).toBe(true);
    // Tanto quadrados brancos (0,0) quanto cinzas (4,0) na borda ficam transparentes
    expect(res.data[(0 * w + 0) * 4 + 3]).toBe(0);
    expect(res.data[(0 * w + 5) * 4 + 3]).toBe(0);
    // Centro da garrafa intacto
    expect(res.data[(24 * w + 24) * 4 + 3]).toBe(255);
  });

  it("não altera imagem que já possui fundo transparente nos cantos", () => {
    const w = 32;
    const h = 32;
    const buf = new Uint8ClampedArray(w * h * 4);
    // Tudo transparente exceto garrafa central
    for (let y = 6; y <= 26; y++) {
      for (let x = 10; x <= 22; x++) {
        const idx = (y * w + x) * 4;
        buf[idx] = 40;
        buf[idx + 1] = 180;
        buf[idx + 2] = 90;
        buf[idx + 3] = 255;
      }
    }

    expect(hasOpaqueBorderRgba(buf, w, h)).toBe(false);
    const res = removeBackgroundFromRgba(buf, w, h, { trim: false });
    expect(res.modified).toBe(false);
  });
});
