import { NextResponse } from 'next/server';
import { getDb, friendlyError } from '@/lib/mongodb';
import { newRoomCode } from '@/lib/room';
import { clean, cleanVideoId, cleanStart } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function youTubeTitle(videoId) {
  if (!videoId) return '';
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return '';
    const j = await r.json();
    return clean(j.title, 100);
  } catch { return ''; }
}

// Create an empty room. The creator is the LEFT half.
export async function POST(req) {
  try {
    let body;
    try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }

    const nameL = clean(body.name, 24), cityL = clean(body.city, 24);
    if (!nameL || !cityL) return NextResponse.json({ error: 'Name and city are required' }, { status: 400 });
    const videoId = cleanVideoId(body.videoId);

    const doc = {
      nameL, cityL, photosL: null,
      nameR: '', cityR: '', photosR: null,
      videoId, start: cleanStart(body.start),
      song: clean(body.song, 100) || await youTubeTitle(videoId),
      line: clean(body.line, 60),
      createdAt: new Date(), completedAt: null,
    };

    const db = await getDb();
    for (let tries = 0; tries < 5; tries++) {
      const code = newRoomCode();
      try {
        await db.collection('booths').insertOne({ _id: code, ...doc });
        return NextResponse.json({ code });
      } catch (e) {
        if (e.code !== 11000) throw e; // 11000 = code already used, try another
      }
    }
    return NextResponse.json({ error: 'Could not create a room, try again' }, { status: 500 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: friendlyError(e) }, { status: 500 });
  }
}
