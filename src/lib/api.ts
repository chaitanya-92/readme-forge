export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return Response.json(
    {
      ok: true,
      data,
    },
    init,
  );
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json(
      {
        ok: false,
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.status },
    );
  }

  const message =
    error instanceof Error ? error.message : "An unexpected server error occurred.";

  return Response.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message,
      },
    },
    { status: 500 },
  );
}

export async function parseJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

export function assertString(value: unknown, options: { field: string; min?: number; max?: number }) {
  if (typeof value !== "string") {
    throw new ApiError(400, "INVALID_FIELD", `${options.field} must be a string.`);
  }

  const trimmed = value.trim();
  if (options.min && trimmed.length < options.min) {
    throw new ApiError(400, "INVALID_FIELD", `${options.field} is too short.`);
  }
  if (options.max && trimmed.length > options.max) {
    throw new ApiError(400, "INVALID_FIELD", `${options.field} is too long.`);
  }

  return trimmed;
}

export function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "anonymous";
  }

  return request.headers.get("x-real-ip") || "anonymous";
}
