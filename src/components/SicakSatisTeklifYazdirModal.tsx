/**
 * Webakus ERP - Sıcak Satış Teklif Yazdır & PDF Önizleme Modalı (SicakSatisTeklifYazdirModal.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Kaydedilmeden önce veya sonra canlı teklif verisinden temiz, müşteri dostu A4 teklif önizlemesi üretir.
 * - "Yalnızca Seçili Seçenek" veya "Tüm Seçenekler" modları arasında geçiş sağlar.
 * - Hiçbir iç maliyet, alış fiyatı, kâr marjı veya banka kesintisi bilgisi içermez.
 * - Temiz bir baskı penceresi (PDF / Yazıcı) tetikleyerek ERP kenar çubuğu olmadan profesyonel çıktı alır.
 */

import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Printer, FileText, Layers } from 'lucide-react';
import { BasePopup, BaseButton } from '@akalin/ui';
import {
    SicakSatisTeklifFormData,
    SicakSatisTeklifSecenegiState,
    formatAdresValueToText
} from '../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisTeklifYazdirModalProps {
    isOpen: boolean;
    onClose: () => void;
    formData: SicakSatisTeklifFormData;
    secenekler: SicakSatisTeklifSecenegiState[];
    activeSecenekId: string;
    currencySymbol: string;
    calculateSecenekSummary: (sec: SicakSatisTeklifSecenegiState) => any;
}

