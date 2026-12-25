
import ExcelJS from "exceljs";
import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";

interface ExcelColumn {
  header: string;
  key: string;
  width?: number;
}

interface ExportExcelOptions {
  filename: string;
  sheetName?: string;
  data: Record<string, unknown>[];
  columns?: ExcelColumn[];
}

export class ExcelExportService {
  private readonly exportDir = path.resolve("storage/exports");

  async exportExcel(options: ExportExcelOptions) {
    const { filename, sheetName = "Sheet1", data } = options;

    await fs.mkdir(this.exportDir, { recursive: true });

    const safeFilename = path.basename(filename, ".xlsx")
      .replace(/[^a-zA-Z0-9_-]/g, "_");

    const fileId = crypto.randomUUID();
    const outputFilename = `${safeFilename}_${fileId}.xlsx`;
    const filePath = path.join(this.exportDir, outputFilename);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);

    const columns: ExcelColumn[] = options.columns ??
      Object.keys(data[0] ?? {}).map(key => ({
        header: key,
        key,
        width: 25
      }));

    worksheet.columns = columns.map(column => ({
      header: column.header,
      key: column.key,
      width: column.width ?? 25
    }));

    worksheet.addRows(data);

    worksheet.getRow(1).font = {
      bold: true
    };

    worksheet.autoFilter = {
      from: "A1",
      to: worksheet.getCell(1, columns.length).address
    };

    worksheet.views = [
      { state: "frozen", ySplit: 1 }
    ];

    console.log({ filePath })
    await workbook.xlsx.writeFile(filePath);

    return {
      success: true,
      filename: outputFilename,
      downloadUrl: `/download/${fileId}`,
      totalRows: data.length,
      filePath
    };
  }
}
