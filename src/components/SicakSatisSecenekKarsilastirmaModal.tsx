/**
 * Webakus ERP - Sıcak Satış Alternatif Seçenek Karşılaştırma & Müşteri Sunum Modalı
 * (SicakSatisSecenekKarsilastirmaModal.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Birden fazla teklif alternatifi (Seçenek 1, 2, 3...) oluşturulduğunda müşteriye yan yana
 *   sade, anlaşılır karşılaştırma kartları sunar.
 * - Güvenlik / Kamuflaj Kuralı: Hiçbir iç maliyet, alış fiyatı, kâr oranı, POS banka kesintisi
 *   veya BSH fiyat farkı hakediş bilgisi bu görünümde ASLA yer almaz.
 * - Tek tıkla istenen seçeneği aktif teklif olarak işaretleme veya Yazdır/PDF ekranına geçme imkânı verir.
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    CheckCircle2,
    CreditCard,
    Banknote,
    Landmark,
    TrendingDown,
    Printer,
    Package,
    Gift
} from 'lucide-react';
import { BasePopup, BaseButton } from '@akalin/ui';
import { SicakSatisTeklifSecenegiState } from '../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisSecenekKarsilastirmaModalProps {
    isOpen: boolean;
    onClose: () => void;
    secenekler: SicakSatisTeklifSecenegiState[];
    activeSecenekId: string;
    currencySymbol: string;
    calculateSecenekSummary: (sec: SicakSatisTeklifSecenegiState) => any;
    onSelectSecenek: (secenekId: string) => void;
    onOpenPrintPreview: () => void;
}

export const SicakSatisSecenekKarsilastirmaModal: React.FC<SicakSatisSecenekKarsilastirmaModalProps> = ({
    isOpen,
    onClose,
    secenekler,
    activeSecenekId,
    currencySymbol,
    calculateSecenekSummary,
    onSelectSecenek,
    onOpenPrintPreview
}) => {
    const { t } = useTranslation();

    if (!isOpen) return null;

    const formatMoney = (val: number) =>
        (val || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const getPaymentLabel = (sec: SicakSatisTeklifSecenegiState) => {
        if (sec.odemeTuru === 1) {
            return {
                icon: <Banknote size={14} />,
                text: t('sicak_satis.payment_cash', 'Nakit / Havale')
            };
        }
        if (sec.odemeTuru === 3) {
            return {
                icon: <Landmark size={14} />,
                text: `${t('sicak_satis.payment_loan_short', 'Tüketici Kredisi')} (${sec.secilenTaksitSayisi} ${t('sicak_satis.month_short', 'Ay')})`
            };
        }
        if (sec.secilenTaksitSayisi > 1) {
            return {
                icon: <CreditCard size={14} />,
                text: `${sec.secilenPosCihazAdi || t('sicak_satis.payment_card_short', 'Kredi Kartı')} • ${sec.secilenTaksitSayisi} ${t('sicak_satis.installment_short', 'Taksit')}`
            };
        }
        return {
            icon: <CreditCard size={14} />,
            text: `${sec.secilenPosCihazAdi || t('sicak_satis.payment_card_short', 'Kredi Kartı')} • ${t('sicak_satis.single_payment', 'Tek Çekim')}`
        };
    };

    return (
        <BasePopup
            isOpen={isOpen}
            onClose={onClose}
            title={t('sicak_satis.compare_modal_title', 'Teklif Seçenekleri Karşılaştırması')}
            modalSize="xl"
            hideFooter={true}
        >
            <div className="sicak-satis-compare-container">
                <div className="sicak-satis-compare-topbar">
                    <p className="sicak-satis-compare-subtitle">
                        {t(
                            'sicak_satis.compare_modal_subtitle',
                            'Müşteri sunumu için hazırlanan sade karşılaştırma görünümü. Tercih edilen alternatifi tek tıkla seçebilirsiniz.'
                        )}
                    </p>
                    <BaseButton
                        variant="outline"
                        onClick={() => {
                            onClose();
                            onOpenPrintPreview();
                        }}
                        icon={<Printer size={15} />}
                        text={t('sicak_satis.menu_print_preview', 'Yazdır / PDF Önizle')}
                    />
                </div>

                <div className="sicak-satis-compare-grid">
                    {secenekler.map((sec) => {
                        const sum = calculateSecenekSummary(sec);
                        const isSelected = sec.id === activeSecenekId;
                        const isInstallment = sec.odemeTuru === 2 || sec.odemeTuru === 3;
                        const finalAmount = isInstallment ? sum.taksitliToplam : sum.netSatisToplam;
                        const monthly =
                            isInstallment && sec.secilenTaksitSayisi > 1
                                ? finalAmount / sec.secilenTaksitSayisi
                                : finalAmount;
                        const savingsRate =
                            sum.listeToplam > 0
                                ? Math.min(100, (sum.toplamMusteriKazanci / sum.listeToplam) * 100)
                                : 0;
                        const payInfo = getPaymentLabel(sec);

                        return (
                            <div
                                key={sec.id}
                                className={`sicak-satis-compare-card ${isSelected ? 'is-active' : ''}`}
                            >
                                {/* Kart Üst Başlığı */}
                                <div className="sicak-satis-compare-card-header">
                                    <div className="sicak-satis-compare-card-title-wrap">
                                        <h4 className="sicak-satis-compare-card-title">{sec.secenekAdi}</h4>
                                        <span className="sicak-satis-compare-count">
                                            <Package size={12} />
                                            {sec.kalemler.length} {t('sicak_satis.item_short', 'Ürün')}
                                        </span>
                                    </div>
                                    {isSelected && (
                                        <span className="sicak-satis-compare-active-pill">
                                            <CheckCircle2 size={12} />
                                            {t('sicak_satis.active_option_tag', 'Seçili')}
                                        </span>
                                    )}
                                </div>

                                {/* Ürün Listesi */}
                                <div className="sicak-satis-compare-items">
                                    {sec.kalemler.length === 0 ? (
                                        <div className="sicak-satis-compare-empty">
                                            {t('sicak_satis.no_items_in_cart', 'Bu seçenekte ürün bulunmuyor.')}
                                        </div>
                                    ) : (
                                        sec.kalemler.map((k) => (
                                            <div key={k.id} className="sicak-satis-compare-item-row">
                                                <div className="sicak-satis-compare-item-left">
                                                    <span className="sicak-satis-compare-item-name">
                                                        {k.urunAdi}
                                                    </span>
                                                    <span className="sicak-satis-compare-item-meta">
                                                        {k.miktar} {k.birimAdi}
                                                    </span>
                                                </div>
                                                <strong className="sicak-satis-compare-item-price">
                                                    {formatMoney(k.satirToplam)} {currencySymbol}
                                                </strong>
                                            </div>
                                        ))
                                    )}
                                </div>

                                {/* Müşteri Avantaj & Ödeme Özeti */}
                                <div className="sicak-satis-compare-summary">
                                    <div className="sicak-satis-compare-row">
                                        <span>{t('sicak_satis.list_price_total', 'Liste Toplamı')}</span>
                                        <span className="strikethrough">
                                            {formatMoney(sum.listeToplam)} {currencySymbol}
                                        </span>
                                    </div>

                                    {sec.uygulananKampanyaAdi && sec.kampanyaIndirimTutari > 0 && (
                                        <div className="sicak-satis-compare-row savings">
                                            <span className="flex-row items-center gap-4">
                                                <Gift size={12} />
                                                <span>{sec.uygulananKampanyaAdi}</span>
                                            </span>
                                            <span>
                                                -{formatMoney(sec.kampanyaIndirimTutari)} {currencySymbol}
                                            </span>
                                        </div>
                                    )}

                                    {sum.toplamMusteriKazanci > 0 && (
                                        <div className="sicak-satis-compare-savings-pill">
                                            <TrendingDown size={14} />
                                            <span>
                                                {t('sicak_satis.compare_total_savings', 'Toplam Kazanç (%{{rate}})', {
                                                    rate: savingsRate.toFixed(1)
                                                })}
                                            </span>
                                            <strong>
                                                {formatMoney(sum.toplamMusteriKazanci)} {currencySymbol}
                                            </strong>
                                        </div>
                                    )}

                                    <div className="sicak-satis-compare-payment-row">
                                        {payInfo.icon}
                                        <span>{payInfo.text}</span>
                                    </div>

                                    <div className="sicak-satis-compare-final">
                                        <span className="sicak-satis-compare-final-label">
                                            {t('sicak_satis.final_payable_total', 'Nihai Ödenecek Tutar')}
                                        </span>
                                        <div className="sicak-satis-compare-final-value">
                                            {formatMoney(finalAmount)} {currencySymbol}
                                        </div>
                                        {isInstallment && sec.secilenTaksitSayisi > 1 && (
                                            <span className="sicak-satis-compare-monthly">
                                                {sec.secilenTaksitSayisi} x {formatMoney(monthly)}{' '}
                                                {currencySymbol} / {t('sicak_satis.month_short', 'Ay')}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Seçim Butonu */}
                                <div className="sicak-satis-compare-card-footer">
                                    <BaseButton
                                        variant={isSelected ? 'success' : 'primary'}
                                        className="w-full justify-center"
                                        onClick={() => {
                                            onSelectSecenek(sec.id);
                                            onClose();
                                        }}
                                        icon={<CheckCircle2 size={15} />}
                                        text={
                                            isSelected
                                                ? t('sicak_satis.selected_option_keep', 'Bu Seçenek Aktif')
                                                : t('sicak_satis.choose_this_option', 'Bu Seçeneği Seç')
                                        }
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </BasePopup>
    );
};

export default SicakSatisSecenekKarsilastirmaModal;
