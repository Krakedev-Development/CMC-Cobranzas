import React, { useState, useMemo } from "react";
import { useApp } from "../context/AppContext";
import { Invoice } from "../types";
import { api, AnalyzeDocumentResponse } from "../services/api";
import {
  FileText,
  Plus,
  Search,
  Upload,
  Eye,
  Edit2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  FileCheck,
  Building,
  FileSpreadsheet,
  Printer,
  Download,
  Image as ImageIcon,
  DollarSign,
  Loader2,
  Sparkles,
} from "lucide-react";

import { Pagination } from "../components/common/Pagination";
import { DatePicker } from "../components/common/DatePicker";

const getInitials = (nombres: string, apellidos: string) => {
  const n = (nombres || "").trim().split(/\s+/)[0] || "";
  const a = (apellidos || "").trim().split(/\s+/)[0] || "";
  return `${n[0] || ""}${a[0] || ""}`.toUpperCase() || "AL";
};

export const InvoicesView: React.FC = () => {
  const {
    invoices,
    clients,
    debts,
    products,
    registerInvoice,
    updateInvoice,
    hasPermission,
    exportToCSV,
    exportToPDF,
    vouchers,
    payments,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "registrada" | "pendiente_registrar"
  >("all");

  // Modals state
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [selectedInvoicePreview, setSelectedInvoicePreview] =
    useState<Invoice | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [previewTab, setPreviewTab] = useState<"factura" | "voucher">(
    "factura",
  );

  // Form state
  const [formClientId, setFormClientId] = useState("");
  const [formDebtId, setFormDebtId] = useState("");
  const [formNumero, setFormNumero] = useState("");
  const [formFecha, setFormFecha] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [formMonto, setFormMonto] = useState("");
  const [formNombreArchivo, setFormNombreArchivo] = useState("");
  const [formObservaciones, setFormObservaciones] = useState("");
  const [formError, setFormError] = useState("");

  // OCR Textract state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [ocrAnalysisResult, setOcrAnalysisResult] =
    useState<AnalyzeDocumentResponse | null>(null);

  const handleScanInvoiceFile = async (file: File) => {
    setIsAnalyzing(true);
    setFormError("");
    setOcrAnalysisResult(null);

    // Fallback inicial desde el nombre del archivo si contiene formato de factura SRI (ej: 001-001-3916028)
    const nameMatch = file.name.match(/\b(\d{3}[-_ ]\d{3}[-_ ]\d{7,9})\b/);
    if (nameMatch) {
      setFormNumero(nameMatch[1].replace(/[_ ]/g, "-"));
    }

    try {
      setFormNombreArchivo(file.name);
      const res = await api.analyzeDocument(file, "INVOICE");
      setOcrAnalysisResult(res);

      if (res.extracted.invoiceNumber) {
        setFormNumero(res.extracted.invoiceNumber);
      }
      const totalAmt =
        res.extracted.total !== undefined
          ? res.extracted.total
          : res.extracted.amount;
      if (totalAmt !== undefined && totalAmt !== null && Number(totalAmt) > 0) {
        setFormMonto(Number(totalAmt).toFixed(2));
      }
      if (res.extracted.date) {
        setFormFecha(res.extracted.date.slice(0, 10));
      }

      // Vinculación automática con el cliente por RUC completo o por Cédula (10 primeros dígitos)
      let matchedClient = null;
      const candidateId = res.suggestions?.clientCandidate?.id;
      if (candidateId) {
        matchedClient = clients.find((c) => c.id === candidateId);
      } else if (res.extracted.recipientRuc) {
        const ruc10 = res.extracted.recipientRuc.slice(0, 10);
        matchedClient = clients.find(
          (c) => c.cedula === res.extracted.recipientRuc || c.cedula === ruc10,
        );
      }

      if (matchedClient) {
        setFormClientId(matchedClient.id);
        const clientDebts = debts.filter(
          (d) => d.clienteId === matchedClient.id && d.estado !== "anulada",
        );
        if (clientDebts.length > 0 && !formDebtId) {
          setFormDebtId(clientDebts[0].id);
        }
      }

      const obsParts: string[] = [];
      if (res.extracted.sriAccessKey) {
        obsParts.push(`Clave SRI: ${res.extracted.sriAccessKey}`);
      }
      if (res.extracted.subtotal || res.extracted.iva) {
        obsParts.push(
          `Subtotal: $${res.extracted.subtotal || 0} | IVA: $${res.extracted.iva || 0}`,
        );
      }
      if (res.extracted.issuerBusinessName) {
        obsParts.push(`Emisor: ${res.extracted.issuerBusinessName}`);
      }

      if (obsParts.length > 0) {
        setFormObservaciones((prev) =>
          prev ? `${prev}\n${obsParts.join(" | ")}` : obsParts.join(" | "),
        );
      }
    } catch (err) {
      const isAuth =
        String(err?.message || "")
          .toLowerCase()
          .includes("unauthorized") ||
        String(err?.message || "").includes("401");
      if (isAuth) {
        setFormError(
          "Aviso del servicio OCR: Inicie sesión en el servidor para el análisis automático. Puede ingresar los datos manualmente.",
        );
      } else {
        setFormError(
          err?.message ||
            "Error al analizar la factura con Amazon Textract. Puede ingresar los datos manualmente.",
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const canCreate = hasPermission("facturas", "crear");
  const canModify = hasPermission("facturas", "modificar");
  const canExport = hasPermission("facturas", "exportar");

  // Export handlers
  const handleExportExcel = () => {
    if (!canExport) return;
    const headers = [
      "No. Factura",
      "Cliente / Alumno",
      "Cédula",
      "Programa Académico",
      "Fecha Factura",
      "Monto ($)",
      "Archivo Adjunto",
      "Estado Documental",
      "Observaciones",
    ];
    const rows = filteredInvoices.map((inv) => {
      const client = clients.find((c) => c.id === inv.clienteId);
      const debt = debts.find((d) => d.id === inv.deudaId);
      const prod = products.find((pr) => pr.id === debt?.productoId);
      return [
        inv.numeroFactura,
        client ? `${client.nombres} ${client.apellidos}` : inv.clienteId,
        client?.cedula || "-",
        prod?.nombre || "-",
        inv.fechaFactura,
        (inv.monto || 0).toFixed(2),
        inv.nombreArchivo || "Sin archivo",
        inv.estadoDocumental === "registrada"
          ? "Registrada"
          : "Pendiente Registrar",
        inv.observaciones || "",
      ];
    });
    exportToCSV("Facturas_Y_Documentos", headers, rows);
  };

  const handleExportPDF = () => {
    if (!canExport) return;
    const headers = [
      "No. Factura",
      "Cliente / Alumno",
      "Cédula",
      "Programa",
      "Fecha Factura",
      "Monto ($)",
      "Archivo",
      "Estado",
    ];
    const rows = filteredInvoices.map((inv) => {
      const client = clients.find((c) => c.id === inv.clienteId);
      const debt = debts.find((d) => d.id === inv.deudaId);
      const prod = products.find((pr) => pr.id === debt?.productoId);
      return [
        inv.numeroFactura,
        client ? `${client.nombres} ${client.apellidos}` : inv.clienteId,
        client?.cedula || "-",
        prod?.nombre || "-",
        inv.fechaFactura,
        (inv.monto || 0).toFixed(2),
        inv.nombreArchivo || "Sin archivo",
        inv.estadoDocumental === "registrada" ? "Registrada" : "Pendiente",
      ];
    });
    exportToPDF(
      "Reporte de Facturas y Documentos",
      headers,
      rows,
      "Registro documental oficial de facturas y comprobantes asociados",
    );
  };

  // Client debts
  const clientDebts = useMemo(() => {
    if (!formClientId) return [];
    return debts.filter(
      (d) => d.clienteId === formClientId && d.estado !== "anulada",
    );
  }, [formClientId, debts]);

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const client = clients.find((c) => c.id === inv.clienteId);
      const matchesSearch =
        inv.numeroFactura.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client?.nombres.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client?.apellidos.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client?.cedula.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || inv.estadoDocumental === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [invoices, clients, searchQuery, statusFilter]);

  // Pagination state (15, 20, 25)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const totalPages = Math.ceil(filteredInvoices.length / pageSize) || 1;
  const paginatedInvoices = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredInvoices.slice(startIndex, startIndex + pageSize);
  }, [filteredInvoices, currentPage, pageSize]);

  // Financial & Documental summary counts
  const invoiceCounts = useMemo(() => {
    let totalMonto = 0;
    let registradas = 0;
    let pendientes = 0;

    invoices.forEach((inv) => {
      totalMonto += inv.monto || 0;
      if (inv.estadoDocumental === "registrada") {
        registradas++;
      } else {
        pendientes++;
      }
    });

    return {
      total: invoices.length,
      totalMonto,
      registradas,
      pendientes,
    };
  }, [invoices]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!formClientId) {
      setFormError("Debe seleccionar el cliente receptor de la factura.");
      return;
    }
    if (!formNumero.trim()) {
      setFormError(
        "El número de factura es obligatorio (ej: 001-001-000004925).",
      );
      return;
    }

    const montoVal = parseFloat(formMonto);

    if (editingInvoice) {
      updateInvoice(editingInvoice.id, {
        numeroFactura: formNumero.trim(),
        fechaFactura: formFecha,
        monto: isNaN(montoVal) ? undefined : montoVal,
        nombreArchivo: formNombreArchivo.trim() || editingInvoice.nombreArchivo,
        observaciones: formObservaciones.trim() || undefined,
        estadoDocumental: "registrada",
      });
      setEditingInvoice(null);
    } else {
      registerInvoice({
        clienteId: formClientId,
        deudaId: formDebtId || undefined,
        numeroFactura: formNumero.trim(),
        fechaFactura: formFecha,
        monto: isNaN(montoVal) ? undefined : montoVal,
        nombreArchivo:
          formNombreArchivo.trim() ||
          `Factura_${formNumero.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`,
        observaciones: formObservaciones.trim() || undefined,
      });
      setIsRegisterModalOpen(false);
    }

    setFormClientId("");
    setFormDebtId("");
    setFormNumero("");
    setFormMonto("");
    setFormNombreArchivo("");
    setFormObservaciones("");
    setOcrAnalysisResult(null);
    setIsAnalyzing(false);
  };

  const handleOpenEdit = (inv: Invoice) => {
    setEditingInvoice(inv);
    setOcrAnalysisResult(null);
    setIsAnalyzing(false);
    setFormClientId(inv.clienteId);
    setFormDebtId(inv.deudaId || "");
    setFormNumero(inv.numeroFactura);
    setFormFecha(inv.fechaFactura);
    setFormMonto(inv.monto ? inv.monto.toString() : "");
    setFormNombreArchivo(inv.nombreArchivo || "");
    setFormObservaciones(inv.observaciones || "");
    setFormError("");
    setIsRegisterModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Explicit SRI scope banner (RF-06 requirement) */}
      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-start gap-2.5 text-xs text-slate-700 shadow-2xs">
        <Building className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-900">
            Control Documental y Tributario:
          </strong>{" "}
          En este módulo se registran y archivan las facturas vinculadas a las
          cuentas por cobrar y pagos de alumnos. La emisión tributaria oficial
          se gestiona a través del sistema de facturación electrónica de la
          empresa.
        </div>
      </div>

      {/* 3 Executive KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* KPI 1: Monto Total Facturado */}
        <div className="relative overflow-hidden bg-white p-4 lg:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-emerald-500">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
              Monto Total Facturado
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-emerald-700 tabular-nums">
              $
              {invoiceCounts.totalMonto.toLocaleString("es-EC", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Acumulado de {invoiceCounts.total} facturas registradas
            </p>
          </div>
        </div>

        {/* KPI 2: Facturas Registradas con PDF */}
        <div
          onClick={() =>
            setStatusFilter(
              statusFilter === "registrada" ? "all" : "registrada",
            )
          }
          className={`relative overflow-hidden p-4 lg:p-5 rounded-2xl border transition-all cursor-pointer shadow-xs flex flex-col justify-between before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-sky-500 ${
            statusFilter === "registrada"
              ? "ring-2 ring-sky-500 bg-sky-50/30 border-sky-500"
              : "bg-white border-slate-200 hover:border-sky-300"
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold text-sky-800 uppercase tracking-wider">
              Registradas con PDF
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 shadow-2xs flex items-center justify-center">
              <FileCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-sky-700 tabular-nums flex items-baseline gap-1.5">
              <span>{invoiceCounts.registradas}</span>
              <span className="text-xs font-medium text-slate-500">
                documentos
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {invoiceCounts.total > 0
                ? (
                    (invoiceCounts.registradas / invoiceCounts.total) *
                    100
                  ).toFixed(1)
                : "0.0"}
              % con respaldo digital
            </p>
          </div>
        </div>

        {/* KPI 3: Pendientes de Registro Físico */}
        <div
          onClick={() =>
            setStatusFilter(
              statusFilter === "pendiente_registrar"
                ? "all"
                : "pendiente_registrar",
            )
          }
          className={`relative overflow-hidden p-4 lg:p-5 rounded-2xl border transition-all cursor-pointer shadow-xs flex flex-col justify-between before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-amber-500 ${
            statusFilter === "pendiente_registrar"
              ? "ring-2 ring-amber-500 bg-amber-50/30 border-amber-500"
              : "bg-white border-slate-200 hover:border-amber-300"
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
              Pendientes de Registro
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-amber-700 tabular-nums flex items-baseline gap-1.5">
              <span>{invoiceCounts.pendientes}</span>
              <span className="text-xs font-medium text-slate-500">
                por archivar
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Pendientes de escaneo o confirmación física
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Action Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar por número de factura o cliente..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-200/50 transition-colors"
              title="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* State filter buttons & New Invoice */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-medium">
            <button
              onClick={() => setStatusFilter("all")}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                statusFilter === "all"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Todas ({invoices.length})
            </button>
            <button
              onClick={() => setStatusFilter("registrada")}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                statusFilter === "registrada"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Registradas con PDF
            </button>
            <button
              onClick={() => setStatusFilter("pendiente_registrar")}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                statusFilter === "pendiente_registrar"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Pendientes de Registro
            </button>
          </div>

          {canExport && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleExportExcel}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs"
                title="Exportar facturas a Excel / CSV"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Excel</span>
              </button>
              <button
                onClick={handleExportPDF}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs"
                title="Exportar o imprimir facturas en PDF"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span>PDF</span>
              </button>
            </div>
          )}

          {canCreate && (
            <button
              onClick={() => {
                setEditingInvoice(null);
                setFormClientId("");
                setFormDebtId("");
                setFormNumero(
                  `001-001-${Math.floor(1000000 + Math.random() * 9000000)}`,
                );
                setFormMonto("");
                setFormNombreArchivo("");
                setFormObservaciones("");
                setFormError("");
                setIsRegisterModalOpen(true);
              }}
              className="px-3.5 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Factura (Flujo D)</span>
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
          <span className="text-xs text-slate-500 font-medium">
            Mostrando <strong>{filteredInvoices.length}</strong> facturas y
            documentos registrados
          </span>
          <span className="text-[11px] text-slate-400">
            Archivos conservados y consultables desde la ficha del cliente
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 font-bold bg-slate-50/60 text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">No. Factura</th>
                <th className="py-3 px-4">Alumno</th>
                <th className="py-3 px-4">Fecha Factura</th>
                <th className="py-3 px-4 text-right">Monto</th>
                <th className="py-3 px-4">Archivo Adjunto</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedInvoices.map((inv) => {
                const client = clients.find((c) => c.id === inv.clienteId);
                const debt = debts.find((d) => d.id === inv.deudaId);
                const prod = products.find((pr) => pr.id === debt?.productoId);
                const initials = client
                  ? getInitials(client.nombres, client.apellidos)
                  : "AL";

                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    {/* No. Factura */}
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 whitespace-nowrap text-xs">
                      {inv.numeroFactura}
                    </td>

                    {/* Alumno con Avatar */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-800 border border-sky-200/80 flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {client
                              ? `${client.nombres} ${client.apellidos}`
                              : inv.clienteId}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                            {prod
                              ? prod.nombre
                              : client?.cedula
                                ? `CI: ${client.cedula}`
                                : "-"}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Fecha Factura */}
                    <td className="py-3 px-4 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                      {inv.fechaFactura}
                    </td>

                    {/* Monto */}
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap text-xs">
                      $
                      {(inv.monto || 0).toLocaleString("es-EC", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>

                    {/* Archivo Adjunto */}
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {inv.nombreArchivo ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInvoicePreview(inv);
                            setPreviewTab("factura");
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 rounded-lg text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer"
                          title="Haga clic para previsualizar el archivo"
                        >
                          <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span className="truncate max-w-[150px]">
                            {inv.nombreArchivo}
                          </span>
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">
                          Sin archivo
                        </span>
                      )}
                    </td>

                    {/* Estado */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {inv.estadoDocumental === "registrada" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          Registrada
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          Pendiente
                        </span>
                      )}
                    </td>

                    {/* Acciones */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedInvoicePreview(inv)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver</span>
                        </button>
                        {canModify && (
                          <button
                            onClick={() => handleOpenEdit(inv)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                            title="Modificar o sustituir archivo"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Custom Pagination (15, 20, 25) */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredInvoices.length}
          pageSize={pageSize}
          pageSizeOptions={[15, 20, 25]}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          className="rounded-b-2xl"
        />
      </div>

      {/* --- MODAL: REGISTRAR O MODIFICAR FACTURA (FLUJO D) --- */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-bold text-slate-900">
                {editingInvoice
                  ? "Modificar / Sustituir Factura"
                  : "Registrar Factura Documental (Flujo D)"}
              </h2>
              <button
                onClick={() => setIsRegisterModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Seccion Amazon Textract OCR */}
              <div className="p-3 bg-sky-50/70 border border-sky-100 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-sky-900 font-semibold text-xs">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                    <span>Lector OCR Amazon Textract (Autocompletado)</span>
                  </div>
                  {isAnalyzing && (
                    <div className="flex items-center gap-1.5 text-sky-600 text-xs font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Analizando...</span>
                    </div>
                  )}
                </div>

                <label className="flex flex-col items-center justify-center border-2 border-dashed border-sky-200 hover:border-sky-400 bg-white rounded-xl p-3 cursor-pointer transition-colors">
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    disabled={isAnalyzing}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleScanInvoiceFile(file);
                    }}
                  />
                  <div className="flex items-center gap-2 text-slate-600">
                    <Upload className="w-4 h-4 text-sky-600" />
                    <span className="font-medium text-slate-800">
                      {isAnalyzing
                        ? "Escaneando con AWS Textract..."
                        : "Subir factura PDF o imagen para autocompletar"}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    Extrae RUC emisor/receptor, clave SRI de 49 digitos, total,
                    IVA y numero de factura
                  </span>
                </label>

                {ocrAnalysisResult && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-[11px] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        Factura analizada con exito (Confianza:{" "}
                        {ocrAnalysisResult.confidenceScore}%)
                      </p>
                      {ocrAnalysisResult.suggestions
                        ?.duplicateInvoiceDetected && (
                        <p className="text-amber-700 font-medium mt-0.5">
                          Aviso: Este numero de factura ya se encuentra
                          registrado en el sistema.
                        </p>
                      )}
                      <p className="text-slate-500 text-[10px] mt-0.5">
                        Verifique y confirme los datos extraidos antes de
                        guardar.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Cliente / Alumno *
                </label>
                <select
                  required
                  value={formClientId}
                  onChange={(e) => {
                    setFormClientId(e.target.value);
                    setFormDebtId("");
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">-- Seleccionar cliente --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombres} {c.apellidos} ({c.cedula})
                    </option>
                  ))}
                </select>
              </div>

              {clientDebts.length > 0 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Deuda / Programa Relacionado (Opcional)
                  </label>
                  <select
                    value={formDebtId}
                    onChange={(e) => setFormDebtId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">
                      -- Sin deuda específica / General --
                    </option>
                    {clientDebts.map((d) => {
                      const prod = products.find((p) => p.id === d.productoId);
                      return (
                        <option key={d.id} value={d.id}>
                          {prod?.nombre} (Acordado: ${d.precioAcordado})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Número de Factura *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="001-001-000004925"
                    value={formNumero}
                    onChange={(e) => setFormNumero(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-mono focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Fecha de Factura *
                  </label>
                  <DatePicker
                    required
                    value={formFecha}
                    onChange={(val) => setFormFecha(val)}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Monto Facturado ($ USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ej: 790.00"
                    value={formMonto}
                    onChange={(e) => setFormMonto(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-mono focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Archivo PDF Factura
                  </label>
                  <input
                    type="text"
                    placeholder="Factura_001_DianaTorres.pdf"
                    value={formNombreArchivo}
                    onChange={(e) => setFormNombreArchivo(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Observaciones
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalles sobre emisión externa, desglose de impuestos o datos de retención..."
                  value={formObservaciones}
                  onChange={(e) => setFormObservaciones(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-semibold transition-colors shadow-xs"
                >
                  {editingInvoice ? "Guardar Cambios" : "Registrar Factura"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: VISOR DOCUMENTAL INTEGRAL (FACTURA Y COMPROBANTE/VOUCHER) --- */}
      {selectedInvoicePreview &&
        (() => {
          const client = clients.find(
            (c) => c.id === selectedInvoicePreview.clienteId,
          );
          const debt = debts.find(
            (d) => d.id === selectedInvoicePreview.deudaId,
          );
          const product = products.find((pr) => pr.id === debt?.productoId);

          // Find associated voucher or payment voucher
          const associatedVoucher =
            vouchers.find(
              (v) =>
                v.entidadRelacionadaId === selectedInvoicePreview.id ||
                (selectedInvoicePreview.deudaId &&
                  v.entidadRelacionadaId === selectedInvoicePreview.deudaId) ||
                (v.nombreArchivo &&
                  v.nombreArchivo === selectedInvoicePreview.nombreArchivo),
            ) || null;

          const associatedPayment =
            payments.find(
              (p) =>
                (selectedInvoicePreview.deudaId &&
                  p.deudaId === selectedInvoicePreview.deudaId) ||
                p.clienteId === selectedInvoicePreview.clienteId,
            ) || null;

          const voucherImageUrl =
            associatedVoucher?.archivoUrl ||
            associatedPayment?.comprobanteUrl ||
            associatedVoucher?.archivoDemoUrl;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
              <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
                {/* Modal Header */}
                <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-xs">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Visor Documental: {selectedInvoicePreview.numeroFactura}
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Previsualización de factura electrónica y comprobante de
                        pago asociado
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedInvoicePreview(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Visor Tabs Switcher */}
                <div className="px-6 pt-3 pb-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("factura")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      previewTab === "factura"
                        ? "bg-slate-900 text-white shadow-2xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Factura Electrónica</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewTab("voucher")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      previewTab === "voucher"
                        ? "bg-sky-500 text-white shadow-2xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Comprobante / Voucher Asociado</span>
                    {voucherImageUrl && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    )}
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
                  {previewTab === "factura" ? (
                    /* --- FACTURA ELECTRÓNICA VISOR --- */
                    <div className="space-y-4">
                      {/* Header Factura SRI */}
                      <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-3 shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                          <div>
                            <div className="text-xs font-black tracking-wider uppercase text-sky-400">
                              CLEAR MINDS CONSULTORES CÍA. LTDA.
                            </div>
                            <div className="text-[10px] text-slate-400">
                              RUC: 1792458921001 · Matriz: Quito, Ecuador
                            </div>
                          </div>
                          <div className="text-left sm:text-right">
                            <span className="text-[10px] bg-sky-500/20 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded font-mono font-bold block sm:inline-block">
                              FACTURA ELECTRÓNICA
                            </span>
                            <div className="text-xs font-mono font-bold text-white mt-1">
                              N° {selectedInvoicePreview.numeroFactura}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                          <div>
                            <span className="text-slate-400 block text-[10px]">
                              Fecha de Emisión:
                            </span>
                            <strong className="text-white">
                              {selectedInvoicePreview.fechaFactura}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">
                              Estado Documental:
                            </span>
                            <strong className="text-emerald-400 uppercase">
                              {selectedInvoicePreview.estadoDocumental ===
                              "registrada"
                                ? "Registrada SRI"
                                : "Pendiente"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">
                              Archivo de Respaldo:
                            </span>
                            <strong className="text-sky-300 truncate block">
                              {selectedInvoicePreview.nombreArchivo ||
                                "factura.pdf"}
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* Cliente Datos */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Datos del Alumno / Receptor
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-slate-500 text-[11px]">
                              Razón Social / Nombres:
                            </span>
                            <div className="font-bold text-slate-900">
                              {client
                                ? `${client.nombres} ${client.apellidos}`
                                : "Consumidor Final"}
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[11px]">
                              Identificación (RUC/CI):
                            </span>
                            <div className="font-mono font-bold text-slate-900">
                              {client?.cedula || "9999999999"}
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[11px]">
                              Correo Electrónico:
                            </span>
                            <div className="text-slate-700">
                              {client?.correo || "-"}
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[11px]">
                              Teléfono:
                            </span>
                            <div className="text-slate-700">
                              {client?.telefono || "-"}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Tabla de Rubros Facturados */}
                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                            <tr>
                              <th className="py-2.5 px-3">
                                Descripción del Servicio Educativo
                              </th>
                              <th className="py-2.5 px-3 text-center w-16">
                                Cant.
                              </th>
                              <th className="py-2.5 px-3 text-right w-24">
                                P. Unitario
                              </th>
                              <th className="py-2.5 px-3 text-right w-24">
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            <tr>
                              <td className="py-2.5 px-3">
                                <span className="font-bold text-slate-900 block">
                                  {product?.nombre ||
                                    "Capacitación Profesional y Certificación"}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Matrícula y colegiatura académica
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">
                                1
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono">
                                $
                                {(selectedInvoicePreview.monto || 0).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                                $
                                {(selectedInvoicePreview.monto || 0).toFixed(2)}
                              </td>
                            </tr>
                          </tbody>
                          <tfoot className="bg-slate-50 border-t border-slate-200 font-medium text-slate-700">
                            <tr>
                              <td
                                colSpan={3}
                                className="py-1.5 px-3 text-right text-[11px]"
                              >
                                Subtotal 0% (Educación Exenta):
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                                $
                                {(selectedInvoicePreview.monto || 0).toFixed(2)}
                              </td>
                            </tr>
                            <tr>
                              <td
                                colSpan={3}
                                className="py-1.5 px-3 text-right text-[11px]"
                              >
                                IVA 0%:
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono text-slate-500">
                                $0.00
                              </td>
                            </tr>
                            <tr className="border-t border-slate-200 font-bold bg-slate-100 text-slate-900">
                              <td
                                colSpan={3}
                                className="py-2 px-3 text-right text-xs"
                              >
                                VALOR TOTAL FACTURADO:
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-sm font-black text-emerald-700">
                                $
                                {(selectedInvoicePreview.monto || 0).toFixed(2)}{" "}
                                USD
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>

                      {selectedInvoicePreview.observaciones && (
                        <div className="p-3 bg-slate-50 rounded-xl text-slate-600 border border-slate-200 text-[11px]">
                          <strong className="text-slate-800 block mb-0.5">
                            Observaciones:
                          </strong>
                          {selectedInvoicePreview.observaciones}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* --- COMPROBANTE / VOUCHER VISOR --- */
                    <div className="space-y-4">
                      {voucherImageUrl ? (
                        <div className="space-y-3">
                          <div className="p-3 bg-slate-900/5 rounded-2xl border border-slate-200 flex flex-col items-center justify-center">
                            <img
                              src={voucherImageUrl}
                              alt="Comprobante de pago adjunto"
                              className="max-h-72 w-auto object-contain rounded-xl shadow-xs border border-slate-200 bg-white"
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-600 p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <div className="flex items-center gap-2 truncate">
                              <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span className="font-semibold text-slate-800 truncate">
                                {associatedVoucher?.nombreArchivo ||
                                  "Comprobante_Pago.png"}
                              </span>
                            </div>
                            <a
                              href={voucherImageUrl}
                              download={
                                associatedVoucher?.nombreArchivo ||
                                "Comprobante_Pago.png"
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 text-white rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-2xs shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Descargar</span>
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl space-y-2">
                          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                          <div className="font-bold text-slate-700">
                            Respaldo de comprobante registrado digitalmente
                          </div>
                          <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                            Este registro cuenta con respaldo de transacción
                            bancaria vinculada:
                          </p>
                          {associatedPayment && (
                            <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl text-left text-xs max-w-md mx-auto space-y-1">
                              <div className="flex justify-between">
                                <span className="text-slate-500">
                                  N° Transacción:
                                </span>
                                <strong className="font-mono text-slate-900">
                                  {associatedPayment.numeroTransaccion || "S/N"}
                                </strong>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">
                                  Banco / Entidad:
                                </span>
                                <strong className="text-slate-900">
                                  {associatedPayment.bancoOrigen || "Banco"}
                                </strong>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">
                                  Monto Acreditado:
                                </span>
                                <strong className="text-emerald-700 font-bold">
                                  ${associatedPayment.monto.toFixed(2)}
                                </strong>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">
                                  Fecha de Pago:
                                </span>
                                <strong className="text-slate-800">
                                  {associatedPayment.fechaPago}
                                </strong>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs"
                    title="Imprimir o guardar PDF del documento"
                  >
                    <Printer className="w-4 h-4 text-slate-600" />
                    <span>Imprimir / PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedInvoicePreview(null)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
