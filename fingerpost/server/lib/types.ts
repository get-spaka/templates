// What Spaka gives a module, as far as these modules use it (the server-modules skill).
export type DataApi = {
  list(datasource: string): Promise<Record<string, unknown>[]>;
  add(datasource: string, fields: Record<string, unknown>): Promise<{ id: string } | { problems: string[] }>;
};

export type Context = { env: Record<string, string | undefined>; data: DataApi; request?: Request };
