import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { neonDb } from '@/db/neonDb';
import { getCurrentUser, sanitizeUser } from '@/lib/auth';

export async function PATCH(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id: targetId } = await context.params;
  if (user.role !== 'manager' && user.id !== targetId) {
    return NextResponse.json({ error: 'অনুমতি নেই।' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const newPassword = body.password ? String(body.password) : null;
    if (newPassword && newPassword.length < 4) {
      return NextResponse.json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' }, { status: 400 });
    }
    const newHash = newPassword ? await bcrypt.hash(newPassword, 10) : null;

    const patch = {
      name: body.name,
      phone: body.phone,
      room: body.room,
      passwordHash: newHash
    };
    if (user.role === 'manager') {
      if (body.role === 'manager' || body.role === 'member') patch.role = body.role;
      if (typeof body.active === 'boolean') patch.active = body.active;
    }

    const updated = await neonDb.updateUser(targetId, patch);
    return NextResponse.json({ member: sanitizeUser(updated) });
  } catch (err) {
    if (err.message === 'NOT_FOUND') {
      return NextResponse.json({ error: 'সদস্য পাওয়া যায়নি।' }, { status: 404 });
    }
    return NextResponse.json({ error: 'আপডেট করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
