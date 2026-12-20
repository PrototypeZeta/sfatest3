import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { SAMPLE_DOC_MAP } from '@/lib/sampleDocs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const doc = SAMPLE_DOC_MAP[id];
  if (!doc) {
    return NextResponse.json({ error: 'Sample document not found' }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), 'public', 'demo-files', doc.sourceFile);
  let data: Buffer;
  try {
    data = await readFile(filePath);
  } catch {
    return NextResponse.json({ error: 'Sample file could not be read' }, { status: 404 });
  }

  const inline = request.nextUrl.searchParams.get('inline') === '1';
  const disposition = inline ? 'inline' : 'attachment';
  const encodedJp = encodeURIComponent(doc.downloadName);

  return new NextResponse(new Uint8Array(data), {
    status: 200,
    headers: {
      'Content-Type': doc.mimeType,
      'Content-Length': String(data.byteLength),
      'Content-Disposition': `${disposition}; filename="${doc.sourceFile}"; filename*=UTF-8''${encodedJp}`,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
