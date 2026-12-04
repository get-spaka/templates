// What Spaka gives a module, as far as these modules use it (the server-modules skill).
export type DataApi = {
  list(datasource: string): Promise<Record<string, unknown>[]>;
  add(datasource: string, fields: Record<string, unknown>): Promise<{ id: string } | { problems: string[] }>;
  set(datasource: string, id: string, fields: Record<string, unknown>): Promise<void>;
};

export type SqlApi = {
  all(query: string, ...params: unknown[]): Promise<Record<string, unknown>[]>;
  get(query: string, ...params: unknown[]): Promise<Record<string, unknown> | undefined>;
  run(query: string, ...params: unknown[]): Promise<{ changes: number }>;
};

export type Context = { env: Record<string, string | undefined>; data: DataApi; sql: SqlApi; request?: Request };

/** A form's field, as an action gets it: one value, trimmed. */
export const one = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
