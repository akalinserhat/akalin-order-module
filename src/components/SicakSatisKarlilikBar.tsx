/**
 * Webakus ERP - Sıcak Satış Sabit Footer Kârlılık & Canlı Özet Barı (SicakSatisKarlilikBar.tsx)
 *
 * Başlıca Sorumlulukları:
 * - BaseWizardPage'in sabit (sticky) footerSummary alanı içine tek satırda entegre olarak çalışır.
 * - Varsayılan olarak "Kamuflaj Modu" (Teklif Skoru 0-100 + dinamik renkli ilerleme çubuğu) açıktır;
 *   müşteri ekranı görse dahi gerçek maliyet veya kâr tutarı gizli kalır.
 * - Göz (👁️) düğmesine tıklandığında gerçek net kâr, alış maliyeti, kampanya hakedişi, BSH fiyat farkı
 *   ve POS banka kesintisi kırılımını anında gösterir.
 * - Aktif teklif seçeneğinin güncel net / taksitli tutarını canlı yansıtır.
 */

import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Eye,
    EyeOff,
    ShieldCheck,
    AlertTriangle,
    TrendingUp,
    Flame
} from 'lucide-react';
import { BaseButton } from '@akalin/ui';

export interface SicakSatisKarlilikBarProps {
    secenekAdi: string;
    currencySymbol: string;
    odemeTuru: number;
    netSatisToplam: number;
    taksitliToplam: number;
    secilenTaksitSayisi: number;
    toplamAlisMaliyeti: number;
    kampanyaFirmaHakEdisTutari: number;
    toplamBshFiyatFarki: number;
    posKomisyonTutari: number;
    gercekNetKarTutari: number;
    gercekNetKarOrani: number;
    kritikKarOrani: number;
    hedefKarOrani: number;
    yuksekKarOrani: number;
    kalemSayisi: number;
}

