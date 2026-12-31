import { NextResponse, type NextRequest } from "next/server";

export const LEGACY_MEMBER_REF_COOKIE = "lw_care_ref";

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  if (request.method === "GET" && request.cookies.has(LEGACY_MEMBER_REF_COOKIE)) {
    response.cookies.set({ name: LEGACY_MEMBER_REF_COOKIE, value: "", maxAge: 0, path: "/care" });
  }
  return response;
}

export const config = { matcher: ["/care/:path*"] };
