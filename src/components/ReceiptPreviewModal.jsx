'use client';

import { useEffect, useState } from 'react';
import { Download, Loader2, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { MoneyText } from '@/components/MoneyText';
import { formatDateID } from '@/lib/utils';

export function ReceiptPreviewModal({ transaction, open, onOpenChange }) {
  const [loading, setLoading] = useState(false);
  const [receiptImage, setReceiptImage] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !transaction?.id) {
      setReceiptImage(null);
      setError('');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    fetch(`/api/transactions/${transaction.id}/receipt`, { cache: 'no-store' })
      .then((res) => res.json().then((j) => ({ ok: res.ok, j })))
      .then(({ ok, j }) => {
        if (cancelled) return;
        if (!ok || !j.receipt_image) {
          setError('Foto struk tidak ditemukan.');
        } else {
          setReceiptImage(j.receipt_image);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Gagal memuat foto struk.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, transaction]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-emerald-600" />
            <span>Bukti / Foto Struk</span>
          </DialogTitle>
          {transaction && (
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <span>{transaction.description}</span>
              <span>•</span>
              <span>{formatDateID(transaction.transaction_date)}</span>
              <span>•</span>
              <MoneyText amount={transaction.amount} className="font-semibold text-foreground" />
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="flex min-h-[240px] items-center justify-center rounded-xl border bg-muted/50 p-3">
          {loading ? (
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
          ) : error ? (
            <p className="text-sm text-rose-600">{error}</p>
          ) : receiptImage ? (
            <img
              src={receiptImage}
              alt={transaction?.description || 'Foto struk transaksi'}
              className="max-h-[60vh] w-auto rounded-lg object-contain shadow-sm"
            />
          ) : null}
        </div>

        <DialogFooter>
          {receiptImage && (
            <Button variant="outline" asChild>
              <a
                href={receiptImage}
                download={`struk-${transaction?.id || 'transaksi'}.jpg`}
              >
                <Download className="h-4 w-4" />
                <span>Unduh Foto</span>
              </a>
            </Button>
          )}
          <Button type="button" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
