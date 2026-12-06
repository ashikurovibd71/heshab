import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { sheetsDb } from '@/db/sheetsDb';
import { saveGoogleConfig, getGoogleSyncStatus } from '@/db/googleSheetsSync';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function readAppsScriptTemplate() {
  try {
    return fs.readFileSync(path.join(process.cwd(), 'google-apps-script', 'Code.gs'), 'utf8');
  } catch {
    return '';
  }
}

export async function GET() {
  const state = await sheetsDb.readState();
  const user = await getCurrentUser();
  const hasUsers = (state.Users || []).length > 0;

  if (!user && hasUsers) {
    return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  }

  return NextResponse.json({
    status: getGoogleSyncStatus(),
    appsScriptCode: (!hasUsers || user?.role === 'manager') ? readAppsScriptTemplate() : ''
  });
}

export async function PUT(request) {
  const state = await sheetsDb.readState();
  const user = await getCurrentUser();
  const hasUsers = (state.Users || []).length > 0;

  // Allow initial Google Sheet connection before any user exists; otherwise manager-only
  if (hasUsers) {
    if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json({ error: 'শুধুমাত্র ম্যানেজার Google Sheets কানেক্ট করতে পারবেন।' }, { status: 403 });
    }
  }

  try {
    const body = await request.json();
    const saved = saveGoogleConfig({
      enabled: body.enabled,
      mode: body.mode,
      appsScriptUrl: body.appsScriptUrl,
      appsScriptSecret: body.appsScriptSecret,
      spreadsheetId: body.spreadsheetId,
      clientEmail: body.clientEmail,
      privateKey: body.privateKey
    });

    if (saved.enabled) {
      if (body.initialAction === 'pull') {
        await sheetsDb.syncPullNow();
      } else if (body.initialAction !== 'none') {
        await sheetsDb.syncPushNow();
      }
    }

    const updatedState = await sheetsDb.readState();
    return NextResponse.json({
      ok: true,
      hasUsers: (updatedState.Users || []).length > 0,
      status: getGoogleSyncStatus()
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Google Sheets সিঙ্ক ব্যর্থ হয়েছে: ${err.message}`, status: getGoogleSyncStatus() },
      { status: 400 }
    );
  }
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const direction = body.direction === 'pull' ? 'pull' : 'push';
    if (direction === 'pull') {
      await sheetsDb.syncPullNow();
    } else {
      await sheetsDb.syncPushNow();
    }
    return NextResponse.json({ ok: true, status: getGoogleSyncStatus() });
  } catch (err) {
    return NextResponse.json(
      { error: `সিঙ্ক ত্রুটি: ${err.message}`, status: getGoogleSyncStatus() },
      { status: 400 }
    );
  }
}
