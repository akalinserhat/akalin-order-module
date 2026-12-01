/**
 * Webakus ERP - Sıcak Satış & Pazarlık (Teklif) Formu Doğrulama Kuralları (sicakSatisTeklifValidation.ts)
 *
 * Başlıca Sorumlulukları:
 * - 2 Adımlı Sıcak Satış Sihirbazı doğrulama kurallarını saf (pure) fonksiyonlar olarak yönetir:
 *   - Belge meta bilgileri (Tarih, Son Geçerlilik Tarihi, Manuel Belge No)
 *   - 1. Adım: Ürün & Alternatif Sepet Kalemleri
 *   - 2. Adım (Teklif Kaydet): Kayıtlı cari VEYA misafir müşteri adı/iletişimi esnekliği
 *   - 2. Adım (Siparişe Dönüştür): Kayıtlı Cari zorunluluğu
 * - Hızlı yeni cari oluşturma modalı doğrulama kuralları (validateQuickCariField / validateQuickCariForm)
 */

import { validateTCKN, validateVKN } from '@akalin/ui';
import type {
    SicakSatisTeklifFormData,
    SicakSatisTeklifSecenegiState,
    QuickCariDraft
} from '../defaults/sicakSatisTeklifDefaultValue';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateSicakSatisTeklifField = (
    field: string,
    formData: SicakSatisTeklifFormData,
    _secenekler: SicakSatisTeklifSecenegiState[] = [],
    otomatikNumaraVerilsinMi = true,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): string | null => {
    switch (field) {
        case 'tarih':
            if (!formData?.tarih) {
                return t('sicak_satis.validation.tarih_required', 'Teklif tarihi zorunludur.');
            }
            break;
        case 'belgeNo':
            if (!otomatikNumaraVerilsinMi && (!formData?.belgeNo || formData.belgeNo.trim() === '')) {
                return t('sicak_satis.validation.belge_no_required', 'Teklif belge numarası zorunludur.');
            }
            break;
        case 'cariId':
            if (!formData?.cariId) {
                return t('sicak_satis.validation.cari_required', 'Teklif verilecek müşteri (cari) seçilmelidir.');
            }
            break;
        case 'teslimAlacakKisi':
            if (!formData?.cariId && !formData?.teslimAlacakKisi?.trim() && !formData?.faturaUnvan?.trim() && !formData?.cariMetni?.trim()) {
                return t(
                    'sicak_satis.validation.customer_or_guest_required',
                    'Lütfen kayıtlı bir cari seçiniz veya misafir teklifi için müşteri adını giriniz.'
                );
            }
            break;
        case 'gecerlilikTarihi':
            if (!formData?.gecerlilikTarihi) {
                return t('sicak_satis.validation.gecerlilik_required', 'Son geçerlilik tarihi zorunludur.');
            }
            if (formData?.tarih && formData.gecerlilikTarihi < formData.tarih) {
                return t(
                    'sicak_satis.validation.gecerlilik_invalid',
                    'Geçerlilik tarihi, teklif tarihinden önce olamaz.'
                );
            }
            break;
        default:
            break;
    }
    return null;
};

export const validateSicakSatisDocumentMeta = (
    formData: SicakSatisTeklifFormData,
    otomatikNumaraVerilsinMi = true,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): Record<string, string> => {
    const errors: Record<string, string> = {};

    const tarihErr = validateSicakSatisTeklifField('tarih', formData, [], otomatikNumaraVerilsinMi, t);
    if (tarihErr) errors.tarih = tarihErr;

    const belgeNoErr = validateSicakSatisTeklifField('belgeNo', formData, [], otomatikNumaraVerilsinMi, t);
    if (belgeNoErr) errors.belgeNo = belgeNoErr;

    const gecerlilikErr = validateSicakSatisTeklifField(
        'gecerlilikTarihi',
        formData,
        [],
        otomatikNumaraVerilsinMi,
        t
    );
    if (gecerlilikErr) errors.gecerlilikTarihi = gecerlilikErr;

    return errors;
};

