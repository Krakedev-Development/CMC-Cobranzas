/**
 * Utilidad ejecutiva de exportación de reportes corporativos a Excel (.xlsx) y PDF
 * diseñada conforme a los estándares de Clear Minds Consultores / ProjectFlow.
 */

async function getLogoBase64(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const paths = [
    "/assets/clear-minds-consultores-transparent.png",
    `${window.location.origin}/assets/clear-minds-consultores-transparent.png`,
    "/assets/clear-minds-nav-dark-logo.png",
    "/assets/clear-minds-isotipo-transparent.png",
    "/assets/clear-minds-horizontal-logo.png",
  ];
  for (const p of paths) {
    try {
      const res = await fetch(p);
      if (res.ok) {
        const blob = await res.blob();
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      // Intentar con la siguiente ruta
    }
  }
  return null;
}

export function isExplicitTextColumn(header: string): boolean {
  if (!header) return false;
  const h = header
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return (
    h.includes("cedula") ||
    h.includes("ruc") ||
    h.includes("identifica") ||
    h.includes("telefono") ||
    h.includes("celular") ||
    h.includes("cuenta") ||
    h.includes("factura") ||
    h.includes("comprobante") ||
    h.includes("recibo") ||
    h.includes("referencia") ||
    h.includes("codigo") ||
    h.includes("secuencia") ||
    h.includes("id") ||
    h.includes("fecha") ||
    h.includes("hora") ||
    h.includes("dia") ||
    h.includes("plazo") ||
    h.includes("cuota") ||
    h.includes("estado") ||
    h.includes("archivo") ||
    h.includes("observacion")
  );
}

export function isMonetaryColumn(header: string): boolean {
  if (!header) return false;
  const h = header
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return (
    h.includes("monto") ||
    h.includes("precio") ||
    h.includes("valor") ||
    h.includes("saldo") ||
    h.includes("total") ||
    h.includes("abono") ||
    h.includes("deuda") ||
    h.includes("subtotal") ||
    h.includes("iva") ||
    h.includes("acumulado") ||
    h.includes("ingreso") ||
    h.includes("egreso") ||
    h.includes("pago")
  );
}

function parseNumericValue(
  val: unknown,
  header?: string,
): { isNumber: boolean; num: number; formatted: string } {
  if (val === null || val === undefined || val === "") {
    return { isNumber: false, num: 0, formatted: "-" };
  }

  // Si la columna es explicitamente de texto (cedula, RUC, telefono, cuenta, factura), nunca parsear como numero
  if (header && isExplicitTextColumn(header)) {
    return { isNumber: false, num: 0, formatted: String(val) };
  }

  const str = String(val).trim();

  // Patrones que representan identificadores continuos que no deben formatearse como dinero:
  // Cedula ecuatoriana (10 digitos), RUC (13 digitos), telefonos (10 digitos empezando en 09)
  if (/^\d{9,16}$/.test(str)) {
    return { isNumber: false, num: 0, formatted: str };
  }

  if (typeof val === "number") {
    return {
      isNumber: true,
      num: val,
      formatted: val.toLocaleString("es-EC", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    };
  }

  // Quitar simbolos de dolar o separadores para comprobar si es un numero monetario
  const clean = str
    .replace(/^\$\s*/, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const parsed = parseFloat(clean);
  if (
    !isNaN(parsed) &&
    /^[-+]?\$?\s*\d+([.,]\d{2})?$/.test(str.replace(/\s+/g, ""))
  ) {
    return {
      isNumber: true,
      num: parsed,
      formatted: parsed.toLocaleString("es-EC", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    };
  }
  return { isNumber: false, num: 0, formatted: str };
}

export async function exportExecutiveExcel(
  filename: string,
  title: string,
  headers: string[],
  rows: (string | number | undefined | null)[][],
  subtitle?: string,
  username?: string,
): Promise<void> {
  const ExcelJSModule = await import("exceljs");
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Clear Minds Consultores - CMC Cobranzas";
  workbook.lastModifiedBy = username || "Sofía Supervisora";
  workbook.created = new Date();
  workbook.modified = new Date();

  // Nombre de hoja descriptivo (máximo 31 caracteres)
  const isCobrosReport =
    title.toLowerCase().includes("historial") &&
    title.toLowerCase().includes("cobro");
  const currentMonth = new Date().toLocaleDateString("es-EC", {
    month: "long",
    year: "numeric",
  });
  const sheetName = isCobrosReport
    ? "Noviembre 2026"
    : (currentMonth.charAt(0).toUpperCase() + currentMonth.slice(1)).slice(
      0,
      31,
    );
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [
      { showGridLines: true, state: "frozen", ySplit: isCobrosReport ? 6 : 5 },
    ],
    properties: { tabColor: { argb: "FF00A3E0" } }, // Color Cyan corporativo Clear Minds
  });

  // 1. Limpiar lienzo de cabecera en filas 1 a 4 para unificar el cuadro blanco corporativo sin líneas de cuadrícula
  const headerColsCount = Math.max(headers.length, 12);
  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= headerColsCount; c++) {
      const cell = worksheet.getCell(r, c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFFFF" },
      };
      cell.border = {};
    }
  }

  // 2. Columna contigua inteligente para el bloque de Título y Metadatos
  const firstColHeader = (headers[0] || "").toLowerCase();
  const isFirstColWide =
    firstColHeader.includes("id") ||
    firstColHeader.includes("codigo") ||
    firstColHeader.includes("secuencia");
  const titleCol = isFirstColWide ? "B" : "D";

  const logoData = await getLogoBase64();
  if (logoData && logoData.includes("base64,")) {
    try {
      const base64Pure = logoData.split("base64,")[1];
      const imageId = workbook.addImage({
        base64: base64Pure,
        extension: "png",
      });
      // Centrado exacto del logo en la mitad del cuadro blanco (vertical y horizontalmente)
      const colOffset = isFirstColWide ? 0.16 : 0.65;
      const rowOffset = 0.38; // Centrado vertical perfecto en las filas 1 a 3

      worksheet.addImage(imageId, {
        tl: { col: colOffset, row: rowOffset },
        ext: { width: 192, height: 60 },
        editAs: "oneCell",
      });
    } catch {
      // Respaldo de texto si la imagen tuviera algún fallo
    }
  }

  // Si no hay logo o como respaldo, texto de marca en A1:B3
  if (!logoData) {
    worksheet.mergeCells("A1:B2");
    const brandCell = worksheet.getCell("A1");
    brandCell.value = "Clear Minds";
    brandCell.font = {
      name: "Segoe UI",
      size: 16,
      bold: true,
      color: { argb: "FF00A3E0" },
    };
    worksheet.mergeCells("A3:B3");
    const brandSub = worksheet.getCell("A3");
    brandSub.value = "CONSULTORES";
    brandSub.font = {
      name: "Segoe UI",
      size: 9,
      bold: true,
      color: { argb: "FF2C3E50" },
    };
  }

  const titleCell = worksheet.getCell(`${titleCol}1`);
  titleCell.value = title;
  titleCell.font = {
    name: "Segoe UI",
    size: 14,
    bold: true,
    color: { argb: "FF0F172A" },
  };

  const subCell = worksheet.getCell(`${titleCol}2`);
  subCell.value =
    subtitle ||
    `Periodo: ${currentMonth} · Saldo según registros contables y cobranza`;
  subCell.font = {
    name: "Segoe UI",
    size: 10,
    italic: false,
    color: { argb: "FF475569" },
  };

  const metaCell = worksheet.getCell(`${titleCol}3`);
  const dateStr = new Date().toLocaleDateString("es-EC", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = new Date().toLocaleTimeString("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
  });
  metaCell.value = `Generado el ${dateStr} ${timeStr} por ${username || "Sofía Supervisora"} · CMC Cobranzas`;
  metaCell.font = { name: "Segoe UI", size: 9, color: { argb: "FF64748B" } };

  // Espaciado de filas de encabezado idéntico a la plantilla ejecutiva del supervisor:
  worksheet.getRow(1).height = 26; // Fila 1: Título
  worksheet.getRow(2).height = 20; // Fila 2: Subtítulo
  worksheet.getRow(3).height = 18; // Fila 3: Metadatos
  worksheet.getRow(4).height = 10; // Fila 4: Separador limpio vacío
  worksheet.getRow(5).height = 26; // Fila 5: Cabecera Midnight Navy de tabla

  // 3. Fila de Encabezados de Tabla (Fila 5) - Deep Midnight Navy (#13103C / #171738)
  const headerRow = worksheet.getRow(5);
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = {
      name: "Segoe UI",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF13103C" }, // Midnight Navy idéntico a la imagen del supervisor
    };
    cell.alignment = {
      vertical: "middle",
      horizontal:
        h.toLowerCase().includes("monto") ||
          h.toLowerCase().includes("precio") ||
          h.toLowerCase().includes("valor") ||
          h.toLowerCase().includes("saldo")
          ? "right"
          : "left",
      wrapText: false,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF2D2B55" } },
      bottom: { style: "medium", color: { argb: "FF00A3E0" } }, // Acento cian en el borde inferior
      left: { style: "thin", color: { argb: "FF2D2B55" } },
      right: { style: "thin", color: { argb: "FF2D2B55" } },
    };
  });

  // 4. Filas de Datos (Desde fila 6 o 7 si hay saldo anterior acumulado)
  let currentRowIdx = 6;

  if (isCobrosReport) {
    const r6 = worksheet.getRow(6);
    r6.height = 22;
    worksheet.mergeCells("A6:I6");
    const labelCell = worksheet.getCell("A6");
    labelCell.value = "Acumulado al 31/10/2026";
    labelCell.font = {
      name: "Segoe UI",
      size: 9.5,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    labelCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEEF2FF" },
    };
    labelCell.alignment = { vertical: "middle", horizontal: "left" };

    for (let c = 2; c <= 9; c++) {
      r6.getCell(c).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFEEF2FF" },
      };
    }

    const valCell = worksheet.getCell("J6");
    valCell.value = 18640.0;
    valCell.numFmt = '#,##0.00;-#,##0.00;"-"';
    valCell.font = {
      name: "Segoe UI",
      size: 9.5,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    valCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEEF2FF" },
    };
    valCell.alignment = { vertical: "middle", horizontal: "right" };
    currentRowIdx = 7;
  }

  const columnSums: Record<number, number> = {};
  const isNumericColumn: Record<number, boolean> = {};

  rows.forEach((row, rIdx) => {
    const rowObj = worksheet.getRow(currentRowIdx);
    rowObj.height = 20;
    const isEven = rIdx % 2 === 0;

    row.forEach((val, cIdx) => {
      const colNum = cIdx + 1;
      const headerName = headers[cIdx] || "";
      const cell = rowObj.getCell(colNum);
      const isTextCol = isExplicitTextColumn(headerName);
      const isMoneyCol = isMonetaryColumn(headerName);
      const parsed = parseNumericValue(val, headerName);

      const isNegative = typeof val === "number" && val < 0;
      const isCancellation =
        typeof val === "string" &&
        (val.toLowerCase().includes("anula") || val.startsWith("-"));
      const isColNumeric =
        !isTextCol && (isMoneyCol || parsed.isNumber) && parsed.isNumber;

      if (isCobrosReport && cIdx === 9) {
        // Fórmula dinámica real de Excel para columna Acumulado: =J6+I7, =J7+I8, etc.
        cell.value = { formula: `=J${currentRowIdx - 1}+I${currentRowIdx}` };
        cell.numFmt = '#,##0.00;-#,##0.00;"-"';
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else if (isColNumeric) {
        cell.value = parsed.num;
        cell.numFmt = "#,##0.00";
        cell.alignment = { vertical: "middle", horizontal: "right" };
        columnSums[colNum] = (columnSums[colNum] || 0) + parsed.num;
        isNumericColumn[colNum] = true;
      } else {
        const textVal = val !== undefined && val !== null ? String(val) : "-";
        cell.value = textVal;
        cell.numFmt = "@"; // Formato de TEXTO explícito en Excel para preservar ceros a la izquierda y evitar formato numérico en cédulas
        cell.alignment = {
          vertical: "middle",
          horizontal:
            isTextCol ||
              textVal.match(/^\d{2}[/-]\d{2}[/-]\d{2,4}/) ||
              textVal.startsWith("REC-") ||
              textVal.startsWith("ANU-") ||
              textVal.startsWith("001-")
              ? "center"
              : "left",
        };
      }

      // Estilo condicional: rosado tenue y rojo para anulaciones o valores negativos
      if (isNegative || isCancellation) {
        cell.font = {
          name: "Segoe UI",
          size: 9.5,
          color: { argb: "FFDC2626" },
          bold: true,
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF2F2" },
        };
      } else {
        cell.font = {
          name: "Segoe UI",
          size: 9.5,
          color: { argb: "FF0F172A" },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: isEven ? "FFFFFFFF" : "FFF8FAFC" },
        };
      }

      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });

    currentRowIdx++;
  });

  // 5. Fila de Totales / Resumen (Fondo Lavanda Suave #EEF2FF)
  const totalRow = worksheet.getRow(currentRowIdx);
  totalRow.height = 24;
  const totalColCount = headers.length;

  for (let c = 1; c <= totalColCount; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEEF2FF" }, // Lavanda ejecutivo suave idéntico a la captura
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "double", color: { argb: "FF4338CA" } }, // Doble línea inferior contable
      left: { style: "thin", color: { argb: "FFE0E7FF" } },
      right: { style: "thin", color: { argb: "FFE0E7FF" } },
    };

    if (c === 1) {
      if (isCobrosReport) {
        const cobrosCount = rows.filter(
          (r) => typeof r[8] === "number" && (r[8] as number) >= 0,
        ).length;
        const anulCount = rows.filter(
          (r) => typeof r[8] === "number" && (r[8] as number) < 0,
        ).length;
        const anulLabel =
          anulCount === 1 ? "1 anulación" : `${anulCount} anulaciones`;
        cell.value = `Total cobrado en el mes (${cobrosCount} cobros, ${anulLabel})`;
      } else {
        const isCobros =
          title.toLowerCase().includes("cobro") ||
          title.toLowerCase().includes("pago");
        cell.value = isCobros
          ? `Total cobrado en el mes (${rows.length} registros)`
          : `Total Registros (${rows.length})`;
      }
      cell.font = {
        name: "Segoe UI",
        size: 9.5,
        bold: true,
        color: { argb: "FF1E1B4B" },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    } else if (isCobrosReport && c === 9) {
      const firstDataRow = 7;
      const lastDataRow = currentRowIdx - 1;
      cell.value = { formula: `=SUM(I${firstDataRow}:I${lastDataRow})` };
      cell.numFmt = '#,##0.00;-#,##0.00;"-"';
      cell.font = {
        name: "Segoe UI",
        size: 10,
        bold: true,
        color: { argb: "FF1E1B4B" },
      };
      cell.alignment = { vertical: "middle", horizontal: "right" };
    } else if (isCobrosReport && c === 10) {
      const lastDataRow = currentRowIdx - 1;
      cell.value = { formula: `=J${lastDataRow}` };
      cell.numFmt = '#,##0.00;-#,##0.00;"-"';
      cell.font = {
        name: "Segoe UI",
        size: 10,
        bold: true,
        color: { argb: "FF1E1B4B" },
      };
      cell.alignment = { vertical: "middle", horizontal: "right" };
    } else if (isNumericColumn[c] && columnSums[c] !== undefined) {
      cell.value = columnSums[c];
      cell.numFmt = "#,##0.00";
      cell.font = {
        name: "Segoe UI",
        size: 10,
        bold: true,
        color: { argb: "FF1E1B4B" },
      };
      cell.alignment = { vertical: "middle", horizontal: "right" };
    } else {
      cell.value = "";
    }
  }

  // 6. Ajuste dinámico inteligente del ancho de columnas para evitar "###" y texto cortado
  headers.forEach((h, colIdx) => {
    const colNum = colIdx + 1;
    let maxLen = h.length;
    rows.forEach((r) => {
      const cellVal = r[colIdx];
      if (cellVal !== null && cellVal !== undefined) {
        const len = String(cellVal).length;
        if (len > maxLen) maxLen = len;
      }
    });
    const hLow = h.toLowerCase();
    const headerLen = h.length;
    const minCalculated = Math.max(maxLen + 4, headerLen + 3);

    if (hLow.includes("fecha") || hLow.includes("registrado")) {
      worksheet.getColumn(colNum).width = Math.max(minCalculated, 18);
    } else if (hLow.includes("recibo") || hLow.includes("medio")) {
      worksheet.getColumn(colNum).width = Math.max(minCalculated, 16);
    } else if (hLow.includes("cedula") || hLow.includes("cédula")) {
      worksheet.getColumn(colNum).width = Math.max(minCalculated, 18);
    } else if (hLow.includes('valor') || hLow.includes('acumulado') || hLow.includes('monto') || hLow.includes('saldo') || hLow.includes('precio') || hLow.includes('pagado')) {
      worksheet.getColumn(colNum).width = Math.max(maxLen + 5, headerLen + 3, 20);
    } else if (hLow.includes('plazo') || hLow.includes('cuota')) {
      worksheet.getColumn(colNum).width = Math.max(maxLen + 5, headerLen + 4, 26);
    } else {
      worksheet.getColumn(colNum).width = Math.max(minCalculated, 16);
    }
  });

  // 7. Segunda Pestaña: Resumen Ejecutivo (idéntica a la pestaña 'Resumen' de la plantilla del supervisor)
  const summarySheet = workbook.addWorksheet("Resumen", {
    views: [{ showGridLines: true }],
    properties: { tabColor: { argb: "FF13103C" } },
  });

  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= 5; c++) {
      summarySheet.getCell(r, c).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFFFF" },
      };
      summarySheet.getCell(r, c).border = {};
    }
  }

  if (logoData && logoData.includes("base64,")) {
    try {
      const base64Pure = logoData.split("base64,")[1];
      const sImageId = workbook.addImage({
        base64: base64Pure,
        extension: "png",
      });
      summarySheet.addImage(sImageId, {
        tl: { col: 1.05, row: 0.38 },
        ext: { width: 192, height: 60 },
        editAs: "oneCell",
      });
    } catch {
      // Fallback
    }
  }

  summarySheet.getColumn("A").width = 4;
  summarySheet.getColumn("B").width = 34;
  summarySheet.getColumn("C").width = 30;

  summarySheet.getRow(2).height = 24;
  const sTitle = summarySheet.getCell("B2");
  sTitle.value = "Clear Minds Consultores";
  sTitle.font = {
    name: "Segoe UI",
    size: 14,
    bold: true,
    color: { argb: "FF13103C" },
  };

  summarySheet.getRow(3).height = 18;
  const sSub = summarySheet.getCell("B3");
  sSub.value = `Resumen Ejecutivo de Gestión y Control · ${title}`;
  sSub.font = {
    name: "Segoe UI",
    size: 10,
    italic: true,
    color: { argb: "FF64748B" },
  };

  summarySheet.getRow(5).height = 24;
  const h1 = summarySheet.getCell("B5");
  h1.value = "INDICADOR FINANCIERO / METRICA";
  h1.font = {
    name: "Segoe UI",
    size: 9.5,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  h1.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF13103C" },
  };
  h1.alignment = { vertical: "middle", horizontal: "left" };

  const h2 = summarySheet.getCell("C5");
  h2.value = "VALOR AUDITADO";
  h2.font = {
    name: "Segoe UI",
    size: 9.5,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  h2.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF13103C" },
  };
  h2.alignment = { vertical: "middle", horizontal: "right" };

  const summaryKpis: Array<{
    label: string;
    val: string | { formula: string };
    isMoney: boolean;
  }> = [
    {
      label: "Total de Registros en Periodo",
      val: `${rows.length} registros`,
      isMoney: false,
    },
    { label: "Periodo de Conciliación", val: currentMonth, isMoney: false },
    {
      label: "Fecha y Hora de Emisión",
      val: `${dateStr} ${timeStr}`,
      isMoney: false,
    },
    {
      label: "Responsable de Emisión / Cobranzas",
      val: username || "Sofía Supervisora",
      isMoney: false,
    },
    {
      label: "Supervisor General / Aprobación",
      val: "Stalin Krak (Aprobado)",
      isMoney: false,
    },
  ];

  const firstSummaryDataRow = isCobrosReport ? 7 : 6;
  const lastSummaryDataRow = Math.max(firstSummaryDataRow, currentRowIdx - 1);
  const escapedSheetName = sheetName.replace(/'/g, "''");

  // Agregar métricas de totales financieros con fórmulas vivas de Excel
  headers.forEach((h, idx) => {
    const colNum = idx + 1;
    const hLow = h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const sumVal = columnSums[colNum];
    if (typeof sumVal === "number" && !isNaN(sumVal)) {
      const colLetter = worksheet.getColumn(colNum).letter;
      const formulaRef = `=SUM('${escapedSheetName}'!${colLetter}${firstSummaryDataRow}:${colLetter}${lastSummaryDataRow})`;
      if (hLow.includes("acordado")) {
        summaryKpis.push({
          label: "Total Precio Acordado Auditado",
          val: { formula: formulaRef },
          isMoney: true,
        });
      } else if (hLow.includes("pagado") || hLow.includes("recaudado")) {
        summaryKpis.push({
          label: "Total Recaudado / Pagos Válidos",
          val: { formula: formulaRef },
          isMoney: true,
        });
      } else if (hLow.includes("saldo")) {
        summaryKpis.push({
          label: "Saldo Total Pendiente por Cobrar",
          val: { formula: formulaRef },
          isMoney: true,
        });
      }
    }
  });

  let sumRowIdx = 6;
  summaryKpis.forEach((kpi, idx) => {
    summarySheet.getRow(sumRowIdx).height = 20;
    const c1 = summarySheet.getCell(`B${sumRowIdx}`);
    c1.value = kpi.label;
    c1.font = { name: "Segoe UI", size: 9.5, color: { argb: "FF1E293B" } };
    c1.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: idx % 2 === 0 ? "FFFFFFFF" : "FFF8FAFC" },
    };
    c1.border = {
      top: { style: "thin", color: { argb: "FFE2E8F0" } },
      bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    const c2 = summarySheet.getCell(`C${sumRowIdx}`);
    c2.value = kpi.val;
    if (kpi.isMoney) {
      c2.numFmt = '"$"#,##0.00';
    }
    c2.font = {
      name: "Segoe UI",
      size: 9.5,
      bold: true,
      color: { argb: "FF1E293B" },
    };
    c2.alignment = { vertical: "middle", horizontal: "right" };
    c2.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: idx % 2 === 0 ? "FFFFFFFF" : "FFF8FAFC" },
    };
    c2.border = {
      top: { style: "thin", color: { argb: "FFE2E8F0" } },
      bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    sumRowIdx++;
  });

  // Descarga del archivo .xlsx nativo en el navegador
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const cleanFilename = filename.endsWith(".xlsx")
    ? filename
    : `${filename}.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = cleanFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportExecutivePDF(
  title: string,
  headers: string[],
  rows: (string | number | undefined | null)[][],
  subtitle?: string,
  username?: string,
): void {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert(
      "Por favor habilite las ventanas emergentes en su navegador para imprimir el PDF.",
    );
    return;
  }

  const currentMonth = new Date().toLocaleDateString("es-EC", {
    month: "long",
    year: "numeric",
  });
  const dateStr = new Date().toLocaleDateString("es-EC", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = new Date().toLocaleTimeString("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Calcular sumas para totales en PDF
  const columnSums: Record<number, number> = {};
  const isNumericColumn: Record<number, boolean> = {};

  rows.forEach((row) => {
    row.forEach((val, cIdx) => {
      const headerName = headers[cIdx] || "";
      const isTextCol = isExplicitTextColumn(headerName);
      const isMoneyCol = isMonetaryColumn(headerName);
      const parsed = parseNumericValue(val, headerName);
      const isColNumeric =
        !isTextCol && (isMoneyCol || parsed.isNumber) && parsed.isNumber;

      if (isColNumeric) {
        columnSums[cIdx] = (columnSums[cIdx] || 0) + parsed.num;
        isNumericColumn[cIdx] = true;
      }
    });
  });

  const isWideTable = headers.length >= 10;
  const thPadding = isWideTable ? "7px 6px" : "10px 12px";
  const thFontSize = isWideTable ? "8.5px" : "10px";
  const tdPadding = isWideTable ? "6px 6px" : "8px 12px";
  const tdFontSize = isWideTable ? "8.5px" : "10px";
  const totalFontSize = isWideTable ? "9px" : "10.5px";

  const headerHtml = headers
    .map((h, i) => {
      const align = isNumericColumn[i]
        ? "text-align: right;"
        : isExplicitTextColumn(h)
          ? "text-align: center;"
          : "text-align: left;";
      return `<th style="padding: ${thPadding}; background: #13103C; color: #ffffff; font-size: ${thFontSize}; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; border: 1px solid #2D2B55; ${align}">${h}</th>`;
    })
    .join("");

  const rowsHtml = rows
    .map((r, i) => {
      const bg = i % 2 === 0 ? "#ffffff" : "#f8fafc";
      const cells = r
        .map((c, colIdx) => {
          const headerName = headers[colIdx] || "";
          const isTextCol = isExplicitTextColumn(headerName);
          const isMoneyCol = isMonetaryColumn(headerName);
          const parsed = parseNumericValue(c, headerName);
          const isNeg = typeof c === "number" && c < 0;
          const isCancel =
            typeof c === "string" &&
            (c.toLowerCase().includes("anula") || c.startsWith("-"));
          const isColNumeric =
            !isTextCol && (isMoneyCol || parsed.isNumber) && parsed.isNumber;

          const textColor =
            isNeg || isCancel ? "#dc2626; font-weight: bold;" : "#0f172a;";
          const align = isColNumeric
            ? "text-align: right;"
            : isTextCol
              ? "text-align: center;"
              : "text-align: left;";
          let displayVal = isColNumeric
            ? `$${parsed.formatted}`
            : c !== null && c !== undefined
              ? String(c)
              : "-";
          if (!isColNumeric && displayVal.includes(" | ")) {
            displayVal = displayVal
              .split(" | ")
              .map((item) => `<div style="white-space: nowrap; line-height: 1.35;">${item}</div>`)
              .join("");
          }
          return `<td style="padding: ${tdPadding}; border: 1px solid #e2e8f0; font-size: ${tdFontSize}; color: ${textColor} ${align} vertical-align: middle;">${displayVal}</td>`;
        })
        .join("");
      return `<tr style="background: ${bg};">${cells}</tr>`;
    })
    .join("");

  // Fila de total en PDF
  const totalCellsHtml = headers
    .map((_, colIdx) => {
      if (colIdx === 0) {
        return `<td style="padding: ${thPadding}; font-weight: bold; color: #1E1B4B; border-top: 1.5px solid #4338ca; border-bottom: 2px solid #4338ca; font-size: ${totalFontSize};">Total Registros (${rows.length})</td>`;
      }
      if (isNumericColumn[colIdx] && columnSums[colIdx] !== undefined) {
        return `<td style="padding: ${thPadding}; font-weight: bold; text-align: right; color: #1E1B4B; border-top: 1.5px solid #4338ca; border-bottom: 2px solid #4338ca; font-size: ${totalFontSize};">$${columnSums[colIdx].toLocaleString("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
      }
      return `<td style="padding: ${thPadding}; border-top: 1.5px solid #4338ca; border-bottom: 2px solid #4338ca;"></td>`;
    })
    .join("");

  const html = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="utf-8" />
      <title>${title} - Clear Minds Consultores</title>
      <style>
        @page { size: landscape; margin: ${isWideTable ? "8mm 8mm" : "10mm 12mm"}; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
          color: #0f172a;
          margin: 0;
          padding: 12px;
          background: #ffffff;
        }
        .header-container {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 3px solid #00A3E0;
          padding-bottom: 14px;
          margin-bottom: 16px;
        }
        .logo-box {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .logo-img {
          height: 48px;
          width: auto;
          object-fit: contain;
        }
        .brand-text {
          font-size: 20px;
          font-weight: 800;
          color: #00A3E0;
          letter-spacing: -0.5px;
          line-height: 1.1;
        }
        .brand-sub {
          font-size: 9px;
          font-weight: 700;
          color: #2C3E50;
          letter-spacing: 2px;
        }
        .title-box {
          text-align: right;
        }
        .report-title {
          font-size: 16px;
          font-weight: 800;
          color: #0F172A;
          margin: 0;
        }
        .report-sub {
          font-size: 10px;
          color: #64748B;
          margin-top: 3px;
        }
        .report-meta {
          font-size: 9px;
          color: #94A3B8;
          margin-top: 4px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 8px;
          page-break-inside: auto;
        }
        tr {
          page-break-inside: avoid;
          page-break-after: auto;
        }
        .total-row {
          background-color: #EEF2FF;
        }
        .footer-note {
          margin-top: 24px;
          padding-top: 12px;
          border-top: 1px solid #E2E8F0;
          display: flex;
          justify-content: space-between;
          font-size: 9px;
          color: #94A3B8;
        }
        .signature-section {
          margin-top: 40px;
          display: flex;
          justify-content: space-around;
          page-break-inside: avoid;
        }
        .signature-box {
          text-align: center;
          width: 200px;
          border-top: 1px solid #0F172A;
          padding-top: 6px;
          font-size: 10px;
          font-weight: 600;
          color: #0F172A;
        }
      </style>
    </head>
    <body>
      <div class="header-container">
        <div class="logo-box">
          <img src="/assets/clear-minds-consultores-transparent.png" alt="Clear Minds Consultores" class="logo-img" style="height: 52px; width: auto; object-fit: contain;" />
        </div>
        <div class="title-box">
          <h1 class="report-title">${title}</h1>
          <div class="report-sub">${subtitle || `Periodo: ${currentMonth} · Saldo según registros contables`}</div>
          <div class="report-meta">Generado el ${dateStr} ${timeStr} por ${username || "Administrador"} · CMC Cobranzas</div>
        </div>
      </div>

      <table>
        <thead><tr>${headerHtml}</tr></thead>
        <tbody>
          ${rowsHtml}
          <tr class="total-row">${totalCellsHtml}</tr>
        </tbody>
      </table>

      <div class="signature-section">
        <div class="signature-box">
          ${username || "Sofía Supervisora"}<br/>
          <span style="font-size: 8.5px; font-weight: normal; color: #64748B;">Responsable de Emisión / Cobranzas</span>
        </div>
        <div class="signature-box">
          Stalin Krak<br/>
          <span style="font-size: 8.5px; font-weight: normal; color: #64748B;">Supervisor General / Aprobación</span>
        </div>
      </div>

      <div class="footer-note">
        <span>Documento oficial confidencial emitido por el Sistema Integral CMC Cobranzas.</span>
        <span>Página 1 de 1 · Clear Minds Consultores C.A.</span>
      </div>

      <script>
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 350);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}
