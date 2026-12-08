/**
 * Webakus ERP - Sıcak Satış E-Ticaret Ürün Kartı (SicakSatisUrunCard.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Mağaza tanıtım ve sıcak satış akışına uygun, dokunmatik dostu MD3 ürün kartı sunmak.
 * - Görsel, reyon sıra numarası, teşhir / mağaza stok / toplam stok durumu, marka, ürün grubu,
 *   ürün kodu ve güncel KDV dahil liste fiyatını göstermek.
 * - Tek tıkla "Sepete Ekle" ve sepetteki ürünler için hızlı "- / adet / +" kontrolü sağlamak.
 */

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Package, Plus, Minus, ShoppingCart, Trash2, Check } from 'lucide-react';
import { BaseButton } from '@akalin/ui';
import { SicakSatisVitrinUrunDto } from '../../dtos/SicakSatisVitrinDto';
import { getCurrencySymbol } from '../../utils/currencyUtils';
import { formatMoneyTr, formatQtyTr } from '../../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisUrunCardProps {
    urun: SicakSatisVitrinUrunDto;
    cartQty: number;
    displayOrderNumber?: number;
    showReyonTag?: boolean;
    hasSelectedStore?: boolean;
    onAdd: (urun: SicakSatisVitrinUrunDto) => void;
    onIncrement: (urunId: number) => void;
    onDecrement: (urunId: number) => void;
}