export const validateSicakSatisCart = (
    secenekler: SicakSatisTeklifSecenegiState[] = [],
    activeSecenek?: SicakSatisTeklifSecenegiState,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): string | null => {
    if (!secenekler || secenekler.length === 0) {
        return t('sicak_satis.validation.secenek_required', 'En az bir teklif seçeneği bulunmalıdır.');
    }

    const toplamUrun = secenekler.reduce((acc, s) => acc + (s.kalemler?.length || 0), 0);
    if (toplamUrun === 0) {
        return t('sicak_satis.step1_empty_cart_err', 'Lütfen en az bir teklif seçeneğine ürün ekleyiniz.');
    }

    if (activeSecenek && (!activeSecenek.kalemler || activeSecenek.kalemler.length === 0)) {
        return t(
            'sicak_satis.active_option_empty_err',
            'Seçili {{secenek}} sepetinde ürün bulunmuyor. Lütfen ürün ekleyiniz.',
            { secenek: activeSecenek.secenekAdi || '' }
        );
    }

    for (const sec of secenekler) {
        for (const k of sec.kalemler) {
            if (Number(k.miktar) <= 0) {
                return t(
                    'sicak_satis.validation.miktar_invalid',
                    '{{secenek}} içindeki {{urun}} miktarı 0’dan büyük olmalıdır.',
                    { secenek: sec.secenekAdi, urun: k.urunAdi }
                );
            }
            if (Number(k.teklifBirimFiyati) < 0) {
                return t(
                    'sicak_satis.validation.fiyat_invalid',
                    '{{secenek}} içindeki {{urun}} fiyatı negatif olamaz.',
                    { secenek: sec.secenekAdi, urun: k.urunAdi }
                );
            }
        }
    }

    return null;
};

/** 1. Adım: Ürünler, Pazarlık & Ödeme + Belge Meta doğrulaması */
export const validateSicakSatisTeklifStep1 = (
    formData: SicakSatisTeklifFormData,
    secenekler: SicakSatisTeklifSecenegiState[] = [],
    activeSecenek?: SicakSatisTeklifSecenegiState,
    otomatikNumaraVerilsinMi = true,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): { fieldErrors: Record<string, string>; cartError: string | null } => {
    const fieldErrors = validateSicakSatisDocumentMeta(formData, otomatikNumaraVerilsinMi, t);
    const cartError = validateSicakSatisCart(secenekler, activeSecenek, t);
    return { fieldErrors, cartError };
};

/** 2. Adım: Teklif Kaydetme Doğrulaması (Cari VEYA Misafir Müşteri Adı) */
export const validateSicakSatisTeklifStep2ForQuote = (
    formData: SicakSatisTeklifFormData,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): Record<string, string> => {
    const errors: Record<string, string> = {};
    const hasCari = Boolean(formData?.cariId);
    const hasGuestIdentity = Boolean(
        formData?.teslimAlacakKisi?.trim() ||
        formData?.faturaUnvan?.trim() ||
        formData?.cariMetni?.trim()
    );

    if (!hasCari && !hasGuestIdentity) {
        errors.teslimAlacakKisi = t(
            'sicak_satis.validation.customer_or_guest_required',
            'Lütfen kayıtlı bir cari seçiniz veya misafir teklifi için müşteri adını giriniz.'
        );
    }

    return errors;
};

/** 2. Adım: Siparişe Dönüştürme Doğrulaması (Kayıtlı Cari Zorunlu) */
export const validateSicakSatisTeklifStep2ForOrder = (
    formData: SicakSatisTeklifFormData,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!formData?.cariId) {
        errors.cariId = t(
            'sicak_satis.validation.cari_required_for_order',
            'Siparişe dönüştürmek için kayıtlı bir müşteri (cari) seçmeli veya hızlıca oluşturmalısınız.'
        );
    }
    return errors;
};

