/**
 * Webakus ERP - Sıcak Satış Sihirbazı 2. Adım: Müşteri, Teslimat & Onay (SicakSatisTuketiciStep.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Kayıtlı Müşteri (Cari) seçimi + ekrandan ayrılmadan "Hızlı Yeni Cari" oluşturma tetikleyicisi
 * - Misafir teklif esnekliği: Cari seçilmeden ad-soyad/telefon ile teklif kaydı; siparişe dönüştürmede Cari zorunlu
 * - Yapısal AdresInput standardı ile teslimat/sevk adresi ve "Fatura teslimatla aynı" BaseSwitch sadeleştirmesi
 * - Sağ sabit sütunda seçenek özet kartı, karşılaştırma ve canlı Yazdır / PDF önizleme aksiyonu
 * - Sıfır native HTML form etiketi & %100 @akalin/ui bileşeni uyumu
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    User,
    UserPlus,
    Building,
    MapPin,
    AlignLeft,
    Package,
    Layers,
    CreditCard,
    Banknote,
    Landmark,
    ExternalLink,
    Printer,
    Columns2,
    Info,
    AlertTriangle
} from 'lucide-react';
import {
    CariSeciciInput,
    BaseInput,
    BaseButton,
    BaseSwitch,
    PhoneInput,
    NotInput,
    AcikAdresAutocomplete,
    FieldError,
    type AcikAdresHierarchyPatch,
    type AdresValue
} from '@akalin/ui';
import {
    SicakSatisTeklifFormData,
    SicakSatisTeklifSecenegiState,
    formatAdresValueToText
} from '../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisTuketiciStepProps {
    formData: SicakSatisTeklifFormData;
    onMasterChange: (field: string, value: any) => void;
    errors: Record<string, string>;
    secenekler: SicakSatisTeklifSecenegiState[];
    activeSecenek: SicakSatisTeklifSecenegiState;
    activeSecenekId: string;
    onSelectSecenekId: (id: string) => void;
    currencySymbol: string;
    calculateSecenekSummary: (sec: SicakSatisTeklifSecenegiState) => any;
    onOpenCariModal: () => void;
    onOpenQuickCariModal: () => void;
    onOpenAddressModal?: (targetField: 'sevk' | 'fatura') => void;
    onOpenCompareModal?: () => void;
    onOpenPrintPreview?: () => void;
}

export const SicakSatisTuketiciStep: React.FC<SicakSatisTuketiciStepProps> = ({
    formData,
    onMasterChange,
    errors,
    secenekler,
    activeSecenek,
    activeSecenekId,
    onSelectSecenekId,
    currencySymbol,
    calculateSecenekSummary,
    onOpenCariModal,
    onOpenQuickCariModal,
    onOpenAddressModal,
    onOpenCompareModal,
    onOpenPrintPreview
}) => {
    const { t } = useTranslation();
    const activeSummary = calculateSecenekSummary(activeSecenek);

    const formatMoney = (val: number) =>
        (val || 0).toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    const isInstallmentMode = activeSecenek.odemeTuru === 2 || activeSecenek.odemeTuru === 3;
    const finalPayable = isInstallmentMode
        ? activeSummary.taksitliToplam
        : activeSummary.netSatisToplam;

    const handleSevkAdresChange = (val: AdresValue) => {
        onMasterChange('sevkAdres', val);
        onMasterChange('sevkAdresMetni', formatAdresValueToText(val, val.acikAdres || ''));
    };

    const handleFaturaAdresChange = (val: AdresValue) => {
        onMasterChange('faturaAdres', val);
        onMasterChange('faturaAdresMetni', formatAdresValueToText(val, val.acikAdres || ''));
    };

    const renderPaymentPlanLabel = () => {
        if (activeSecenek.odemeTuru === 1) {
            return (
                <span className="flex-row items-center gap-4">
                    <Banknote size={13} />
                    {t('sicak_satis.payment_cash', 'Nakit / Havale')}
                </span>
            );
        }
        if (activeSecenek.odemeTuru === 3) {
            return (
                <span className="flex-row items-center gap-4">
                    <Landmark size={13} />
                    {t('sicak_satis.payment_loan_short', 'Tüketici Kredisi')} ({activeSecenek.secilenTaksitSayisi}{' '}
                    {t('sicak_satis.month_short', 'Ay')})
                </span>
            );
        }
        return (
            <span className="flex-row items-center gap-4">
                <CreditCard size={13} />
                {activeSecenek.secilenTaksitSayisi > 1
                    ? `${activeSecenek.secilenPosCihazAdi || t('sicak_satis.payment_card_short', 'Kredi Kartı')} (${activeSecenek.secilenTaksitSayisi} ${t('sicak_satis.installment_short', 'Taksit')})`
                    : `${activeSecenek.secilenPosCihazAdi || t('sicak_satis.payment_card_short', 'Kredi Kartı')} (${t('sicak_satis.single_payment', 'Tek Çekim')})`}
            </span>
        );
    };

    return (
        <div className="sicak-satis-customer-step-container">
            {/* 1. SOL SÜTUN: MÜŞTERİ, TESLİMAT, FATURA & NOTLAR */}
            <div className="sicak-satis-customer-form-column">
                {/* 1.1. MÜŞTERİ / CARİ SEÇİMİ KARTI */}
                <div className="sicak-satis-section-card">
                    <div className="sicak-satis-section-header">
                        <div className="sicak-satis-section-title-wrap">
                            <div className="sicak-satis-section-icon primary">
                                <User size={18} />
                            </div>
                            <div>
                                <h4 className="sicak-satis-section-title">
                                    {t('sicak_satis.customer_info_card_title', 'Müşteri / Cari Bilgileri')}
                                </h4>
                            </div>
                        </div>

                        <div className="flex-row items-center gap-8">
                            {formData.cariId && (
                                <span className="sicak-satis-section-badge">
                                    {t('common.selected', 'Kayıtlı Cari')}
                                </span>
                            )}
                            <BaseButton
                                variant="outline"
                                className="sicak-satis-compact-btn"
                                onClick={onOpenQuickCariModal}
                                icon={<UserPlus size={14} />}
                                text={t('sicak_satis.quick_cari_btn', 'Hızlı Yeni Müşteri')}
                            />
                        </div>
                    </div>

                    <div className="form-grid">
                        <div id="sicakSatisCariFieldWrap" className="flex-col gap-6 col-span-2">
                            <label className="sicak-satis-mini-label">
                                {t('orders.customer', 'Kayıtlı Müşteri (Cari)')}
                            </label>
                            <CariSeciciInput
                                value={formData.cariMetni || ''}
                                onChange={(e) => onMasterChange('cariMetni', e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Tab' && formData.cariMetni && !formData.cariId) {
                                        e.preventDefault();
                                        onOpenCariModal();
                                    }
                                }}
                                onMenuClick={onOpenCariModal}
                                hasSelection={Boolean(formData.cariId)}
                                onClear={() => {
                                    onMasterChange('cariId', '');
                                    onMasterChange('cariMetni', '');
                                }}
                                detailsUrl={formData.cariId ? `/cariler?id=${formData.cariId}` : null}
                                placeholder={t(
                                    'sicak_satis.select_customer_placeholder',
                                    'Kayıtlı müşteri ara, seç veya sağdan hızlı yeni müşteri ekle...'
                                )}
                            />
                            <FieldError error={errors.cariId} />
                        </div>
                    </div>

                    {!formData.cariId && (
                        <div className="sicak-satis-guest-hint">
                            <Info size={14} className="shrink-0" />
                            <span>
                                {t(
                                    'sicak_satis.guest_quote_hint',
                                    'Misafir Teklif: Kayıtlı cari seçmeden yalnızca aşağıdaki ad-soyad ve telefon ile teklif kaydedebilirsiniz. Siparişe dönüştürürken kayıtlı cari seçmeniz veya hızlı oluşturmanız gerekir.'
                                )}
                            </span>
                        </div>
                    )}
                </div>

                {/* 1.2. TESLİMAT & SEVK BİLGİLERİ KARTI */}
                <div className="sicak-satis-section-card">
                    <div className="sicak-satis-section-header">
                        <div className="sicak-satis-section-title-wrap">
                            <div className="sicak-satis-section-icon accent">
                                <MapPin size={18} />
                            </div>
                            <div>
                                <h4 className="sicak-satis-section-title">
                                    {t('sicak_satis.shipping_info_card_title', 'İletişim & Teslimat Bilgileri')}
                                </h4>
                            </div>
                        </div>
                        {onOpenAddressModal && formData.cariId && (
                            <BaseButton
                                variant="outline"
                                className="sicak-satis-compact-btn"
                                onClick={() => onOpenAddressModal('sevk')}
                                icon={<ExternalLink size={13} />}
                                text={t('sicak_satis.select_address_from_list', 'Cari Adreslerinden Seç')}
                            />
                        )}
                    </div>

                    <div className="form-grid">
                        <div className="flex-col gap-6">
                            <label className="sicak-satis-mini-label">
                                {t('auto_teslim_alacak_kisi_bea9', 'Müşteri / Teslim Alacak Kişi')}
                                {!formData.cariId && <span className="text-danger"> *</span>}
                            </label>
                            <BaseInput
                                name="teslimAlacakKisi"
                                icon={<User size={15} />}
                                value={formData.teslimAlacakKisi || ''}
                                onChange={(e) => onMasterChange('teslimAlacakKisi', e.target.value)}
                                error={Boolean(errors.teslimAlacakKisi)}
                                placeholder={t('auto_isim_soyisim', 'İsim Soyisim')}
                            />
                            <FieldError error={errors.teslimAlacakKisi} />
                        </div>

                        <div className="flex-col gap-6">
                            <label className="sicak-satis-mini-label">
                                {t('auto_iletisim_numarasi', 'İletişim Numarası')}
                            </label>
                            <PhoneInput
                                name="nakliyeTelefon"
                                value={formData.nakliyeTelefon || ''}
                                onChange={(val) => onMasterChange('nakliyeTelefon', val)}
                                placeholder={t('auto_telefon', 'Telefon')}
                            />
                        </div>

                        <div className="col-span-2">
                            <AcikAdresAutocomplete
                                value={formData.sevkAdres?.acikAdres || formData.sevkAdres?.adres || ''}
                                ilId={formData.sevkAdres?.ilId ?? null}
                                ilceId={formData.sevkAdres?.ilceId ?? null}
                                ilAdi={formData.sevkAdres?.ilAdi ?? null}
                                ilceAdi={formData.sevkAdres?.ilceAdi ?? null}
                                adresKoyId={formData.sevkAdres?.adresKoyId ?? null}
                                adresMahalleId={formData.sevkAdres?.adresMahalleId ?? null}
                                adresCaddeSokakId={formData.sevkAdres?.adresCaddeSokakId ?? null}
                                adresDisKapiId={formData.sevkAdres?.adresDisKapiId ?? null}
                                adresIcKapiId={formData.sevkAdres?.adresIcKapiId ?? null}
                                label={t('auto_teslimat_adresi_label', 'Teslimat / Sevk Açık Adresi')}
                                placeholder={t(
                                    'sicak_satis.shipping_address_placeholder',
                                    'Mahalle, cadde, bina ve daire bilgilerini giriniz...'
                                )}
                                rows={2}
                                onChange={(text) =>
                                    handleSevkAdresChange({
                                        ...(formData.sevkAdres || {}),
                                        acikAdres: text,
                                        adres: text
                                    })
                                }
                                onSelectHierarchy={(patch: AcikAdresHierarchyPatch) =>
                                    handleSevkAdresChange({
                                        ...(formData.sevkAdres || {}),
                                        ilId: patch.adresIlId !== undefined ? patch.adresIlId : (formData.sevkAdres?.ilId ?? null),
                                        ilAdi: patch.ilAdi !== undefined ? patch.ilAdi : (formData.sevkAdres?.ilAdi ?? null),
                                        ilceId: patch.adresIlceId !== undefined ? patch.adresIlceId : (formData.sevkAdres?.ilceId ?? null),
                                        ilceAdi: patch.ilceAdi !== undefined ? patch.ilceAdi : (formData.sevkAdres?.ilceAdi ?? null),
                                        adresKoyId: patch.adresKoyId !== undefined ? patch.adresKoyId : (formData.sevkAdres?.adresKoyId ?? null),
                                        adresMahalleId: patch.adresMahalleId !== undefined ? patch.adresMahalleId : (formData.sevkAdres?.adresMahalleId ?? null),
                                        adresCaddeSokakId: patch.adresCaddeSokakId ?? null,
                                        adresDisKapiId: patch.adresDisKapiId ?? null,
                                        adresIcKapiId: patch.adresIcKapiId ?? null,
                                        acikAdres: patch.adres,
                                        adres: patch.adres
                                    })
                                }
                            />
                        </div>
                    </div>
                </div>

                {/* 1.3. FATURA BİLGİLERİ KARTI ("TESLİMATLA AYNI" ANAHTARIYLA SADELEŞTİRİLMİŞ) */}
                <div className="sicak-satis-section-card">
                    <div className="sicak-satis-section-header">
                        <div className="sicak-satis-section-title-wrap">
                            <div className="sicak-satis-section-icon primary">
                                <Building size={18} />
                            </div>
                            <div>
                                <h4 className="sicak-satis-section-title">
                                    {t('sicak_satis.invoice_info_card_title', 'Fatura Bilgileri')}
                                </h4>
                            </div>
                        </div>

                        <div className="flex-row items-center gap-10">
                            <BaseSwitch
                                checked={Boolean(formData.faturaTeslimatAyni)}
                                onChange={(e) => onMasterChange('faturaTeslimatAyni', e.target.checked)}
                                label={
                                    <span className="text-12 font-medium text-secondary">
                                        {t('sicak_satis.invoice_same_as_shipping', 'Teslimat bilgileri ile aynı')}
                                    </span>
                                }
                            />
                            {!formData.faturaTeslimatAyni && onOpenAddressModal && formData.cariId && (
                                <BaseButton
                                    variant="outline"
                                    className="sicak-satis-compact-btn"
                                    onClick={() => onOpenAddressModal('fatura')}
                                    icon={<ExternalLink size={13} />}
                                    text={t('sicak_satis.select_address_from_list', 'Cari Adreslerinden Seç')}
                                />
                            )}
                        </div>
                    </div>

                    {!formData.faturaTeslimatAyni && (
                        <div className="form-grid">
                            <div className="flex-col gap-6 col-span-2">
                                <label className="sicak-satis-mini-label">
                                    {t('auto_fatura_unvani', 'Fatura Ünvanı')}
                                </label>
                                <BaseInput
                                    name="faturaUnvan"
                                    icon={<Building size={15} />}
                                    value={formData.faturaUnvan || ''}
                                    onChange={(e) => onMasterChange('faturaUnvan', e.target.value)}
                                    placeholder={t('auto_fatura_unvani_placeholder', 'Fatura ünvanı...')}
                                />
                            </div>

                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('Vergi Dairesi', 'Vergi Dairesi')}
                                </label>
                                <BaseInput
                                    name="vergiDairesi"
                                    value={formData.vergiDairesi || ''}
                                    onChange={(e) => onMasterChange('vergiDairesi', e.target.value)}
                                    placeholder={t('auto_vergi_dairesi_placeholder', 'Vergi dairesi...')}
                                />
                            </div>

                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('Vergi No', 'Vergi No / TC Kimlik No')}
                                </label>
                                <BaseInput
                                    name="vergiNo"
                                    value={formData.vergiNo || ''}
                                    onChange={(e) => onMasterChange('vergiNo', e.target.value)}
                                    placeholder={t('auto_vergi_no_placeholder', 'Vergi no / TC Kimlik No...')}
                                />
                            </div>

                            <div className="col-span-2">
                                <AcikAdresAutocomplete
                                    value={formData.faturaAdres?.acikAdres || formData.faturaAdres?.adres || ''}
                                    ilId={formData.faturaAdres?.ilId ?? null}
                                    ilceId={formData.faturaAdres?.ilceId ?? null}
                                    ilAdi={formData.faturaAdres?.ilAdi ?? null}
                                    ilceAdi={formData.faturaAdres?.ilceAdi ?? null}
                                    adresKoyId={formData.faturaAdres?.adresKoyId ?? null}
                                    adresMahalleId={formData.faturaAdres?.adresMahalleId ?? null}
                                    adresCaddeSokakId={formData.faturaAdres?.adresCaddeSokakId ?? null}
                                    adresDisKapiId={formData.faturaAdres?.adresDisKapiId ?? null}
                                    adresIcKapiId={formData.faturaAdres?.adresIcKapiId ?? null}
                                    label={t('auto_fatura_adresi_label', 'Fatura Açık Adresi')}
                                    placeholder={t(
                                        'sicak_satis.invoice_address_placeholder',
                                        'Fatura adresi giriniz...'
                                    )}
                                    rows={2}
                                    onChange={(text) =>
                                        handleFaturaAdresChange({
                                            ...(formData.faturaAdres || {}),
                                            acikAdres: text,
                                            adres: text
                                        })
                                    }
                                    onSelectHierarchy={(patch: AcikAdresHierarchyPatch) =>
                                        handleFaturaAdresChange({
                                            ...(formData.faturaAdres || {}),
                                            ilId: patch.adresIlId !== undefined ? patch.adresIlId : (formData.faturaAdres?.ilId ?? null),
                                            ilAdi: patch.ilAdi !== undefined ? patch.ilAdi : (formData.faturaAdres?.ilAdi ?? null),
                                            ilceId: patch.adresIlceId !== undefined ? patch.adresIlceId : (formData.faturaAdres?.ilceId ?? null),
                                            ilceAdi: patch.ilceAdi !== undefined ? patch.ilceAdi : (formData.faturaAdres?.ilceAdi ?? null),
                                            adresKoyId: patch.adresKoyId !== undefined ? patch.adresKoyId : (formData.faturaAdres?.adresKoyId ?? null),
                                            adresMahalleId: patch.adresMahalleId !== undefined ? patch.adresMahalleId : (formData.faturaAdres?.adresMahalleId ?? null),
                                            adresCaddeSokakId: patch.adresCaddeSokakId ?? null,
                                            adresDisKapiId: patch.adresDisKapiId ?? null,
                                            adresIcKapiId: patch.adresIcKapiId ?? null,
                                            acikAdres: patch.adres,
                                            adres: patch.adres
                                        })
                                    }
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* 1.4. TEKLİF & PAZARLIK NOTLARI KARTI */}
                <div className="sicak-satis-section-card">
                    <div className="sicak-satis-section-header">
                        <div className="sicak-satis-section-title-wrap">
                            <div className="sicak-satis-section-icon primary">
                                <AlignLeft size={18} />
                            </div>
                            <div>
                                <h4 className="sicak-satis-section-title">
                                    {t('sicak_satis.notes_info_card_title', 'Teklif & Pazarlık Notları')}
                                </h4>
                            </div>
                        </div>
                    </div>

                    <NotInput
                        name="aciklama"
                        value={formData.aciklama || ''}
                        onChange={(e: any) =>
                            onMasterChange('aciklama', e?.target ? e.target.value : e)
                        }
                        placeholder={t(
                            'sicak_satis.quote_notes_placeholder',
                            'Müşteri özel talepleri, teslimat tarihi veya pazarlık notları...'
                        )}
                        rows={3}
                    />
                </div>
            </div>

            {/* 2. SAĞ SÜTUN (STICKY): TEKLİF ÖZETİ, KARŞILAŞTIRMA & YAZDIRMA */}
            <div className="sicak-satis-customer-summary-column">
                <div className="sicak-satis-section-card">
                    <div className="sicak-satis-section-header">
                        <div className="sicak-satis-section-title-wrap">
                            <div className="sicak-satis-section-icon accent">
                                <Package size={18} />
                            </div>
                            <div>
                                <h4 className="sicak-satis-section-title">
                                    {t('sicak_satis.summary_card_title', 'Teklif ve Seçenek Özeti')}
                                </h4>
                            </div>
                        </div>

                        {secenekler.length >= 2 && onOpenCompareModal && (
                            <BaseButton
                                variant="outline"
                                className="sicak-satis-compact-btn"
                                onClick={onOpenCompareModal}
                                icon={<Columns2 size={14} />}
                                text={t('sicak_satis.compare_options_short', 'Karşılaştır')}
                            />
                        )}
                    </div>

                    {/* Alternatif Seçenek Seçimi */}
                    {secenekler.length > 1 && (
                        <div className="flex-col gap-6">
                            <span className="sicak-satis-mini-label">
                                {t('sicak_satis.selected_option_label', 'Aktif Teklif Seçeneği')}:
                            </span>
                            <div className="sicak-satis-pos-tabs">
                                {secenekler.map((sec) => (
                                    <BaseButton
                                        key={sec.id}
                                        variant={sec.id === activeSecenekId ? 'primary' : 'outline'}
                                        className={`sicak-satis-summary-option-btn ${
                                            sec.id === activeSecenekId ? 'is-active' : ''
                                        }`}
                                        onClick={() => onSelectSecenekId(sec.id)}
                                        icon={<Layers size={13} />}
                                        text={`${sec.secenekAdi} (${sec.kalemler.length})`}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Sepet Kalemleri Önizleme Listesi */}
                    <div className="flex-col gap-6">
                        <span className="sicak-satis-mini-label">
                            {t('sicak_satis.items_preview_title', 'Sepetteki Ürünler')} (
                            {activeSecenek.kalemler.length}):
                        </span>

                        {activeSecenek.kalemler.length === 0 ? (
                            <div className="text-secondary text-12 p-12 text-center border-dashed border-radius-8">
                                {t('sicak_satis.no_items_in_cart', 'Bu seçenekte henüz ürün bulunmamaktadır.')}
                            </div>
                        ) : (
                            <div className="sicak-satis-summary-items-list">
                                {activeSecenek.kalemler.map((kalem) => {
                                    const isOverStock = kalem.miktar > kalem.satilabilirStokMiktari;
                                    return (
                                        <div key={kalem.id} className="sicak-satis-summary-item-row">
                                            <div className="flex-col min-w-0 flex-1">
                                                <span
                                                    className="sicak-satis-summary-item-name"
                                                    title={kalem.urunAdi}
                                                >
                                                    {kalem.urunAdi}
                                                </span>
                                                <span className="sicak-satis-summary-item-qty">
                                                    {kalem.miktar} {kalem.birimAdi} x{' '}
                                                    {formatMoney(kalem.teklifBirimFiyati)} {currencySymbol}
                                                    {isOverStock && (
                                                        <span className="sicak-satis-inline-stock-warn">
                                                            <AlertTriangle size={11} />
                                                            {t('sicak_satis.over_stock_short', 'Tedarik')}
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                            <span className="sicak-satis-summary-item-price">
                                                {formatMoney(kalem.satirToplam)} {currencySymbol}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Finansal Kırılım Tablosu */}
                    <div className="sicak-satis-summary-breakdown">
                        <div className="sicak-satis-summary-row">
                            <span>{t('sicak_satis.list_price_total', 'Liste Fiyatı Toplamı')}</span>
                            <span>
                                {formatMoney(activeSummary.listeToplam)} {currencySymbol}
                            </span>
                        </div>

                        {activeSummary.satirIskontoToplam > 0 && (
                            <div className="sicak-satis-summary-row highlight">
                                <span>{t('sicak_satis.line_discounts_total', 'Satır İskontoları')}</span>
                                <span>
                                    -{formatMoney(activeSummary.satirIskontoToplam)} {currencySymbol}
                                </span>
                            </div>
                        )}

                        {activeSecenek.kampanyaIndirimTutari > 0 && (
                            <div className="sicak-satis-summary-row highlight">
                                <span>
                                    {t('sicak_satis.campaign_discount', 'Kampanya İndirimi')}
                                    {activeSecenek.uygulananKampanyaAdi
                                        ? ` (${activeSecenek.uygulananKampanyaAdi})`
                                        : ''}
                                </span>
                                <span>
                                    -{formatMoney(activeSecenek.kampanyaIndirimTutari)} {currencySymbol}
                                </span>
                            </div>
                        )}

                        {activeSecenek.ekPazarlikIndirimTutari > 0 && (
                            <div className="sicak-satis-summary-row highlight">
                                <span>{t('sicak_satis.extra_bargain_discount', 'Ek Pazarlık İndirimi')}</span>
                                <span>
                                    -{formatMoney(activeSecenek.ekPazarlikIndirimTutari)} {currencySymbol}
                                </span>
                            </div>
                        )}

                        {activeSummary.vadeFarkiTutari > 0 && (
                            <div className="sicak-satis-summary-row">
                                <span>{t('sicak_satis.maturity_diff_amount', 'Vade Farkı')}</span>
                                <span>
                                    +{formatMoney(activeSummary.vadeFarkiTutari)} {currencySymbol}
                                </span>
                            </div>
                        )}

                        <div className="sicak-satis-summary-row">
                            <span>{t('sicak_satis.net_offer_amount', 'Net Teklif Tutarı')}</span>
                            <strong>
                                {formatMoney(activeSummary.netSatisToplam)} {currencySymbol}
                            </strong>
                        </div>

                        <div className="sicak-satis-summary-row">
                            <span>{t('sicak_satis.payment_plan_summary', 'Ödeme & Vade Planı')}</span>
                            {renderPaymentPlanLabel()}
                        </div>
                    </div>

                    {/* Nihai Ödenecek Tutar Kutusu */}
                    <div className="sicak-satis-summary-final-box">
                        <span className="sicak-satis-summary-final-label">
                            {t('sicak_satis.final_payable_total', 'Nihai Ödenecek Tutar')}
                        </span>
                        <div className="sicak-satis-summary-final-value">
                            {formatMoney(finalPayable)} {currencySymbol}
                        </div>
                        {isInstallmentMode && activeSecenek.secilenTaksitSayisi > 1 && (
                            <span className="sicak-satis-summary-final-subtext">
                                {formatMoney(finalPayable / activeSecenek.secilenTaksitSayisi)} {currencySymbol} x{' '}
                                {activeSecenek.secilenTaksitSayisi} {t('sicak_satis.month_short', 'Ay')}
                            </span>
                        )}
                    </div>

                    {/* Yazdır / PDF Önizleme Aksiyonu */}
                    {onOpenPrintPreview && (
                        <BaseButton
                            variant="outline"
                            className="w-full justify-center"
                            onClick={onOpenPrintPreview}
                            disabled={activeSecenek.kalemler.length === 0}
                            icon={<Printer size={15} />}
                            text={t('sicak_satis.menu_print_preview', 'Teklifi Yazdır / PDF Önizle')}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default SicakSatisTuketiciStep;
