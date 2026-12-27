import { useMemo } from "react";
import QRCode from "qrcode";

interface PixQrCodeProps {
  value: string;
  size?: number;
  margin?: number;
  className?: string;
}

/**
 * Renderiza um QR Code ISO/IEC 18004 real e escaneável em SVG a partir do
 * payload Pix Copia e Cola (EMV BR Code), garantindo leitura mesmo sem PNG base64.
 */
export default function PixQrCode({
  value,
  size = 176,
  margin = 4,
  className,
}: PixQrCodeProps) {
  const safeSize = Number.isFinite(size) && size > 0 ? size : 176;

  const qrGeometry = useMemo(() => {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (!trimmed) return null;

    try {
      const qr = QRCode.create(trimmed, { errorCorrectionLevel: "M" });
      const moduleCount = qr.modules.size;
      const safeMargin = Number.isFinite(margin) ? Math.max(2, Math.floor(margin)) : 4;
      const commands: string[] = [];

      for (let row = 0; row < moduleCount; row++) {
        for (let col = 0; col < moduleCount; col++) {
          if (qr.modules.get(row, col)) {
            commands.push(`M${col + safeMargin},${row + safeMargin}h1v1h-1z`);
          }
        }
      }

      return {
        totalModules: moduleCount + safeMargin * 2,
        pathData: commands.join(""),
      };
    } catch {
      return null;
    }
  }, [value, margin]);

  if (!qrGeometry) return null;

  return (
    <svg
      role="img"
      aria-label="QR Code Pix"
      data-pix-qr="true"
      width={safeSize}
      height={safeSize}
      viewBox={`0 0 ${qrGeometry.totalModules} ${qrGeometry.totalModules}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={qrGeometry.totalModules} height={qrGeometry.totalModules} fill="#ffffff" />
      <path d={qrGeometry.pathData} fill="#000000" />
    </svg>
  );
}
