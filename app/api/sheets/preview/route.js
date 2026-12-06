import { NextResponse } from 'next/server';
import { sheetsDb, SHEET_SCHEMAS } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const state = await sheetsDb.readState();
  const sheets = Object.entries(SHEET_SCHEMAS).map(([name, cols]) => {
    const safeCols = name === 'Users'
      ? cols.filter((c) => c.key !== 'passwordHash')
      : cols;
    const rows = (state[name] || []).map((r) => {
      if (name !== 'Users') return r;
      const copy = { ...r };
      delete copy.passwordHash;
      return copy;
    });
    return {
      name,
      columns: safeCols.map((c) => c.header),
      rowCount: rows.length,
      rows
    };
  });
  return NextResponse.json({ meta: sheetsDb.getDbMeta(), sheets });
}