const SicakSatisKarlilikBar: React.FC<SicakSatisKarlilikBarProps> = ({
    secenekAdi,
    currencySymbol,
    odemeTuru,
    netSatisToplam,
    taksitliToplam,
    secilenTaksitSayisi,
    toplamAlisMaliyeti,
    kampanyaFirmaHakEdisTutari,
    toplamBshFiyatFarki,
    posKomisyonTutari,
    gercekNetKarTutari,
    gercekNetKarOrani,
    kritikKarOrani = 5,
    hedefKarOrani = 15,
    yuksekKarOrani = 25,
    kalemSayisi
}) => {
    const { t } = useTranslation();
    const [isRevealed, setIsRevealed] = useState(false);

    const formatMoney = (val: number) =>
        (val || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const teklifSkoru = useMemo(() => {
        if (kalemSayisi === 0 || netSatisToplam <= 0) return 0;
        if (gercekNetKarOrani <= 0) {
            return Math.max(5, Math.round(15 + gercekNetKarOrani));
        }
        const maxRef = Math.max(yuksekKarOrani * 1.4, 35);
        return Math.min(100, Math.max(8, Math.round((gercekNetKarOrani / maxRef) * 100)));
    }, [kalemSayisi, netSatisToplam, gercekNetKarOrani, yuksekKarOrani]);

    const levelInfo = useMemo(() => {
        if (kalemSayisi === 0 || netSatisToplam <= 0) {
            return {
                levelClass: 'neutral',
                badgeLabel: t('sicak_satis.score_waiting', 'Sepet Bekleniyor'),
                icon: <ShieldCheck size={14} />
            };
        }
        if (gercekNetKarOrani < kritikKarOrani) {
            return {
                levelClass: 'danger',
                badgeLabel: t('sicak_satis.score_critical', 'Kritik Sınır'),
                icon: <AlertTriangle size={14} />
            };
        }
        if (gercekNetKarOrani < hedefKarOrani) {
            return {
                levelClass: 'warning',
                badgeLabel: t('sicak_satis.score_acceptable', 'Kabul Edilebilir'),
                icon: <Flame size={14} />
            };
        }
        if (gercekNetKarOrani < yuksekKarOrani) {
            return {
                levelClass: 'primary',
                badgeLabel: t('sicak_satis.score_ideal', 'İdeal Teklif'),
                icon: <ShieldCheck size={14} />
            };
        }
        return {
            levelClass: 'success',
            badgeLabel: t('sicak_satis.score_high', 'Yüksek Performans'),
            icon: <TrendingUp size={14} />
        };
    }, [kalemSayisi, netSatisToplam, gercekNetKarOrani, kritikKarOrani, hedefKarOrani, yuksekKarOrani, t]);

    const displayPayable = odemeTuru === 2 || odemeTuru === 3 ? taksitliToplam : netSatisToplam;
    const aylikOdeme =
        (odemeTuru === 2 || odemeTuru === 3) && secilenTaksitSayisi > 1
            ? displayPayable / secilenTaksitSayisi
            : displayPayable;

    return (
        <div className="sicak-satis-sticky-bar">
            <div className="sicak-satis-sticky-bar-top">
                {/* SOL: KAMUFLAJLI SKOR VE İLERLEME ÇUBUĞU */}
                <div className="sicak-satis-sticky-score-block">
                    <div className="sicak-satis-score-badge-group">
                        <span className={`sicak-satis-level-pill compact ${levelInfo.levelClass}`}>
                            {levelInfo.icon}
                            <span className="sicak-satis-level-label-text">{levelInfo.badgeLabel}</span>
                        </span>

                        <span className="sicak-satis-score-text">
                            <span className="sicak-satis-score-prefix">
                                {t('sicak_satis.offer_score_label', 'Skor')}:{' '}
                            </span>
                            <strong>{teklifSkoru}/100</strong>
                        </span>

                        <BaseButton
                            variant="outline"
                            className={`sicak-satis-eye-btn ${isRevealed ? 'active' : ''}`}
                            onClick={() => setIsRevealed((prev) => !prev)}
                            icon={isRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                            text={
                                isRevealed
                                    ? t('sicak_satis.hide_margin_short', 'Gizle')
                                    : t('sicak_satis.inspect_margin_short', 'Kâr Analizi')
                            }
                            title={
                                isRevealed
                                    ? t(
                                          'sicak_satis.hide_profit_details',
                                          'Maliyet ve Kâr Detaylarını Gizle (Kamuflaj Modu)'
                                      )
                                    : t(
                                          'sicak_satis.show_profit_details',
                                          'Gerçek Net Kâr ve Maliyet Kırılımını Göster'
                                      )
                            }
                        />

                        {isRevealed && (
                            <span className={`sicak-satis-profit-value ${levelInfo.levelClass}`}>
                                {t('sicak_satis.real_net_profit', 'Net Kâr')}:{' '}
                                {formatMoney(gercekNetKarTutari)} {currencySymbol} (%
                                {gercekNetKarOrani.toFixed(1)})
                            </span>
                        )}
                    </div>

                    <div className="sicak-satis-progress-track compact">
                        <div
                            className={`sicak-satis-progress-fill ${levelInfo.levelClass}`}
                            style={{ width: `${teklifSkoru}%` }}
                        />
                    </div>
                </div>

                {/* SAĞ: AKTİF SEÇENEK ÖZETİ */}
                <div className="sicak-satis-sticky-total-block">
                    <span className="sicak-satis-footer-option-name">
                        {secenekAdi} • {kalemSayisi} {t('sicak_satis.item_short', 'Ürün')}
                    </span>
                    <div className="sicak-satis-sticky-price-line">
                        <strong className="sicak-satis-footer-price">
                            {formatMoney(displayPayable)} {currencySymbol}
                        </strong>
                        {(odemeTuru === 2 || odemeTuru === 3) && secilenTaksitSayisi > 1 && (
                            <span className="sicak-satis-footer-installment-note">
                                ({secilenTaksitSayisi} x {formatMoney(aylikOdeme)} {currencySymbol})
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* GÖZ İKONU AÇILDIĞINDA GÖRÜNEN MALİYET / HAKEDİŞ KIRILIMI */}
            {isRevealed && (
                <div className="sicak-satis-secret-breakdown compact">
                    <div className="sicak-satis-secret-chip">
                        <span className="label">{t('sicak_satis.net_sale', 'Net Satış')}:</span>
                        <span className="val">
                            {formatMoney(netSatisToplam)} {currencySymbol}
                        </span>
                    </div>
                    <div className="sicak-satis-secret-chip cost">
                        <span className="label">-{t('sicak_satis.purchase_cost', 'Alış Maliyeti')}:</span>
                        <span className="val">
                            {formatMoney(toplamAlisMaliyeti)} {currencySymbol}
                        </span>
                    </div>
                    <div className="sicak-satis-secret-chip support">
                        <span className="label">+{t('sicak_satis.campaign_vendor_rebate', 'Kampanya Hakedişi')}:</span>
                        <span className="val">
                            {formatMoney(kampanyaFirmaHakEdisTutari)} {currencySymbol}
                        </span>
                    </div>
                    <div className="sicak-satis-secret-chip support">
                        <span className="label">+{t('sicak_satis.bsh_price_diff', 'BSH Fiyat Farkı')}:</span>
                        <span className="val">
                            {formatMoney(toplamBshFiyatFarki)} {currencySymbol}
                        </span>
                    </div>
                    <div className="sicak-satis-secret-chip cost">
                        <span className="label">-{t('sicak_satis.pos_bank_deduction', 'POS Kesintisi')}:</span>
                        <span className="val">
                            {formatMoney(posKomisyonTutari)} {currencySymbol}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SicakSatisKarlilikBar;
