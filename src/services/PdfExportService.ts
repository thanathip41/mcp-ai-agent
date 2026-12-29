
import PDFDocument from "pdfkit";
import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";

interface PdfColumn {
    header: string;
    key: string;
    width?: number;
}

interface ExportPdfOptions {
    filename: string;
    title?: string;
    subtitle?: string;
    content?: string;
    data?: Record<string, unknown>[];
    columns?: PdfColumn[];
    pageSize?: "A4" | "A3" | "LETTER";
    orientation?: "portrait" | "landscape";
}

export class PdfExportService {

    private readonly exportDir = path.resolve("storage/exports");

    async exportPdf(options: ExportPdfOptions) {

        const {
            filename,
            title,
            subtitle,
            content,
            data = [],
            columns,
            pageSize = "A4",
            orientation = "portrait"
        } = options;

        await fs.mkdir(this.exportDir, { recursive: true });

        const safeFilename = path.basename(filename, ".pdf")
            .replace(/[^a-zA-Z0-9_-]/g, "_");

        const fileId = crypto.randomUUID();
        const outputFilename = `${safeFilename}_${fileId}.pdf`;
        const filePath = path.join(this.exportDir, outputFilename);

        const doc = new PDFDocument({
            size: pageSize,
            layout: orientation,
            margin: 40,
            bufferPages: false
        });

        const stream = (await import("node:fs"))
            .createWriteStream(filePath, { flags: "wx" });

        doc.pipe(stream);

        try {

            // Title
            if (title) {
                doc.fontSize(20)
                    .font("Helvetica-Bold")
                    .text(title, { align: "center" })
                    .moveDown(0.5);
            }

            // Subtitle
            if (subtitle) {
                doc.fontSize(11)
                    .font("Helvetica")
                    .text(subtitle, { align: "center" })
                    .moveDown();
            }

            // Content
            if (content) {
                doc.fontSize(11)
                    .font("Helvetica")
                    .text(content, {
                        align: "left",
                        lineGap: 4
                    })
                    .moveDown();
            }

            // Table
            if (data.length > 0) {

                const tableColumns: PdfColumn[] = columns ??
                    Object.keys(data[0]).map(key => ({
                        header: key,
                        key,
                        width: 100
                    }));

                const pageWidth = doc.page.width - 80;
                const totalWidth = tableColumns.reduce(
                    (sum, column) => sum + (column.width ?? 100),
                    0
                );

                const widths = tableColumns.map(column =>
                    (column.width ?? 100) / totalWidth * pageWidth
                );

                const drawHeader = () => {
                    let x = 40;
                    const y = doc.y;

                    doc.font("Helvetica-Bold").fontSize(9);

                    tableColumns.forEach((column, index) => {
                        doc.text(
                            column.header,
                            x,
                            y,
                            { width: widths[index] }
                        );

                        x += widths[index];
                    });

                    doc.moveDown(1.5);
                    doc.font("Helvetica").fontSize(9);
                };

                drawHeader();

                for (const row of data) {

                    const values = tableColumns.map(column =>
                        String(row[column.key] ?? "")
                    );

                    const rowHeight = Math.max(
                        ...values.map((value, index) =>
                            doc.heightOfString(value, {
                                width: widths[index] - 8
                            })
                        ),
                        14
                    ) + 8;

                    if (doc.y + rowHeight > doc.page.height - 40) {
                        doc.addPage();
                        drawHeader();
                    }

                    const y = doc.y;
                    let x = 40;

                    values.forEach((value, index) => {
                        doc.text(
                            value,
                            x,
                            y,
                            {
                                width: widths[index] - 8,
                                height: rowHeight,
                                ellipsis: true
                            }
                        );

                        x += widths[index];
                    });

                    doc.y = y + rowHeight;

                    doc.moveTo(40, doc.y)
                        .lineTo(doc.page.width - 40, doc.y)
                        .strokeColor("#dddddd")
                        .stroke();
                }
            }

            doc.end();

            await new Promise<void>((resolve, reject) => {
                stream.on("finish", resolve);
                stream.on("error", reject);
                doc.on("error", reject);
            });

            return {
                success: true,
                filename: outputFilename,
                downloadUrl: `/download/${fileId}`,
                filePath
            };

        } catch (error) {

            doc.destroy();

            await fs.unlink(filePath).catch(() => {});

            throw error;
        }
    }
}
