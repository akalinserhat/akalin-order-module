/**
 * Webakus ERP - Sıcak Satış & Teklif Sihirbazı Otomatik Odaklanma Kancası
 * (useSicakSatisTeklifAutoFocus.ts)
 *
 * Başlıca Sorumlulukları:
 * - Sayfa ilk açıldığında veya barkod okutma sonrasında odaklanmayı uygulama üst
 *   çubuğundaki merkezi GlobalSearch giriş alanına (@akalin/global_search_module) yönlendirmek.
 */

import { useEffect } from 'react';
import { isMobileDevice } from '@akalin/ui';

export const focusSicakSatisGlobalSearch = (focusFn?: () => void): void => {
    if (typeof document === 'undefined' || isMobileDevice()) return;

    if (typeof focusFn === 'function') {
        focusFn();
    }

    const input = document.querySelector(
        '.header-main-search input.search-input, .global-search-wrapper input.search-input'
    ) as HTMLInputElement | null;

    if (input && document.activeElement !== input) {
        input.focus({ preventScroll: true });
    }
};

export const useSicakSatisTeklifAutoFocus = (enabled: boolean = true, focusFn?: () => void): void => {
    useEffect(() => {
        if (!enabled) return;
        const timer = window.setTimeout(() => {
            focusSicakSatisGlobalSearch(focusFn);
        }, 140);
        return () => window.clearTimeout(timer);
    }, [enabled, focusFn]);
};
