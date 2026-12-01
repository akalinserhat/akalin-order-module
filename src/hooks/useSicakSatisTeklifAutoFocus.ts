/**
 * Webakus ERP - Sıcak Satış & Pazarlık (Teklif) Formu Otomatik Odaklanma (AutoFocus) Hook'u
 *
 * Başlıca Sorumlulukları:
 * - 1. Adımda (Ürünler, Pazarlık & Ödeme) sayfa ilk açıldığında veya teklif seçeneği sekmesi değiştiğinde
 *   barkod / ürün hızlı arama inputuna otomatik odaklanmayı sağlar.
 * - 2. Adıma (Müşteri, Teslimat & Onay) geçildiğinde kayıtlı cari seçili değilse müşteri alanına odaklanır.
 * - Siparişe dönüştürme sırasında cari eksikse cari seçici alanına odaklanıp görünür alana kaydırır.
 */

import { useEffect } from 'react';

export interface UseSicakSatisTeklifAutoFocusOptions {
    activeStepIndex: number;
    activeOptionTabId?: string | number;
    hasSelectedCari?: boolean;
}

export const focusSicakSatisCariField = () => {
    setTimeout(() => {
        const container = document.getElementById('sicakSatisCariFieldWrap');
        const input = container?.querySelector('input:not([disabled])') as HTMLInputElement | null;
        if (input) {
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
            input.focus();
        }
    }, 60);
};

export const focusSicakSatisProductSearch = () => {
    setTimeout(() => {
        const barkodInput = document.getElementById('sicakSatisBarkodInput') as HTMLInputElement | null;
        if (barkodInput && !barkodInput.disabled) {
            barkodInput.focus();
        }
    }, 80);
};

export const useSicakSatisTeklifAutoFocus = ({
    activeStepIndex,
    activeOptionTabId,
    hasSelectedCari
}: UseSicakSatisTeklifAutoFocusOptions) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            if (activeStepIndex === 0) {
                const barkodInput = document.getElementById('sicakSatisBarkodInput') as HTMLInputElement | null;
                if (barkodInput && !barkodInput.disabled) {
                    barkodInput.focus();
                }
            } else if (activeStepIndex === 1 && !hasSelectedCari) {
                const container = document.getElementById('sicakSatisCariFieldWrap');
                const input = container?.querySelector('input:not([disabled])') as HTMLInputElement | null;
                if (input) {
                    input.focus();
                }
            }
        }, 90);

        return () => clearTimeout(timer);
    }, [activeStepIndex, activeOptionTabId, hasSelectedCari]);
};

export default useSicakSatisTeklifAutoFocus;
