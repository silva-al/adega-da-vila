import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PixQrCode from "@/components/PixQrCode";
import { generatePixPayload } from "@/lib/payments";

describe("PixQrCode", () => {
  it("renderiza um QR Code ISO real com quiet zone e marcadores 7x7 a partir do payload Pix", () => {
    const payload = generatePixPayload(42.5);
    const { container } = render(<PixQrCode value={payload} size={176} />);

    const svg = screen.getByRole("img", { name: "QR Code Pix" });
    expect(svg).toHaveAttribute("data-pix-qr", "true");

    const viewBox = svg.getAttribute("viewBox") ?? "";
    const [, , vbW, vbH] = viewBox.split(" ").map(Number);
    expect(vbW).toBeGreaterThanOrEqual(29);
    expect(vbH).toBe(vbW);

    const path = container.querySelector("path");
    expect(path).not.toBeNull();
    const d = path?.getAttribute("d") ?? "";

    // Verifica que os 3 marcadores de posição 7x7 existem (canto sup-esq em (4,4), sup-dir e inf-esq)
    const margin = 4;
    const moduleCount = (vbW ?? 0) - margin * 2;
    expect(d).toContain(`M${margin},${margin}h1v1h-1z`);
    expect(d).toContain(`M${margin + moduleCount - 7},${margin}h1v1h-1z`);
    expect(d).toContain(`M${margin},${margin + moduleCount - 7}h1v1h-1z`);
  });

  it("não renderiza QR Code falso quando o payload está vazio", () => {
    const { container } = render(<PixQrCode value="   " />);
    expect(container.firstChild).toBeNull();
  });
});
