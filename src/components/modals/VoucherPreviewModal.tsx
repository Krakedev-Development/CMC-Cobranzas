import React, { useState } from "react";
import {
  X,
  FileText,
  CheckCircle2,
  Download,
  Printer,
  ExternalLink,
  ShieldCheck,
  Image as ImageIcon,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Voucher, Payment, Client } from "../../types";
import { API_BASE_URL } from "../../services/api";

interface VoucherPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  voucher?: Voucher;
  payment?: Payment;
  client?: Client;
}

export const VoucherPreviewModal: React.FC<VoucherPreviewModalProps> = ({
  isOpen,
  onClose,
  voucher,
  payment,
  client,
}) => {
  const [rotation, setRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(Number((prev + 0.25).toFixed(2)), 2.5));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(Number((prev - 0.25).toFixed(2)), 0.75));
  };

  const handleReset = () => {
    setRotation(0);
    setZoom(1);
  };

  if (!isOpen || (!voucher && !payment)) return null;

  const datos = voucher?.datosExtraidos;
  const fileName =
    voucher?.nombreArchivo ||
    (payment?.numeroTransaccion
      ? `Comprobante_${payment.numeroTransaccion}.png`
      : "Recibo_Oficial_Pago.pdf");
  const isAttachedFile = !!voucher?.nombreArchivo;
  const clientName = client
    ? `${client.nombres} ${client.apellidos}`
    : datos?.ordenante || "Alumno Registrado";
  const displayAmount = (datos?.monto || payment?.monto || 0).toFixed(2);
  const displayBank =
    datos?.banco || payment?.bancoOrigen || "Caja / Banco Institucional";
  const displayTx =
    datos?.numeroTransaccion || payment?.numeroTransaccion || "S/N";
  const displayDate =
    datos?.fecha ||
    payment?.fechaPago?.slice(0, 10) ||
    new Date().toISOString().slice(0, 10);
  const displayRef =
    datos?.referencia || payment?.referencia || "Abono a Cartera Educativa";
  const rawUrl =
    voucher?.archivoUrl ||
    (payment as any)?.comprobanteUrl ||
    voucher?.archivoDemoUrl;

  const resolvedUrl =
    rawUrl?.startsWith("data:") || rawUrl?.startsWith("blob:")
      ? rawUrl
      : payment?.id && (payment as any)?.comprobanteUrl
        ? `${API_BASE_URL}/payments/${payment.id}/comprobante`
        : rawUrl;

  const fileUrl = resolvedUrl;

  const isPdf =
    Boolean(rawUrl) &&
    !rawUrl?.startsWith("demo://") &&
    (rawUrl?.startsWith("data:application/pdf") ||
      rawUrl?.match(/\.pdf($|\?)/i) ||
      voucher?.tipoArchivo === "application/pdf");

  const isImage =
    !isPdf &&
    Boolean(fileUrl) &&
    !fileUrl?.startsWith("demo://") &&
    (fileUrl?.startsWith("data:image/") ||
      fileUrl?.startsWith("blob:") ||
      rawUrl?.match(/\.(png|jpe?g|webp|gif|bmp|svg)($|\?)/i) ||
      fileUrl?.includes("/comprobante") ||
      voucher?.tipoArchivo?.startsWith("image/") ||
      Boolean((payment as any)?.comprobanteUrl));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shadow-2xs">
              {isImage ? (
                <ImageIcon className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">{fileName}</h2>
                <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200">
                  {isImage
                    ? "Comprobante Adjunto (Imagen)"
                    : isAttachedFile
                      ? "Archivo Respaldado"
                      : "Recibo Oficial Digital"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Registrado el {displayDate} · CMC Cobranzas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Graphic Voucher Image or Receipt Slip */}
          <div className="bg-slate-100 p-4 rounded-2xl border border-slate-200 flex flex-col items-center justify-center">
            {isImage ? (
              <div className="w-full flex flex-col items-center space-y-3">
                <div className="flex items-center justify-between w-full">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-sky-600" />
                    <span>Comprobante Adjunto:</span>
                  </div>
                  <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                    <button
                      onClick={handleRotate}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors"
                      title="Girar imagen 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={handleZoomIn}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors"
                      title="Acercar (Zoom In)"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={handleZoomOut}
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition-colors"
                      title="Alejar (Zoom Out)"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    {(rotation !== 0 || zoom !== 1) && (
                      <button
                        onClick={handleReset}
                        className="px-1.5 py-0.5 text-[10px] font-bold text-sky-600 hover:text-sky-800 rounded hover:bg-sky-50 transition-colors"
                        title="Restablecer vista original"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="w-full max-h-[350px] overflow-hidden rounded-xl border border-slate-300 shadow-md bg-white flex items-center justify-center p-2 relative">
                  <img
                    src={fileUrl}
                    alt="Comprobante Bancario de Transferencia"
                    style={{
                      transform: `rotate(${rotation}deg) scale(${zoom})`,
                      transition: "transform 0.25s ease",
                    }}
                    className="max-h-[330px] w-auto max-w-full object-contain rounded-lg"
                  />
                </div>
                <div className="flex items-center gap-2 w-full">
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-1.5 px-3 bg-sky-500 hover:bg-sky-600 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ver en Tamaño Completo</span>
                  </a>
                  <a
                    href={fileUrl}
                    download={fileName}
                    className="py-1.5 px-3 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar</span>
                  </a>
                </div>
              </div>
            ) : isPdf ? (
              <div className="w-full flex flex-col items-center justify-center p-6 space-y-3 text-center">
                <FileText className="w-12 h-12 text-rose-500" />
                <div className="font-bold text-slate-900 text-xs">
                  {fileName}
                </div>
                <p className="text-[11px] text-slate-500">
                  Documento PDF del comprobante bancario
                </p>
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir Documento PDF</span>
                </a>
              </div>
            ) : (
              <div className="w-full max-w-xs bg-white rounded-xl shadow-md border border-slate-300 p-5 font-mono text-xs text-slate-800 space-y-3">
                <div className="text-center border-b border-dashed border-slate-300 pb-3">
                  <div className="text-sm font-bold tracking-wider text-slate-900 uppercase">
                    {displayBank}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    COMPROBANTE DE PAGO
                  </div>
                  <div className="text-[9px] text-sky-600 font-bold mt-0.5 tracking-wider">
                    CLEARMINDS CONSULTORES - CMC COBRANZAS
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">No. Transacción:</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {displayTx}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Fecha / Hora:</span>
                    <span>{displayDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Alumno:</span>
                    <span className="font-semibold text-right truncate max-w-[150px]">
                      {clientName}
                    </span>
                  </div>
                  {client?.cedula && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Cédula:</span>
                      <span className="font-mono">{client.cedula}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">Referencia:</span>
                    <span className="text-right truncate max-w-[150px]">
                      {displayRef}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Forma de Pago:</span>
                    <span className="capitalize">
                      {payment?.metodo || "Transferencia"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-dashed border-slate-300 pt-3 flex justify-between items-baseline">
                  <span className="text-xs font-bold text-slate-700">
                    VALOR TOTAL:
                  </span>
                  <span className="text-base font-extrabold text-emerald-700 font-sans">
                    ${displayAmount} USD
                  </span>
                </div>

                <div className="text-center text-[9px] text-emerald-700 font-bold pt-2 border-t border-slate-100 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>TRANSACCIÓN REGISTRADA Y VALIDADA</span>
                </div>
              </div>
            )}

            <span className="text-[10px] text-slate-400 mt-3 font-mono">
              ID Registro: {payment?.id || voucher?.id || "N/A"}
            </span>
          </div>

          {/* Right Column: Accounting & Conciliation Metadata */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-600" />
                  <span>Detalles Contables y Conciliación</span>
                </h3>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Verificado
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Información registrada en el libro mayor y vinculada a la cuenta
                por cobrar del alumno.
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Entidad / Canal:</span>
                <span className="font-semibold text-slate-900">
                  {displayBank}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">N° Transacción:</span>
                <span className="font-mono font-bold text-slate-900">
                  {displayTx}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Monto Acreditado:</span>
                <span className="font-bold text-emerald-700">
                  ${displayAmount} USD
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Fecha Efectiva:</span>
                <span className="font-semibold text-slate-900">
                  {displayDate}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Beneficiario:</span>
                <span className="font-semibold text-slate-900">
                  ClearMinds Consultores CMC
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Referencia:</span>
                <span className="font-medium text-slate-800">{displayRef}</span>
              </div>
            </div>

            {payment && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                <div className="font-semibold text-slate-900">
                  Estado de Conciliación:
                </div>
                <div className="text-[11px] text-slate-700">
                  {payment.estadoConciliacion === "conciliado_auto" &&
                    "Conciliado automáticamente con extracto bancario."}
                  {payment.estadoConciliacion === "conciliado_manual" &&
                    "Conciliado manualmente por el operador de tesorería."}
                  {payment.estadoConciliacion === "pendiente" &&
                    "Pendiente de contrastar con el próximo extracto bancario."}
                  {payment.estadoConciliacion === "con_diferencias" &&
                    "Presenta diferencia de valor con el extracto bancario."}
                  {payment.estadoConciliacion === "no_encontrado" &&
                    "No localizado en el extracto del día; requiere verificación."}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Imprimir Recibo</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cerrar Comprobante
          </button>
        </div>
      </div>
    </div>
  );
};
