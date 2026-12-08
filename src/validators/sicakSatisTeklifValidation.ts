/**
 * Webakus ERP - Sıcak Satış & Teklif Sihirbazı Doğrulama Kuralları
 * (sicakSatisTeklifValidation.ts)
 *
 * Başlıca Sorumlulukları:
 * - Taslak teklif kaydetme öncesinde sepet ve miktar kurallarını saf (pure) fonksiyonlarla doğrulamak.
 * - Bileşen dosyalarında satır içi (inline) doğrulama mantığı yazılmasını önlemek.
 */

import { TFunction } from 'i18next';
import { SicakSatisSepetKalemi } from '../defaults/sicakSatisTeklifDefaultValue';

export const validateSicakSatisSepet = (
    kalemler: SicakSatisSepetKalemi[],
    t: TFunction
): Record<string, string> => {
    const errors: Record<string, string> = {};

    if (!kalemler || kalemler.length === 0) {
        errors.kalemler = t(
            'sicak_satis.validation.kalem_required',
            'Kaydetmek için sepete en az bir ürün eklemelisiniz.'
        );
        return errors;
    }

    const hataliKalem = kalemler.find((k) => !Number.isFinite(Number(k.miktar)) || Number(k.miktar) <= 0);
    if (hataliKalem) {
        errors.miktar = t(
            'sicak_satis.validation.miktar_invalid',
            'Sepetteki tüm ürünlerin miktarı sıfırdan büyük olmalıdır.'
        );
    }

    return errors;
};

export const normalizeSepetMiktar = (value: number): number => {
    const parsed = Math.floor(Number(value));
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(parsed, 9999);
};
