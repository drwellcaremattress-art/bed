import { useEffect, useState } from 'react';
import { Check, Tag, X } from 'lucide-react';
import {
  ACTIVE_COUPON_STORAGE_KEY,
  formatCouponBenefit,
  normalizeCouponCode,
  resolveAvailableCoupons,
} from '../lib/coupons.ts';
import { formatCurrency, storeApi } from '../lib/storeApi.ts';
import type { CouponRule } from '../types/inventory.ts';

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
  const [inputCode, setInputCode] = useState('');
  const [suggestedCoupons, setSuggestedCoupons] = useState<CouponRule[]>([]);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    void storeApi.getOffers().then((offers) => {
      const activeList = resolveAvailableCoupons(offers).filter((c) => c.active);
      setSuggestedCoupons(activeList.slice(0, 3));
    });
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid coupon code.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="rounded-xl bg-[#FAF6EE] border border-[#E2CFA8] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
          <Tag className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
          Apply Coupon Code
        </span>
        {applied && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setInputCode('');
              setErrorMsg('');
            }}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {applied ? (
        <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 flex items-center justify-between gap-2 text-xs text-[#065F46]">
          <div className="min-w-0">
            <p className="font-mono font-bold flex items-center gap-1">
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{applied.code}</span>
            </p>
            {applied.label && (
              <p className="text-[10px] text-[#047857] truncate">{applied.label}</p>
            )}
          </div>
          <span className="font-mono font-bold tabular-nums shrink-0">
            −{formatCurrency(applied.discountCents)}
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(normalizeCouponCode(e.target.value))}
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
          {suggestedCoupons.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {suggestedCoupons.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => void applyCode(c.code)}
                  className="px-2 py-0.5 rounded-full border border-dashed border-[#D4A14A] bg-white text-[10px] font-mono font-semibold text-[#143326] hover:border-[#EA580C] hover:text-[#EA580C] cursor-pointer"
                >
                  {c.code} ({formatCouponBenefit(c)})
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {errorMsg && <p className="text-[11px] font-medium text-[#B91C1C]">{errorMsg}</p>}
    </div>
  );
}
