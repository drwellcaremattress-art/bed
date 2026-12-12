import { useEffect, useState } from 'react';
import { Check, Tag, X } from 'lucide-react';
import { ACTIVE_COUPON_STORAGE_KEY, normalizeCouponCode } from '../lib/coupons.ts';
import { formatCurrency, storeApi } from '../lib/storeApi.ts';

export interface AppliedCouponState {
  code: string;
  discountCents: number;
  label?: string;
}

interface CouponApplyBoxProps {
  subtotalCents: number;
  applied: AppliedCouponState | null;
  onChange: (next: AppliedCouponState | null) => void;
}

export function CouponApplyBox({ subtotalCents, applied, onChange }: CouponApplyBoxProps) {
  const [expanded, setExpanded] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    try {
      const pending = window.localStorage.getItem(ACTIVE_COUPON_STORAGE_KEY);
      if (pending && !inputCode && !applied) {
        setInputCode(normalizeCouponCode(pending));
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Re-validate when cart subtotal changes while a coupon is active
  useEffect(() => {
    if (!applied || subtotalCents <= 0) return;
    let cancelled = false;
    void storeApi
      .validateCoupon(applied.code, subtotalCents)
      .then((res) => {
        if (!cancelled && res.discountCents !== applied.discountCents) {
          onChange({
            code: res.coupon.code,
            discountCents: res.discountCents,
            label: res.coupon.label,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Coupon no longer applies.');
          setExpanded(true);
          onChange(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [subtotalCents]);

  const applyCode = async (rawCode: string) => {
    const clean = normalizeCouponCode(rawCode);
    if (!clean) {
      setErrorMsg('Enter a coupon code.');
      return;
    }
    setChecking(true);
    setErrorMsg('');
    try {
      const res = await storeApi.validateCoupon(clean, subtotalCents);
      onChange({
        code: res.coupon.code,
        discountCents: res.discountCents,
        label: res.coupon.label,
      });
      setInputCode(res.coupon.code);
      setExpanded(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid coupon code.');
    } finally {
      setChecking(false);
    }
  };

  if (applied) {
    return (
      <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 flex items-center justify-between gap-2 text-xs text-[#065F46]">
        <div className="min-w-0">
          <p className="font-mono font-bold flex items-center gap-1">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{applied.code}</span>
          </p>
          {applied.label && (
            <p className="text-[10px] text-[#047857] truncate">{applied.label}</p>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono font-bold tabular-nums">
            −{formatCurrency(applied.discountCents)}
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setInputCode('');
              setErrorMsg('');
            }}
            aria-label="Remove coupon"
            className="text-[10px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
          >
            Remove
          </button>
        </div>
      </div>
    );
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => {
          setErrorMsg('');
          setExpanded(true);
        }}
        className="w-full h-9 px-3 rounded-xl border border-dashed border-[#D4A14A] bg-[#FAF6EE] hover:bg-[#F3ECE1] text-xs font-semibold text-[#143326] flex items-center justify-between transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
          <span>Have a coupon code?</span>
        </span>
        <span className="text-[11px] font-bold text-[#EA580C]">Apply</span>
      </button>
    );
  }

  return (
    <div className="rounded-xl bg-[#FAF6EE] border border-[#E2CFA8] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
          <Tag className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
          Coupon Code
        </span>
        <button
          type="button"
          onClick={() => {
            setExpanded(false);
            setErrorMsg('');
          }}
          aria-label="Close coupon input"
          className="text-[#57534E] hover:text-[#18181B] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          autoFocus
          value={inputCode}
          onChange={(e) => setInputCode(normalizeCouponCode(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              void applyCode(inputCode);
            }
          }}
          placeholder="Enter coupon code..."
          aria-label="Coupon code"
          className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white font-mono text-xs uppercase focus:outline-none focus:border-[#143326]"
        />
        <button
          type="button"
          disabled={checking}
          onClick={() => void applyCode(inputCode)}
          className="h-9 px-3.5 rounded-lg bg-[#143326] hover:bg-[#1E4735] text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
        >
          {checking ? '...' : 'Apply'}
        </button>
      </div>

      {errorMsg && <p className="text-[11px] font-medium text-[#B91C1C]">{errorMsg}</p>}
    </div>
  );
}
