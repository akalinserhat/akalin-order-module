/**
 * Webakus ERP - Sıcak Satış Sabit Alt Sepet Özet Barı (SicakSatisSepetFooterBar.tsx)
 *
 * Başlıca Sorumlulukları:
 * - BaseWizardPage sabit alt çubuğunda (footerSummary) sepetteki ürün çeşidi, toplam adet
 *   ve KDV dahil genel toplamı canlı olarak göstermek.
 * - Tıklandığında açılır sepet çekmecesini (SicakSatisSepetDrawer) tetiklemek.
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, ChevronUp } from 'lucide-react';
import { BaseButton } from '@akalin/ui';
import {
    SicakSatisSepetOzeti,
    formatMoneyTr,
    formatQtyTr
} from '../../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisSepetFooterBarProps {
    ozet: SicakSatisSepetOzeti;
    currencySymbol: string;
    onOpenCart: () => void;
}

const SicakSatisSepetFooterBar: React.FC<SicakSatisSepetFooterBarProps> = ({
    ozet,
    currencySymbol,
    onOpenCart
}) => {
    const { t } = useTranslation();
    const hasItems = ozet.kalemSayisi > 0;

    return (
        <div
            className={`ssv-footer-bar ${hasItems ? 'has-items' : ''}`}
            onClick={onOpenCart}
            role="presentation"
        >
            <div className="ssv-footer-left">
                <span className="ssv-footer-cart-icon" aria-hidden="true">
                    <ShoppingCart size={18} />
                    {hasItems && (
                        <span className="ssv-footer-count-dot">{formatQtyTr(ozet.toplamAdet)}</span>
                    )}
                </span>

                <div className="ssv-footer-meta">
                    <span className="ssv-footer-label">
                        {hasItems
                            ? t('sicak_satis.vitrin.cart_summary_counts', '{{items}} çeşit · {{qty}} adet', {
                                  items: ozet.kalemSayisi,
                                  qty: formatQtyTr(ozet.toplamAdet)
                              })
                            : t('sicak_satis.vitrin.cart_empty_short', 'Henüz ürün eklenmedi')}
                    </span>
                    <span className="ssv-footer-total ssv-tabular">
                        {formatMoneyTr(ozet.genelToplam)} {currencySymbol}
                    </span>
                </div>
            </div>

            <BaseButton
                variant="outline"
                className="ssv-footer-open-btn"
                icon={<ChevronUp size={15} />}
                iconPosition="right"
                text={t('sicak_satis.vitrin.open_cart', 'Sepeti Gör')}
                onClick={(e) => {
                    e.stopPropagation();
                    onOpenCart();
                }}
            />
        </div>
    );
};

export default SicakSatisSepetFooterBar;
