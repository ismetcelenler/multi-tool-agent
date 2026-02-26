import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "URL parametresi gerekli" }, { status: 400 });
  }

  try {
    // Resmi fetch et
    const response = await fetch(url);
    
    if (!response.ok) {
      return NextResponse.json(
        { error: `Resim alınamadı: ${response.status}` },
        { status: response.status }
      );
    }

    // Resim verisini al
    const imageBuffer = await response.arrayBuffer();
    const contentType = response.headers.get("content-type") || "image/png";

    // Resmi döndür
    return new NextResponse(imageBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Image proxy error:", error);
    return NextResponse.json(
      { error: "Resim yüklenemedi" },
      { status: 500 }
    );
  }
}