/** Tam Form Doğrulaması (Siparişe dönüştürme veya tam kontrol için) */
export const validateSicakSatisTeklifForm = (
    formData: SicakSatisTeklifFormData,
    secenekler: SicakSatisTeklifSecenegiState[] = [],
    otomatikNumaraVerilsinMi = true,
    requireRegisteredCari = true,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): Record<string, string> => {
    const errors: Record<string, string> = {};

    Object.assign(errors, validateSicakSatisDocumentMeta(formData, otomatikNumaraVerilsinMi, t));

    if (requireRegisteredCari) {
        Object.assign(errors, validateSicakSatisTeklifStep2ForOrder(formData, t));
    } else {
        Object.assign(errors, validateSicakSatisTeklifStep2ForQuote(formData, t));
    }

    const cartErr = validateSicakSatisCart(secenekler, undefined, t);
    if (cartErr) {
        errors.kalemler = cartErr;
    }

    return errors;
};

/** Hedef Net Tutar (Düz Hesap) Doğrulaması */
export const validateHedefNetTutar = (
    hedefNet: number,
    kampanyaSonrasiTutar: number,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): string | null => {
    if (!Number.isFinite(hedefNet) || hedefNet <= 0 || hedefNet > kampanyaSonrasiTutar) {
        return t(
            'sicak_satis.invalid_target_net_warning',
            'Hedef net tutar, ara toplamdan küçük ve sıfırdan büyük olmalıdır.'
        );
    }
    return null;
};

/** Hızlı Yeni Cari Oluşturma Alan Doğrulaması */
export const validateQuickCariField = (
    field: keyof QuickCariDraft | string,
    draft: QuickCariDraft,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): string | null => {
    switch (field) {
        case 'ad':
            if (draft.tipi === 2 && !draft.ad?.trim()) {
                return t('sicak_satis.quick_cari.name_required', 'Müşteri adı zorunludur.');
            }
            break;
        case 'soyad':
            if (draft.tipi === 2 && !draft.soyad?.trim()) {
                return t('sicak_satis.quick_cari.surname_required', 'Müşteri soyadı zorunludur.');
            }
            break;
        case 'unvan':
            if (draft.tipi === 1 && !draft.unvan?.trim()) {
                return t('sicak_satis.quick_cari.title_required', 'Firma / Ticari ünvan zorunludur.');
            }
            break;
        case 'tcKimlikNo':
            if (draft.tipi === 2 && draft.tcKimlikNo?.trim()) {
                const digits = draft.tcKimlikNo.replace(/\D/g, '');
                if (!validateTCKN(digits)) {
                    return t('sicak_satis.quick_cari.tckn_invalid', 'Geçerli bir 11 haneli T.C. Kimlik Numarası giriniz.');
                }
            }
            break;
        case 'vergiNo':
            if (draft.tipi === 1 && draft.vergiNo?.trim()) {
                const digits = draft.vergiNo.replace(/\D/g, '');
                if (!validateVKN(digits)) {
                    return t('sicak_satis.quick_cari.vkn_invalid', 'Geçerli bir 10 haneli Vergi Numarası giriniz.');
                }
            }
            break;
        case 'email':
            if (draft.email?.trim() && !EMAIL_REGEX.test(draft.email.trim())) {
                return t('sicak_satis.quick_cari.email_invalid', 'Geçerli bir e-posta adresi giriniz.');
            }
            break;
        default:
            break;
    }
    return null;
};

/** Hızlı Yeni Cari Oluşturma Toplu Doğrulaması */
export const validateQuickCariForm = (
    draft: QuickCariDraft,
    t: any = (k: any, def: any) => (typeof def === 'string' ? def : k)
): Record<string, string> => {
    const fields: Array<keyof QuickCariDraft> =
        draft.tipi === 2
            ? ['ad', 'soyad', 'tcKimlikNo', 'email']
            : ['unvan', 'vergiNo', 'email'];

    const errors: Record<string, string> = {};
    for (const f of fields) {
        const err = validateQuickCariField(f, draft, t);
        if (err) errors[f] = err;
    }
    return errors;
};

// Geriye dönük export uyumluluğu
export const validateSicakSatisTeklifStep2 = validateSicakSatisCart;
export const validateSicakSatisTeklifStep3 = validateSicakSatisTeklifStep2ForOrder;
