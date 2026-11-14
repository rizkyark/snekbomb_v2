import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Tes email dari CRM sudah dinonaktifkan. Gunakan tombol tes push notification." }, { status: 410 });
}
