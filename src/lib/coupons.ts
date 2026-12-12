import type { CouponRule, SiteOffersConfig } from '../types/inventory.ts';

export const ACTIVE_COUPON_STORAGE_KEY = 'teak_pending_coupon_code';

export function normalizeCouponCode(raw?: string): string {
  return (raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function parseHeroOfferDiscount(offers?: SiteOffersConfig): {
  discountType: 'flat' | 'percent';
  discountValue: number;
  label: string;
} | null {
  if (!offers) return null;
  if ((offers.discountPercent || 0) > 0) {
    const pct = Math.max(1, Math.min(80, Math.round(offers.discountPercent)));
    return { discountType: 'percent', discountValue: pct, label: `${pct}% Festive Offer` };
  }
  const extraText = (offers.heroOfferExtraAmountText || '').trim();
  const flatMatch = extraText.match(/(?:₹|rs\.?)\s*([\d,]+)/i);
  if (flatMatch) {
    const amount = Number(flatMatch[1].replace(/,/g, ''));
    if (Number.isFinite(amount) && amount > 0) {
      const clamped = Math.max(1, Math.min(200000, Math.round(amount)));
      return {
        discountType: 'flat',
        discountValue: clamped,
        label: offers.heroOfferSubtitle?.trim()
          ? `${extraText} · ${offers.heroOfferSubtitle.trim()}`
          : extraText,
      };
    }
  }
  const pctMatch = `${extraText} ${offers.heroOfferPercentText || ''}`.match(/(\d+)\s*%/);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    if (Number.isFinite(pct) && pct > 0) {
      const clamped = Math.max(1, Math.min(80, Math.round(pct)));
      return {
        discountType: 'percent',
        discountValue: clamped,
        label: offers.heroOfferSubtitle?.trim() || `${clamped}% Offer`,
      };
    }
  }
  return null;
}

export function resolveAvailableCoupons(offers?: SiteOffersConfig): CouponRule[] {
  const list = Array.isArray(offers?.coupons) ? [...offers!.coupons!] : [];
  const heroCode = normalizeCouponCode(offers?.couponCode);
  if (heroCode && !list.some((c) => normalizeCouponCode(c.code) === heroCode)) {
    const parsed = parseHeroOfferDiscount(offers);
    if (parsed) {
      list.unshift({
        code: heroCode,
        discountType: parsed.discountType,
        discountValue: parsed.discountValue,
        active: true,
        label: parsed.label,
        usedCount: 0,
      });
    }
  }
  return list;
}

export function sanitizeCouponList(raw: unknown): CouponRule[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CouponRule[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const code = normalizeCouponCode(typeof rec.code === 'string' ? rec.code : '').slice(0, 32);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const discountType = rec.discountType === 'flat' ? 'flat' : 'percent';
    const rawVal = Number(rec.discountValue);
    const discountValue =
      discountType === 'percent'
        ? Math.max(1, Math.min(80, Math.round(Number.isFinite(rawVal) ? rawVal : 10)))
        : Math.max(1, Math.min(200000, Math.round(Number.isFinite(rawVal) ? rawVal : 1000)));
    const rawMin = Number(rec.minOrderRupees);
    const minOrderRupees =
      Number.isFinite(rawMin) && rawMin > 0 ? Math.min(1000000, Math.round(rawMin)) : 0;
    const label = typeof rec.label === 'string' ? rec.label.trim().slice(0, 100) : '';
    const rawUsed = Number(rec.usedCount);
    out.push({
      code,
      discountType,
      discountValue,
      ...(minOrderRupees > 0 ? { minOrderRupees } : {}),
      ...(label ? { label } : {}),
      active: rec.active !== false,
      usedCount: Number.isFinite(rawUsed) && rawUsed >= 0 ? Math.round(rawUsed) : 0,
    });
  }
  return out;
}

export function computeCouponDiscountCents(
  offers: SiteOffersConfig | undefined,
  codeRaw: string | undefined,
  subtotalCents: number
): { coupon?: CouponRule; discountCents: number; error?: string } {
  const code = normalizeCouponCode(codeRaw);
  if (!code) return { discountCents: 0 };

  const coupons = resolveAvailableCoupons(offers);
  const coupon = coupons.find((c) => normalizeCouponCode(c.code) === code);
  if (!coupon) {
    return { discountCents: 0, error: `Coupon "${code}" is invalid.` };
  }
  if (!coupon.active) {
    return { discountCents: 0, error: `Coupon "${code}" is currently paused or expired.` };
  }
  const minRupees = Math.max(0, Math.round(coupon.minOrderRupees || 0));
  if (minRupees * 100 > subtotalCents) {
    return {
      discountCents: 0,
      error: `Minimum order of ₹${minRupees.toLocaleString('en-IN')} required for "${code}".`,
    };
  }

  const discountCents =
    coupon.discountType === 'flat'
      ? Math.min(subtotalCents, Math.max(0, Math.round(coupon.discountValue * 100)))
      : Math.min(
          subtotalCents,
          Math.round(subtotalCents * (Math.min(80, Math.max(1, coupon.discountValue)) / 100))
        );

  return { coupon, discountCents };
}

export function formatCouponBenefit(coupon: Pick<CouponRule, 'discountType' | 'discountValue'>): string {
  return coupon.discountType === 'flat'
    ? `₹${Math.round(coupon.discountValue).toLocaleString('en-IN')} OFF`
    : `${Math.round(coupon.discountValue)}% OFF`;
}
