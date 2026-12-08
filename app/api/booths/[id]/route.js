import { NextResponse } from 'next/server';
import { getDb, friendlyError } from '@/lib/mongodb';
import { normalizeCode } from '@/lib/room';
import { clean, cleanPhotos } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const publicRoom = b => ({
  code: b._id, nameL: b.nameL, cityL: b.cityL, nameR: b.nameR, cityR: b.cityR,
  song: b.song, line: b.line, videoId: b.videoId, start: b.start,
  photosL: b.photosL, photosR: b.photosR,
});

// GET /api/booths/CODE          -> full room
// GET /api/booths/CODE?status=1 -> small "who has posed" check, used while waiting
export async function GET(req, { params }) {
  try {
    const { id } = await params;
    const code = normalizeCode(id);
    if (!code) return NextResponse.json({ error: 'That room code is not valid' }, { status: 400 });
    const db = await getDb();
    const statusOnly = new URL(req.url).searchParams.has('status');
    const b = await db.collection('booths').findOne(
      { _id: code },
      statusOnly ? { projection: { nameR: 1, cityR: 1, hasL: { $ne: ['$photosL', null] }, hasR: { $ne: ['$photosR', null] } } } : {}
    );
    if (!b) return NextResponse.json({ error: 'Room not found. Check the code.' }, { status: 404 });
    if (statusOnly) return NextResponse.json({ hasL: b.hasL, hasR: b.hasR, nameR: b.nameR, cityR: b.cityR });
    return NextResponse.json(publicRoom(b));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: friendlyError(e) }, { status: 500 });
  }
}

// PATCH { side: 'L'|'R', name, city, photos[4] } -> fills that half once.
export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const code = normalizeCode(id);
    if (!code) return NextResponse.json({ error: 'That room code is not valid' }, { status: 400 });
    let body;
    try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }

    const side = body.side === 'L' ? 'L' : body.side === 'R' ? 'R' : null;
    const photos = cleanPhotos(body.photos);
    const name = clean(body.name, 24), city = clean(body.city, 24);
    if (!side) return NextResponse.json({ error: 'Bad side' }, { status: 400 });
    if (!photos) return NextResponse.json({ error: 'Need exactly 4 photos' }, { status: 400 });
    if (!name || !city) return NextResponse.json({ error: 'Name and city are required' }, { status: 400 });

    const db = await getDb();
    const col = db.collection('booths');
    const updated = await col.findOneAndUpdate(
      { _id: code, ['photos' + side]: null },
      { $set: { ['photos' + side]: photos, ['name' + side]: name, ['city' + side]: city } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      return NextResponse.json({ error: 'This half is already taken, or the room does not exist.' }, { status: 409 });
    }
    if (updated.photosL && updated.photosR && !updated.completedAt) {
      await col.updateOne({ _id: code }, { $set: { completedAt: new Date() } });
    }
    return NextResponse.json(publicRoom(updated));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: friendlyError(e) }, { status: 500 });
  }
}