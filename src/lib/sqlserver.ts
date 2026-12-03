import type sqlTypes from "mssql";
import sql from "mssql";

const useTrustedConnection =
  (process.env.MSSQL_TRUSTED_CONNECTION ?? "true").toLowerCase() !== "false";

export { sql };

const globalForSql = globalThis as unknown as {
  mssqlPoolPromise: Promise<sqlTypes.ConnectionPool> | undefined;
};

async function createConnectionPool(): Promise<sqlTypes.ConnectionPool> {
  const server = process.env.MSSQL_SERVER || "localhost";
  const database = process.env.MSSQL_DATABASE || "GroceryStore";

  if (useTrustedConnection) {
    const msnodesql = (await import("mssql/msnodesqlv8")).default;
    const driver = process.env.MSSQL_ODBC_DRIVER || "ODBC Driver 17 for SQL Server";
    const connectionString = `Driver={${driver}};Server=${server};Database=${database};Trusted_Connection=Yes;TrustServerCertificate=Yes;`;
    const pool = new msnodesql.ConnectionPool({
      connectionString,
      pool: { max: 15, min: 0, idleTimeoutMillis: 30000 },
    } as unknown as sqlTypes.config);

    return pool.connect().catch((err) => {
      globalForSql.mssqlPoolPromise = undefined;
      throw err;
    });
  }

  const config: sqlTypes.config = {
    server,
    port: Number(process.env.MSSQL_PORT || "1433"),
    database,
    user: process.env.MSSQL_USER || "sa",
    password: process.env.MSSQL_PASSWORD || "",
    pool: { max: 15, min: 0, idleTimeoutMillis: 30000 },
    options: {
      encrypt: (process.env.MSSQL_ENCRYPT ?? "false").toLowerCase() === "true",
      trustServerCertificate:
        (process.env.MSSQL_TRUST_SERVER_CERTIFICATE ?? "true").toLowerCase() === "true",
    },
  };

  const pool = new sql.ConnectionPool(config);
  return pool.connect().catch((err) => {
    globalForSql.mssqlPoolPromise = undefined;
    throw err;
  });
}

export async function getSqlPool(): Promise<sqlTypes.ConnectionPool> {
  if (!globalForSql.mssqlPoolPromise) {
    globalForSql.mssqlPoolPromise = createConnectionPool();
  }
  const pool = await globalForSql.mssqlPoolPromise;
  if (!pool.connected) {
    globalForSql.mssqlPoolPromise = createConnectionPool();
    return globalForSql.mssqlPoolPromise;
  }
  return pool;
}

export function getSqlConfigSummary() {
  return {
    server: process.env.MSSQL_SERVER || "localhost",
    database: process.env.MSSQL_DATABASE || "GroceryStore",
    authMode: useTrustedConnection
      ? "Windows Authentication (Trusted)"
      : "SQL Authentication",
  };
}
