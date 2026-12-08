/**
 * Webakus ERP - Sıcak Satış Açılır Sepet Çekmecesi (SicakSatisSepetDrawer.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Tam genişlik vitrin deneyimini koruyarak sağdan açılan (slide-over) sepet çekmecesi sunmak.
 * - Sepetteki ürünlerin adetlerini (-/+/TamsayiInput), satır toplamlarını, stok aşım uyarılarını,
 *   KDV kırılımını ve genel toplamı canlı göstermek.
 * - Ürün çıkarma, onaylı sepeti boşaltma (AlertDialog) ve taslak kaydetme aksiyonlarını yönetmek.
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
    ShoppingCart,
    X,
    Plus,
    Minus,
    Trash2,
    Package,
    AlertTriangle,
    Save
} from 'lucide-react';
import { AlertDialog, BaseButton, TamsayiInput } from '@akalin/ui';
import {
    SicakSatisSepetKalemi,
    SicakSatisSepetOzeti,
    formatMoneyTr,
    formatQtyTr
} from '../../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisSepetDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    kalemler: SicakSatisSepetKalemi[];
    ozet: SicakSatisSepetOzeti;
    currencySymbol: string;
    isSaving: boolean;
    onUpdateQty: (urunId: number, nextQty: number) => void;
    onRemoveItem: (urunId: number) => void;
    onClearCart: () => void;
    onSave: () => void;
}

const SicakSatisSepetDrawer: React.FC<SicakSatisSepetDrawerProps> = ({
    isOpen,
    onClose,
    kalemler,
    ozet,
    currencySymbol,
    isSaving,
    onUpdateQty,
    onRemoveItem,
    onClearCart,
    onSave
}) => {
    const { t } = useTranslation();
    const [confirmClearOpen, setConfirmClearOpen] = useState(false);

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !confirmClearOpen) {
                onClose();
            }
        };

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, confirmClearOpen, onClose]);

    if (!isOpen || typeof document === 'undefined') return null;

    const drawerNode = (
        <>
            <div
                className="ssv-drawer-backdrop"
                onClick={onClose}
                role="presentation"
            >
                <aside
                    className="ssv-drawer-panel"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t('sicak_satis.vitrin.cart_drawer_title', 'Sepet')}
                    onClick={(e) => e.stopPropagation()}
                >
                    <header className="ssv-drawer-header">
                        <div className="ssv-drawer-title-group">
                            <span className="ssv-drawer-icon-box" aria-hidden="true">
                                <ShoppingCart size={18} />
                            </span>
                            <div className="ssv-drawer-title-text">
                                <h2 className="ssv-drawer-title">
                                    {t('sicak_satis.vitrin.cart_drawer_title', 'Sepet')}
                                </h2>
                                <span className="ssv-drawer-subtitle">
                                    {ozet.kalemSayisi > 0
                                        ? t('sicak_satis.vitrin.cart_summary_counts', '{{items}} çeşit · {{qty}} adet', {
                                              items: ozet.kalemSayisi,
                                              qty: formatQtyTr(ozet.toplamAdet)
                                          })
                                        : t('sicak_satis.vitrin.cart_empty_short', 'Henüz ürün eklenmedi')}
                                </span>
                            </div>
                        </div>

                        <BaseButton
                            variant="outline"
                            className="ssv-drawer-close-btn"
                            icon={<X size={18} />}
                            aria-label={t('common.close', 'Kapat')}
                            onClick={onClose}
                        />
                    </header>

                    <div className="ssv-drawer-body">
                        {kalemler.length === 0 ? (
                            <div className="ssv-drawer-empty">
                                <span className="ssv-drawer-empty-icon" aria-hidden="true">
                                    <ShoppingCart size={34} strokeWidth={1.5} />
                                </span>
                                <h3 className="ssv-drawer-empty-title">
                                    {t('sicak_satis.vitrin.cart_empty_title', 'Sepetiniz boş')}
                                </h3>
                                <p className="ssv-drawer-empty-desc">
                                    {t(
                                        'sicak_satis.vitrin.cart_empty_desc',
                                        'Reyon sırasından veya tüm katalogdan beğendiğiniz ürünleri tek tıkla sepete ekleyebilirsiniz.'
                                    )}
                                </p>
                                <BaseButton
                                    variant="primary"
                                    text={t('sicak_satis.vitrin.back_to_vitrin', 'Vitrine Dön')}
                                    onClick={onClose}
                                />
                            </div>
                        ) : (
                            <div className="ssv-drawer-list">
                                {kalemler.map((item) => {
                                    const lineTotal = Math.round(item.birimFiyatKdvDahil * item.miktar * 100) / 100;
                                    const exceedsStock =
                                        item.toplamSatilabilirStok !== undefined &&
                                        item.miktar > item.toplamSatilabilirStok;

                                    return (
                                        <div key={item.urunVeHizmetKartiId} className="ssv-drawer-item">
                                            <div className="ssv-drawer-item-thumb">
                                                {item.anaResimUrl ? (
                                                    <img
                                                        src={item.anaResimUrl}
                                                        alt={item.ad}
                                                        loading="lazy"
                                                        className="ssv-drawer-item-img"
                                                    />
                                                ) : (
                                                    <Package size={20} strokeWidth={1.5} />
                                                )}
                                            </div>

                                            <div className="ssv-drawer-item-content">
                                                <div className="ssv-drawer-item-top">
                                                    <div className="ssv-drawer-item-info">
                                                        <span className="ssv-drawer-item-name" title={item.ad}>
                                                            {item.ad}
                                                        </span>
                                                        <div className="ssv-drawer-item-meta">
                                                            <span className="ssv-card-code">{item.kod}</span>
                                                            {item.reyonAdi && (
                                                                <span className="ssv-drawer-item-reyon">
                                                                    {item.reyonAdi}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <BaseButton
                                                        variant="outline"
                                                        className="ssv-drawer-remove-btn"
                                                        icon={<Trash2 size={14} />}
                                                        aria-label={t('sicak_satis.vitrin.remove_from_cart', 'Sepetten çıkar')}
                                                        onClick={() => onRemoveItem(item.urunVeHizmetKartiId)}
                                                    />
                                                </div>

                                                {exceedsStock && (
                                                    <div className="ssv-drawer-stock-warn">
                                                        <AlertTriangle size={12} />
                                                        <span>
                                                            {t(
                                                                'sicak_satis.vitrin.stock_exceeded_note',
                                                                'Satılabilir stok: {{qty}}',
                                                                { qty: formatQtyTr(item.toplamSatilabilirStok || 0) }
                                                            )}
                                                        </span>
                                                    </div>
                                                )}

                                                <div className="ssv-drawer-item-bottom">
                                                    <div className="ssv-drawer-qty-group">
                                                        <BaseButton
                                                            variant="outline"
                                                            className="ssv-drawer-qty-btn"
                                                            icon={<Minus size={13} />}
                                                            aria-label={t('sicak_satis.vitrin.decrease_qty', 'Adet azalt')}
                                                            onClick={() => {
                                                                if (item.miktar <= 1) {
                                                                    onRemoveItem(item.urunVeHizmetKartiId);
                                                                } else {
                                                                    onUpdateQty(item.urunVeHizmetKartiId, item.miktar - 1);
                                                                }
                                                            }}
                                                        />
                                                        <TamsayiInput
                                                            className="ssv-drawer-qty-input"
                                                            value={item.miktar}
                                                            showStepper={false}
                                                            min={1}
                                                            max={9999}
                                                            onChange={(e) =>
                                                                onUpdateQty(item.urunVeHizmetKartiId, e.target.value)
                                                            }
                                                        />
                                                        <BaseButton
                                                            variant="outline"
                                                            className="ssv-drawer-qty-btn"
                                                            icon={<Plus size={13} />}
                                                            aria-label={t('sicak_satis.vitrin.increase_qty', 'Adet artır')}
                                                            onClick={() =>
                                                                onUpdateQty(item.urunVeHizmetKartiId, item.miktar + 1)
                                                            }
                                                        />
                                                    </div>

                                                    <div className="ssv-drawer-price-col">
                                                        <span className="ssv-drawer-line-total">
                                                            {formatMoneyTr(lineTotal)} {currencySymbol}
                                                        </span>
                                                        {item.miktar > 1 && (
                                                            <span className="ssv-drawer-unit-price">
                                                                {formatMoneyTr(item.birimFiyatKdvDahil)} {currencySymbol} / {item.birimAdi}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {kalemler.length > 0 && (
                        <footer className="ssv-drawer-footer">
                            <div className="ssv-drawer-totals">
                                <div className="ssv-drawer-total-row">
                                    <span>{t('sicak_satis.vitrin.subtotal_excl_vat', 'KDV Hariç Toplam')}</span>
                                    <span className="ssv-tabular">
                                        {formatMoneyTr(ozet.kdvHaricToplam)} {currencySymbol}
                                    </span>
                                </div>
                                <div className="ssv-drawer-total-row">
                                    <span>{t('sicak_satis.vitrin.vat_total', 'KDV Toplamı')}</span>
                                    <span className="ssv-tabular">
                                        {formatMoneyTr(ozet.kdvToplam)} {currencySymbol}
                                    </span>
                                </div>
                                <div className="ssv-drawer-total-row is-grand">
                                    <span>{t('sicak_satis.vitrin.grand_total', 'Genel Toplam')}</span>
                                    <span className="ssv-tabular">
                                        {formatMoneyTr(ozet.genelToplam)} {currencySymbol}
                                    </span>
                                </div>
                            </div>

                            <div className="ssv-drawer-actions">
                                <BaseButton
                                    variant="outline"
                                    className="ssv-drawer-clear-btn"
                                    icon={<Trash2 size={15} />}
                                    text={t('sicak_satis.vitrin.clear_cart', 'Temizle')}
                                    disabled={isSaving}
                                    onClick={() => setConfirmClearOpen(true)}
                                />
                                <BaseButton
                                    variant="primary"
                                    className="ssv-drawer-save-btn"
                                    icon={<Save size={15} />}
                                    text={t('kaydet', 'Kaydet')}
                                    isSaving={isSaving}
                                    loadingText={t('auto_isleniyor_3f1b', 'İşleniyor...')}
                                    onClick={onSave}
                                />
                            </div>
                        </footer>
                    )}
                </aside>
            </div>

            <AlertDialog
                isOpen={confirmClearOpen}
                onClose={() => setConfirmClearOpen(false)}
                type="confirm"
                title={t('sicak_satis.vitrin.clear_cart_title', 'Sepeti Boşalt')}
                message={t(
                    'sicak_satis.vitrin.clear_cart_confirm',
                    'Sepetteki tüm ürünleri çıkarmak istediğinize emin misiniz?'
                )}
                confirmText={t('sicak_satis.vitrin.clear_cart_yes', 'Evet, Boşalt')}
                onConfirm={() => {
                    onClearCart();
                    setConfirmClearOpen(false);
                }}
            />
        </>
    );

    return createPortal(drawerNode, document.body);
};

export default SicakSatisSepetDrawer;