export const SicakSatisTeklifYazdirModal: React.FC<SicakSatisTeklifYazdirModalProps> = ({
    isOpen,
    onClose,
    formData,
    secenekler,
    activeSecenekId,
    currencySymbol,
    calculateSecenekSummary
}) => {
    const { t } = useTranslation();
    const [scope, setScope] = useState<'active' | 'all'>(secenekler.length > 1 ? 'all' : 'active');
    const printSheetRef = useRef<HTMLDivElement | null>(null);

    if (!isOpen) return null;

    const formatMoney = (val: number) =>
        (val || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const formatDate = (d?: string | null) => {
        if (!d) return '-';
        const parts = d.split('T')[0].split('-');
        if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
        return d;
    };

    const optionsToRender =
        scope === 'all'
            ? secenekler.filter((s) => s.kalemler.length > 0)
            : secenekler.filter((s) => s.id === activeSecenekId);

    const customerDisplay =
        formData.cariMetni ||
        formData.faturaUnvan ||
        formData.teslimAlacakKisi ||
        t('sicak_satis.print_guest_customer', 'Değerli Müşterimiz');

    const addressDisplay = formatAdresValueToText(formData.sevkAdres, formData.sevkAdresMetni);

    const getPaymentText = (sec: SicakSatisTeklifSecenegiState) => {
        if (sec.odemeTuru === 1) return t('sicak_satis.payment_cash', 'Nakit / Havale');
        if (sec.odemeTuru === 3) {
            return `${t('sicak_satis.payment_loan_short', 'Tüketici Kredisi')} (${sec.secilenTaksitSayisi} ${t('sicak_satis.month_short', 'Ay')})`;
        }
        if (sec.secilenTaksitSayisi > 1) {
            return `${sec.secilenPosCihazAdi || t('sicak_satis.payment_card_short', 'Kredi Kartı')} (${sec.secilenTaksitSayisi} ${t('sicak_satis.installment_short', 'Taksit')})`;
        }
        return `${sec.secilenPosCihazAdi || t('sicak_satis.payment_card_short', 'Kredi Kartı')} (${t('sicak_satis.single_payment', 'Tek Çekim')})`;
    };

    const handleTriggerPrint = () => {
        if (!printSheetRef.current) return;
        const printHtml = printSheetRef.current.innerHTML;
        const win = window.open('', '_blank', 'width=960,height=780');
        if (!win) {
            window.print();
            return;
        }

        const docTitle = `${t('sicak_satis.print_doc_title', 'Satış Teklifi')} - ${formData.belgeNo || formatDate(formData.tarih)}`;
        win.document.open();
        win.document.write(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<title>${docTitle}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; margin: 0; padding: 0; font-size: 12px; line-height: 1.45; }
  .sicak-satis-print-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px; }
  .sicak-satis-print-title { font-size: 20px; font-weight: 800; letter-spacing: 0.4px; margin: 0 0 4px 0; color: #0f172a; }
  .sicak-satis-print-sub { font-size: 12px; color: #475569; margin: 0; }
  .sicak-satis-print-meta { text-align: right; font-size: 12px; }
  .sicak-satis-print-meta div { margin-bottom: 3px; }
  .sicak-satis-print-customer-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; gap: 16px; }
  .sicak-satis-print-option { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; margin-bottom: 18px; page-break-inside: avoid; }
  .sicak-satis-print-option-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
  .sicak-satis-print-option-head h4 { margin: 0; font-size: 15px; font-weight: 700; color: #0f172a; }
  .sicak-satis-print-payment-pill { background: #eef2ff; color: #3730a3; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th { background: #f1f5f9; text-align: left; padding: 7px 8px; font-size: 11px; font-weight: 700; color: #334155; border-bottom: 1px solid #cbd5e1; }
  td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
  .text-right { text-align: right; }
  .text-center { text-align: center; }
  .strikethrough { text-decoration: line-through; color: #64748b; }
  .sicak-satis-print-totals { margin-left: auto; width: 320px; max-width: 100%; }
  .sicak-satis-print-total-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12px; }
  .sicak-satis-print-total-row.discount { color: #059669; font-weight: 600; }
  .sicak-satis-print-total-row.grand { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 8px; font-size: 15px; font-weight: 800; color: #0f172a; }
  .sicak-satis-print-installment { text-align: right; font-size: 12px; color: #3730a3; font-weight: 600; margin-top: 4px; }
  .sicak-satis-print-notes { margin-top: 14px; padding: 10px 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; }
  .sicak-satis-print-disclaimer { margin-top: 18px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b; text-align: center; }
</style>
</head>
<body>${printHtml}</body>
</html>`);
        win.document.close();
        win.focus();
        setTimeout(() => {
            win.print();
        }, 200);
    };

    return (
        <BasePopup
            isOpen={isOpen}
            onClose={onClose}
            title={t('sicak_satis.print_modal_title', 'Teklif Önizleme & Yazdır / PDF')}
            modalSize="xl"
            hideFooter={true}
        >
            <div className="sicak-satis-print-modal-wrap">
                {/* ÜST ARAÇ ÇUBUĞU */}
                <div className="sicak-satis-print-toolbar">
                    <div className="sicak-satis-print-scope-group">
                        {secenekler.length > 1 && (
                            <>
                                <BaseButton
                                    variant={scope === 'all' ? 'primary' : 'outline'}
                                    onClick={() => setScope('all')}
                                    icon={<Layers size={14} />}
                                    text={t('sicak_satis.print_scope_all', 'Tüm Seçenekler ({{count}})', {
                                        count: secenekler.filter((s) => s.kalemler.length > 0).length
                                    })}
                                />
                                <BaseButton
                                    variant={scope === 'active' ? 'primary' : 'outline'}
                                    onClick={() => setScope('active')}
                                    icon={<FileText size={14} />}
                                    text={t('sicak_satis.print_scope_active', 'Yalnızca Aktif Seçenek')}
                                />
                            </>
                        )}
                    </div>

                    <BaseButton
                        variant="primary"
                        onClick={handleTriggerPrint}
                        disabled={optionsToRender.length === 0}
                        icon={<Printer size={15} />}
                        text={t('sicak_satis.print_or_save_pdf', 'Yazdır / PDF Kaydet')}
                    />
                </div>

                {/* A4 ÖNİZLEME SAYFASI */}
                <div className="sicak-satis-print-preview-stage">
                    <div ref={printSheetRef} className="sicak-satis-print-sheet">
                        <div className="sicak-satis-print-header">
                            <div>
                                <h2 className="sicak-satis-print-title">
                                    {t('sicak_satis.print_doc_heading', 'SATIŞ TEKLİFİ')}
                                </h2>
                                <p className="sicak-satis-print-sub">
                                    {t(
                                        'sicak_satis.print_doc_subheading',
                                        'Müşteriye özel hazırlanmış fiyat ve ödeme planı teklifi'
                                    )}
                                </p>
                            </div>
                            <div className="sicak-satis-print-meta">
                                <div>
                                    <strong>{t('sicak_satis.quote_no', 'Teklif No')}:</strong>{' '}
                                    {formData.belgeNo || t('orders.auto_number_placeholder', '[OTOMATIK]')}
                                </div>
                                <div>
                                    <strong>{t('common.date', 'Tarih')}:</strong> {formatDate(formData.tarih)}
                                </div>
                                <div>
                                    <strong>{t('sicak_satis.validity_end_date', 'Son Geçerlilik')}:</strong>{' '}
                                    {formatDate(formData.gecerlilikTarihi)}
                                </div>
                                <div>
                                    <strong>{t('common.currency', 'Para Birimi')}:</strong>{' '}
                                    {formData.paraBirimi || 'TRY'}
                                </div>
                            </div>
                        </div>

                        {/* Müşteri Bilgileri */}
                        <div className="sicak-satis-print-customer-box">
                            <div>
                                <div>
                                    <strong>{t('orders.customer', 'Müşteri')}:</strong> {customerDisplay}
                                </div>
                                {formData.nakliyeTelefon && (
                                    <div>
                                        <strong>{t('auto_telefon', 'Telefon')}:</strong> {formData.nakliyeTelefon}
                                    </div>
                                )}
                                {addressDisplay && (
                                    <div>
                                        <strong>{t('auto_teslimat_adresi_label', 'Teslimat Adresi')}:</strong>{' '}
                                        {addressDisplay}
                                    </div>
                                )}
                            </div>
                            {(formData.vergiDairesi || formData.vergiNo) && (
                                <div>
                                    {formData.vergiDairesi && (
                                        <div>
                                            <strong>{t('Vergi Dairesi', 'Vergi Dairesi')}:</strong>{' '}
                                            {formData.vergiDairesi}
                                        </div>
                                    )}
                                    {formData.vergiNo && (
                                        <div>
                                            <strong>{t('Vergi No', 'Vergi / TC No')}:</strong> {formData.vergiNo}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Seçenekler */}
                        {optionsToRender.map((sec) => {
                            const sum = calculateSecenekSummary(sec);
                            const isInstallment = sec.odemeTuru === 2 || sec.odemeTuru === 3;
                            const finalPayable = isInstallment ? sum.taksitliToplam : sum.netSatisToplam;
                            const monthly =
                                isInstallment && sec.secilenTaksitSayisi > 1
                                    ? finalPayable / sec.secilenTaksitSayisi
                                    : finalPayable;

                            return (
                                <div key={sec.id} className="sicak-satis-print-option">
                                    <div className="sicak-satis-print-option-head">
                                        <h4>{sec.secenekAdi}</h4>
                                        <span className="sicak-satis-print-payment-pill">
                                            {getPaymentText(sec)}
                                        </span>
                                    </div>

                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{t('common.code', 'Kod')}</th>
                                                <th>{t('sicak_satis.col_product_simple', 'Ürün / Hizmet')}</th>
                                                <th className="text-center">
                                                    {t('sicak_satis.col_quantity', 'Miktar')}
                                                </th>
                                                <th className="text-right">
                                                    {t('sicak_satis.col_list_price', 'Liste Fiyatı')}
                                                </th>
                                                <th className="text-right">
                                                    {t('sicak_satis.col_offer_unit_price', 'Teklif Birim')}
                                                </th>
                                                <th className="text-right">
                                                    {t('sicak_satis.col_line_total', 'Toplam')}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sec.kalemler.map((k) => (
                                                <tr key={k.id}>
                                                    <td>{k.urunKodu}</td>
                                                    <td>{k.urunAdi}</td>
                                                    <td className="text-center">
                                                        {k.miktar} {k.birimAdi}
                                                    </td>
                                                    <td className="text-right strikethrough">
                                                        {formatMoney(k.listeFiyati)} {currencySymbol}
                                                    </td>
                                                    <td className="text-right">
                                                        {formatMoney(k.teklifBirimFiyati)} {currencySymbol}
                                                    </td>
                                                    <td className="text-right">
                                                        <strong>
                                                            {formatMoney(k.satirToplam)} {currencySymbol}
                                                        </strong>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    <div className="sicak-satis-print-totals">
                                        <div className="sicak-satis-print-total-row">
                                            <span>{t('sicak_satis.list_price_total', 'Liste Fiyatı Toplamı')}</span>
                                            <span className="strikethrough">
                                                {formatMoney(sum.listeToplam)} {currencySymbol}
                                            </span>
                                        </div>

                                        {sum.toplamMusteriKazanci > 0 && (
                                            <div className="sicak-satis-print-total-row discount">
                                                <span>
                                                    {t('sicak_satis.customer_total_savings', 'Toplam İndirim & Kazanç')}
                                                </span>
                                                <span>
                                                    -{formatMoney(sum.toplamMusteriKazanci)} {currencySymbol}
                                                </span>
                                            </div>
                                        )}

                                        {sum.vadeFarkiTutari > 0 && (
                                            <div className="sicak-satis-print-total-row">
                                                <span>{t('sicak_satis.maturity_diff_amount', 'Vade Farkı')}</span>
                                                <span>
                                                    +{formatMoney(sum.vadeFarkiTutari)} {currencySymbol}
                                                </span>
                                            </div>
                                        )}

                                        <div className="sicak-satis-print-total-row grand">
                                            <span>
                                                {t('sicak_satis.final_payable_total', 'Genel Toplam (KDV Dahil)')}
                                            </span>
                                            <span>
                                                {formatMoney(finalPayable)} {currencySymbol}
                                            </span>
                                        </div>

                                        {isInstallment && sec.secilenTaksitSayisi > 1 && (
                                            <div className="sicak-satis-print-installment">
                                                {sec.secilenTaksitSayisi} x {formatMoney(monthly)}{' '}
                                                {currencySymbol} / {t('sicak_satis.month_short', 'Ay')}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {formData.aciklama && (
                            <div className="sicak-satis-print-notes">
                                <strong>{t('sicak_satis.notes_info_card_title', 'Teklif Notları')}:</strong>{' '}
                                {formData.aciklama}
                            </div>
                        )}

                        <div className="sicak-satis-print-disclaimer">
                            {t(
                                'sicak_satis.print_validity_disclaimer',
                                'Bu teklif {{date}} tarihine kadar geçerlidir. Fiyatlara KDV dahildir.',
                                { date: formatDate(formData.gecerlilikTarihi) }
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </BasePopup>
    );
};

export default SicakSatisTeklifYazdirModal;
