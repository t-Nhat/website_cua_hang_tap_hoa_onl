export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function storeRequest<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method, signal, cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => undefined);
  if (!response.ok || result === undefined) {
    throw new ApiError(response.status, result?.message || "Không thể kết nối. Vui lòng thử lại.");
  }
  return result as T;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Không thể kết nối. Vui lòng thử lại.";
}
