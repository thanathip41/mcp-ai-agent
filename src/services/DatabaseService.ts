import { DB } from 'tspace-mysql';

const ALLOWED_TABLES = [
  "users",
] as const;

const FORBIDDEN_SQL =
  /\b(INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|CALL|LOAD|OUTFILE|DUMPFILE|LOCK|UNLOCK)\b/i;

export class DatabaseService {

  async listTables(): Promise<string[]> {
    const rows = await new DB().dd().getTables()

    const existing = new Set(
      rows.map(row => row)
    );

    return ALLOWED_TABLES.filter(table => existing.has(table));
  }

  async describeTable(table: string): Promise<unknown> {
    const normalized = this.getAllowedTable(table);

    const columns = await new DB().dd().table(normalized).getColumns()

    const indexes = await new DB().dd().table(normalized).getIndexes()

    return {
      table: normalized,
      columns,
      indexes
    };
  }

  async query(
    sql: string
  ): Promise<{
    columns: string[];
    rows: unknown[];
    rowCount: number;
  }> {
    const normalized = sql.trim().replace(/;+\s*$/, "");

    this.validateBasicSQL(normalized);

    const limited = `
      SELECT *
      FROM (${normalized}) AS results
      LIMIT 100
    `;

    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const queryPromise = new DB().dd().query(limited);

      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Database query timeout"));
        }, 1000 * 60);
      });

      const rows = await Promise.race([
        queryPromise,
        timeoutPromise
      ]) as any[]

      if (!Array.isArray(rows)) {
        throw new Error("Unexpected database result");
      }

      const safeRows = rows.slice(0, 100);

      return {
        columns: Object.keys(safeRows[0]),
        rows: safeRows,
        rowCount: safeRows.length
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private getAllowedTable(table: string): string {
    if (!/^[A-Za-z0-9_]+$/.test(table)) {
      throw new Error("Invalid table name");
    }

    const normalized = table.toLowerCase();

    const allowed = ALLOWED_TABLES.find(
      item => item === normalized
    );

    if (!allowed) {
      throw new Error(`Table '${table}' is not allowed`);
    }

    return allowed;
  }

  private validateBasicSQL(sql: string): void {
    if (!sql) {
      throw new Error("SQL is required");
    }

    if (sql.length > 5000) {
      throw new Error("SQL exceeds maximum length");
    }

    if (sql.includes(";")) {
      throw new Error("Multiple SQL statements are not allowed");
    }

    if (!/^SELECT\b/i.test(sql)) {
      throw new Error("Only SELECT queries are allowed");
    }

    if (/--|\/\*|\*\/|#/.test(sql)) {
      throw new Error("SQL comments are not allowed");
    }

    if (FORBIDDEN_SQL.test(sql)) {
      throw new Error("Forbidden SQL operation");
    }

    if (/\bINTO\b/i.test(sql)) {
      throw new Error("SELECT INTO is not allowed");
    }

    if (/\bFOR\s+(UPDATE|SHARE)\b/i.test(sql)) {
      throw new Error("Locking queries are not allowed");
    }

    if (/\bLOCK\s+IN\s+SHARE\s+MODE\b/i.test(sql)) {
      throw new Error("Locking queries are not allowed");
    }
  }
}