const SicakSatisUrunCard: React.FC<SicakSatisUrunCardProps> = ({
    urun,
    cartQty,
    displayOrderNumber,
    showReyonTag = false,
    hasSelectedStore = false,
    onAdd,
    onIncrement,
    onDecrement
}) => {
    const { t } = useTranslation();
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [urun.anaResimUrl]);

    const isInCart = cartQty > 0;
    const currencySymbol = getCurrencySymbol(urun.paraBirimi || 'TRY');
    const hasPrice = Number(urun.listeFiyatiKdvDahil || 0) > 0;
    const showImage = Boolean(urun.anaResimUrl) && !imgFailed;

    const totalStock = Number(urun.toplamSatilabilirStok || 0);
    const storeStock = Number(urun.magazaStok || 0);
    const isService = urun.urunTuru === 2;

    let stockVariant: 'in-stock' | 'low-stock' | 'out-of-stock' | 'service' = 'out-of-stock';
    let stockLabel = t('sicak_satis.vitrin.out_of_stock', 'Stok yok');

    if (isService) {
        stockVariant = 'service';
        stockLabel = t('sicak_satis.vitrin.service_item', 'Hizmet');
    } else if (totalStock > 3) {
        stockVariant = 'in-stock';
        stockLabel = t('sicak_satis.vitrin.stock_count', 'Stok: {{qty}}', { qty: formatQtyTr(totalStock) });
    } else if (totalStock > 0) {
        stockVariant = 'low-stock';
        stockLabel = t('sicak_satis.vitrin.low_stock_count', 'Son {{qty}}', { qty: formatQtyTr(totalStock) });
    }

    return (
        <article className={`ssv-product-card ${isInCart ? 'is-in-cart' : ''}`}>
            <div className="ssv-card-media">
                {showImage ? (
                    <img
                        src={urun.anaResimUrl!}
                        alt={urun.ad}
                        loading="lazy"
                        className="ssv-card-img"
                        onError={() => setImgFailed(true)}
                    />
                ) : (
                    <div className="ssv-card-img-placeholder" aria-hidden="true">
                        <Package size={36} strokeWidth={1.4} />
                    </div>
                )}

                {displayOrderNumber !== undefined && (
                    <span className="ssv-card-order-tag">#{displayOrderNumber}</span>
                )}

                <div className="ssv-card-top-badges">
                    {isInCart && (
                        <span className="ssv-card-pill is-cart">
                            <Check size={11} strokeWidth={2.8} />
                            {formatQtyTr(cartQty)}
                        </span>
                    )}
                    {urun.teshirdeMi && (
                        <span className="ssv-card-pill is-display">
                            {t('sicak_satis.vitrin.on_display', 'Teşhir')}
                        </span>
                    )}
                </div>
            </div>

            <div className="ssv-card-body">
                <div className="ssv-card-meta-row">
                    {urun.markaAdi && <span className="ssv-card-brand">{urun.markaAdi}</span>}
                    {urun.markaAdi && urun.urunGrubuAdi && <span className="ssv-card-dot">·</span>}
                    {urun.urunGrubuAdi && (
                        <span className="ssv-card-group" title={urun.urunGrubuAdi}>
                            {urun.urunGrubuAdi}
                        </span>
                    )}
                </div>

                <h3 className="ssv-card-title" title={urun.ad}>
                    {urun.ad}
                </h3>

                <div className="ssv-card-codes">
                    <span className="ssv-card-code">{urun.kod}</span>
                    {urun.ureticiKodu && urun.ureticiKodu !== urun.kod && (
                        <span className="ssv-card-mfr-code" title={t('sicak_satis.vitrin.mfr_code', 'Üretici Kodu')}>
                            {urun.ureticiKodu}
                        </span>
                    )}
                </div>

                {showReyonTag && urun.reyonAdi && (
                    <div className="ssv-card-reyon-hint" title={urun.reyonAdi}>
                        {urun.reyonAdi}
                        {urun.reyonDetayAdi ? ` · ${urun.reyonDetayAdi}` : ''}
                    </div>
                )}

                <div className="ssv-card-stock-row">
                    <span className={`ssv-stock-badge is-${stockVariant}`}>{stockLabel}</span>
                    {!isService && hasSelectedStore && storeStock > 0 && (
                        <span className="ssv-store-stock-note">
                            {t('sicak_satis.vitrin.store_stock_short', 'Mağaza: {{qty}}', {
                                qty: formatQtyTr(storeStock)
                            })}
                        </span>
                    )}
                </div>
            </div>

            <div className="ssv-card-footer">
                <div className="ssv-card-price-block">
                    {hasPrice ? (
                        <>
                            <span className="ssv-card-price">
                                {formatMoneyTr(urun.listeFiyatiKdvDahil)} {currencySymbol}
                            </span>
                            <span className="ssv-card-vat-note">
                                {t('sicak_satis.vitrin.vat_included', 'KDV dahil')}
                            </span>
                        </>
                    ) : (
                        <span className="ssv-card-no-price">
                            {t('sicak_satis.vitrin.price_missing', 'Fiyat tanımlı değil')}
                        </span>
                    )}
                </div>

                {isInCart ? (
                    <div className="ssv-card-stepper">
                        <BaseButton
                            variant="outline"
                            className="ssv-stepper-btn is-minus"
                            icon={cartQty <= 1 ? <Trash2 size={15} /> : <Minus size={15} />}
                            aria-label={
                                cartQty <= 1
                                    ? t('sicak_satis.vitrin.remove_from_cart', 'Sepetten çıkar')
                                    : t('sicak_satis.vitrin.decrease_qty', 'Adet azalt')
                            }
                            onClick={() => onDecrement(urun.urunId)}
                        />
                        <span className="ssv-stepper-value">
                            {formatQtyTr(cartQty)} {urun.birimAdi}
                        </span>
                        <BaseButton
                            variant="primary"
                            className="ssv-stepper-btn is-plus"
                            icon={<Plus size={15} />}
                            aria-label={t('sicak_satis.vitrin.increase_qty', 'Adet artır')}
                            onClick={() => onIncrement(urun.urunId)}
                        />
                    </div>
                ) : (
                    <BaseButton
                        variant="primary"
                        className="ssv-add-cart-btn"
                        icon={<ShoppingCart size={15} />}
                        text={t('sicak_satis.vitrin.add_to_cart', 'Sepete Ekle')}
                        onClick={() => onAdd(urun)}
                    />
                )}
            </div>
        </article>
    );
};

export default SicakSatisUrunCard;
