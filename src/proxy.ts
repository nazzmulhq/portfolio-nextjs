import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export async function proxy(_req: NextRequest) {
    return NextResponse.next();
}

export const config = {
    matcher: ["/((?!_next/static|favicon.ico|images/.*|gifs/.*|videos/.*|doc/.*).*)"],
};
