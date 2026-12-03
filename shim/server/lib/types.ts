// What Spaka gives a module, as far as these modules use it (the server-modules skill).
export type Row = Record<string, unknown>;

export type DataApi = {
  list(datasource: string): Promise<Row[]>;
  add(datasource: string, fields: Record<string, unknown>): Promise<{ id: string } | { problems: string[] }>;
  set(datasource: string, id: string, fields: Record<string, unknown>): Promise<void>;
};

export type SqlApi = {
  all(query: string, ...params: unknown[]): Promise<Row[]>;
  get(query: string, ...params: unknown[]): Promise<Row | undefined>;
  run(query: string, ...params: unknown[]): Promise<{ changes: number }>;
};

export type Env = Record<string, string | undefined>;

export type Context = { env: Env; data: DataApi; sql: SqlApi; request?: Request };

export type Fields = Record<string, string | string[]>;
