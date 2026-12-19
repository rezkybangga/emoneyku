import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';
import { createAccountWithOpeningBalance, LedgerError } from '@/lib/ledger';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const pool = getPool();
  await ensureExtendedSchema(pool);
  const [accounts] = await pool.execute(
    'SELECT id, name, type, institution, account_number, account_holder, currency, balance, is_active, color FROM accounts WHERE user_id = ? ORDER BY is_active DESC, id ASC',
    [ctx.effectiveUserId]
  );

  const normalized = accounts.map((a) => ({
    ...a,
    id: Number(a.id),
    balance: Number(a.balance),
    is_active: Boolean(a.is_active),
  }));

  return NextResponse.json({
    accounts: normalized,
    totalBalance: normalized.filter((a) => a.is_active).reduce((s, a) => s + a.balance, 0),
    activeCount: normalized.filter((a) => a.is_active).length,
  });
}

export async function POST(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const type = String(body.type || 'bank');
    if (!name) {
      return NextResponse.json({ message: 'Nama rekening wajib diisi.' }, { status: 400 });
    }
    if (!['bank', 'ewallet', 'cash', 'card', 'investment'].includes(type)) {
      return NextResponse.json({ message: 'Jenis rekening tidak valid.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);

    const account = await createAccountWithOpeningBalance({
      userId: ctx.effectiveUserId,
      name,
      type,
      institution: body.institution ? String(body.institution).trim() : null,
      accountNumber: body.account_number ? String(body.account_number).trim() : null,
      accountHolder: body.account_holder ? String(body.account_holder).trim() : null,
      initialBalance: Number(body.initial_balance || 0),
      color: body.color || 'emerald',
    });

    return NextResponse.json(
      {
        account: {
          ...account,
          id: Number(account.id),
          balance: Number(account.balance),
          is_active: Boolean(account.is_active),
        },
        message: `Rekening '${name}' berhasil ditambahkan.`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof LedgerError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    console.error('Create account error:', err);
    return NextResponse.json({ message: 'Gagal menambahkan rekening.' }, { status: 500 });
  }
}
