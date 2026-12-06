export class StoreError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string) {
    super(message);
  }
}

export function requireDependency<T>(value: T | undefined | null, message = "Tính năng chưa kết nối với nguồn dữ liệu."): T {
  if (value == null) throw new StoreError(503, message, "UNAVAILABLE");
  return value;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function api<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof StoreError) return json({ message: error.message, code: error.code }, error.status);
      console.error("Store API:", error instanceof Error ? error.name : "Unknown error");
      return json({ message: "Có lỗi xảy ra. Vui lòng thử lại." }, 500);
    }
  };
}

export function appOrigin(request: Request) {
  const configured = process.env.APP_ORIGIN;
  if (!configured) {
    if (process.env.NODE_ENV === "production") throw new StoreError(503, "Website chưa cấu hình địa chỉ ứng dụng.");
    return new URL(request.url).origin;
  }
  const origin = new URL(configured);
  if (origin.protocol === "https:" || (process.env.NODE_ENV !== "production" && origin.protocol === "http:")) {
    return origin.origin;
  }
  throw new StoreError(503, "Website cần địa chỉ HTTPS.");
}

export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request)) {
    throw new StoreError(403, "Yêu cầu không đến từ website này.");
  }
}

export async function readJson<T>(request: Request, schema: { safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }): Promise<T> {
  sameOrigin(request);
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    throw new StoreError(400, "Dữ liệu gửi lên không hợp lệ.");
  }
  const result = schema.safeParse(input);
  if (!result.success) throw new StoreError(400, result.error.issues[0]?.message ?? "Dữ liệu gửi lên không hợp lệ.");
  return result.data;
}
