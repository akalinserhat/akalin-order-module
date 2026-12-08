/**
 * Webakus ERP - Sıcak Satış Vitrin Üst Araç Çubuğu (SicakSatisVitrinToolbar.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Keşif modu sekmeleri (TabLayout: Reyon Sırası / Tüm Katalog), mağaza seçici
 *   (BaseDropdownSecici), kamera barkod tarayıcı tetikleyicisi, filtre aç/kapa ve
 *   sepet çekmecesi butonunu tek bir kompakt üst şeritte sunmak.
 * - Ürün araması sayfa içi ayrı bir kutu yerine doğrudan uygulama üst başlığındaki
 *   merkezi GlobalSearch (@akalin/global_search_module) bileşeni üzerinden yürütülür.
 * - Açılır-kapanır temel filtre şeridi (ürün grubu, marka, sıralama, sadece stoktakiler,
 *   sadece teşhir) ve aktif filtre kaldırma chip'lerini (Chip) yönetmek.
 */

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Store,
    LayoutGrid,
    Layers,
    ScanBarcode,
    SlidersHorizontal,
    ShoppingCart,
    RotateCcw
} from 'lucide-react';
import {
    BaseButton,
    BaseDropdownSecici,
    BaseSwitch,
    Chip,
    TabLayout,
    canOpenBarcodeScanner,
    type DropdownOption
} from '@akalin/ui';
import {
    SicakSatisFiltreSecenekDto,
    SicakSatisKatalogSiralama,
    SicakSatisMagazaDto
} from '../../dtos/SicakSatisVitrinDto';
import {
    SicakSatisVitrinMod,
    formatQtyTr
} from '../../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisVitrinToolbarProps {
    magazalar: SicakSatisMagazaDto[];
    selectedDepoId: number | null;
    onSelectDepo: (depoId: number | null) => void;
    mode: SicakSatisVitrinMod;
    onModeChange: (mode: SicakSatisVitrinMod) => void;
    reyonUrunSayisi: number;
    katalogToplamSayisi: number | null;
    isBarcodeLookingUp: boolean;
    onOpenBarcodeScanner: () => void;
    gruplar: SicakSatisFiltreSecenekDto[];
    markalar: SicakSatisFiltreSecenekDto[];
    selectedGrupId: number | null;
    onSelectGrup: (grupId: number | null) => void;
    selectedMarkaId: number | null;
    onSelectMarka: (markaId: number | null) => void;
    sadeceStoktakiler: boolean;
    onToggleSadeceStoktakiler: (val: boolean) => void;
    sadeceTeshir: boolean;
    onToggleSadeceTeshir: (val: boolean) => void;
    siralama: SicakSatisKatalogSiralama;
    onSiralamaChange: (val: SicakSatisKatalogSiralama) => void;
    filtersOpen: boolean;
    onToggleFiltersOpen: () => void;
    onResetFilters: () => void;
    activeFilterCount: number;
    cartTotalQty: number;
    onOpenCart: () => void;
}

const SicakSatisVitrinToolbar: React.FC<SicakSatisVitrinToolbarProps> = ({
    magazalar,
    selectedDepoId,
    onSelectDepo,
    mode,
    onModeChange,
    reyonUrunSayisi,
    katalogToplamSayisi,
    isBarcodeLookingUp,
    onOpenBarcodeScanner,
    gruplar,
    markalar,
    selectedGrupId,
    onSelectGrup,
    selectedMarkaId,
    onSelectMarka,
    sadeceStoktakiler,
    onToggleSadeceStoktakiler,
    sadeceTeshir,
    onToggleSadeceTeshir,
    siralama,
    onSiralamaChange,
    filtersOpen,
    onToggleFiltersOpen,
    onResetFilters,
    activeFilterCount,
    cartTotalQty,
    onOpenCart
}) => {
    const { t } = useTranslation();
    const cameraAvailable = useMemo(() => canOpenBarcodeScanner(), []);

    const magazaOptions: DropdownOption[] = useMemo(
        () =>
            magazalar.map((m) => ({
                id: m.id,
                value: m.id,
                label:
                    m.reyonSayisi > 0
                        ? `${m.ad} (${m.reyonSayisi} ${t('sicak_satis.vitrin.reyon_short', 'reyon')})`
                        : m.ad,
                searchText: `${m.kod} ${m.ad} ${m.turAdi}`
            })),
        [magazalar, t]
    );

    const grupOptions: DropdownOption[] = useMemo(
        () =>
            gruplar.map((g) => ({
                id: g.id,
                value: g.id,
                label: g.ad,
                searchText: g.ad
            })),
        [gruplar]
    );

    const markaOptions: DropdownOption[] = useMemo(
        () =>
            markalar.map((m) => ({
                id: m.id,
                value: m.id,
                label: m.ad,
                searchText: m.ad
            })),
        [markalar]
    );

    const siralamaOptions: DropdownOption[] = useMemo(
        () => [
            {
                id: 'reyon',
                value: 'reyon',
                label: t('sicak_satis.vitrin.sort_reyon', 'Reyon Sırası Öncelikli')
            },
            {
                id: 'ad_artan',
                value: 'ad_artan',
                label: t('sicak_satis.vitrin.sort_name_asc', 'İsme Göre (A–Z)')
            },
            {
                id: 'ad_azalan',
                value: 'ad_azalan',
                label: t('sicak_satis.vitrin.sort_name_desc', 'İsme Göre (Z–A)')
            },
            {
                id: 'fiyat_artan',
                value: 'fiyat_artan',
                label: t('sicak_satis.vitrin.sort_price_asc', 'Fiyat (Artan)')
            },
            {
                id: 'fiyat_azalan',
                value: 'fiyat_azalan',
                label: t('sicak_satis.vitrin.sort_price_desc', 'Fiyat (Azalan)')
            },
            {
                id: 'yeni',
                value: 'yeni',
                label: t('sicak_satis.vitrin.sort_newest', 'En Yeniler')
            }
        ],
        [t]
    );

    const modeTabs = useMemo(
        () => [
            {
                id: 'reyon',
                label:
                    reyonUrunSayisi > 0
                        ? `${t('sicak_satis.vitrin.mode_reyon', 'Reyon Sırası')} (${reyonUrunSayisi})`
                        : t('sicak_satis.vitrin.mode_reyon', 'Reyon Sırası'),
                icon: <Layers size={15} />
            },
            {
                id: 'katalog',
                label:
                    katalogToplamSayisi !== null
                        ? `${t('sicak_satis.vitrin.mode_catalog', 'Tüm Katalog')} (${katalogToplamSayisi})`
                        : t('sicak_satis.vitrin.mode_catalog', 'Tüm Katalog'),
                icon: <LayoutGrid size={15} />
            }
        ],
        [reyonUrunSayisi, katalogToplamSayisi, t]
    );

    const selectedGrupLabel = useMemo(
        () => gruplar.find((g) => g.id === selectedGrupId)?.ad,
        [gruplar, selectedGrupId]
    );
    const selectedMarkaLabel = useMemo(
        () => markalar.find((m) => m.id === selectedMarkaId)?.ad,
        [markalar, selectedMarkaId]
    );

    const cartButtonText =
        cartTotalQty > 0
            ? `${t('sicak_satis.vitrin.cart', 'Sepet')} (${formatQtyTr(cartTotalQty)})`
            : t('sicak_satis.vitrin.cart', 'Sepet');

    const filterButtonText =
        activeFilterCount > 0
            ? `${t('sicak_satis.vitrin.filters', 'Filtreler')} (${activeFilterCount})`
            : t('sicak_satis.vitrin.filters', 'Filtreler');

    return (
        <div className="ssv-toolbar">
            <div className="ssv-toolbar-row">
                <div className="ssv-mode-tabs-wrap">
                    <TabLayout
                        className="ssv-mode-tabs"
                        tabs={modeTabs}
                        activeId={mode}
                        hideIfSingleTab={false}
                        onChange={(tabId) => onModeChange(tabId === 'katalog' ? 'katalog' : 'reyon')}
                    />
                </div>

                <div className="ssv-toolbar-controls">
                    {magazalar.length > 0 && (
                        <div className="ssv-store-picker">
                            <span className="ssv-store-picker-icon" aria-hidden="true">
                                <Store size={15} />
                            </span>
                            <BaseDropdownSecici
                                id="sicak-satis-magaza-secici"
                                className="ssv-store-dropdown"
                                value={selectedDepoId ?? ''}
                                options={magazaOptions}
                                clearable={false}
                                autoFocusNext={false}
                                placeholder={t('sicak_satis.vitrin.select_store', 'Mağaza seçin...')}
                                emptyMessage={t('sicak_satis.vitrin.no_store_found', 'Aktif mağaza bulunamadı.')}
                                onChange={(val) => {
                                    const parsed = Number(val);
                                    onSelectDepo(Number.isFinite(parsed) && parsed > 0 ? parsed : null);
                                }}
                            />
                        </div>
                    )}

                    <div className="ssv-toolbar-actions">
                        <BaseButton
                            variant="outline"
                            className="ssv-icon-action-btn"
                            icon={<ScanBarcode size={16} />}
                            text={t('sicak_satis.vitrin.barcode_btn', 'Barkod')}
                            isSaving={isBarcodeLookingUp}
                            loadingText={t('sicak_satis.vitrin.searching_short', 'Aranıyor...')}
                            title={
                                cameraAvailable
                                    ? t('sicak_satis.vitrin.scan_barcode_tooltip', 'Kamera ile barkod okut')
                                    : t('sicak_satis.vitrin.scan_barcode_fallback_tooltip', 'Barkod / kod ile hızlı ekle')
                            }
                            onClick={onOpenBarcodeScanner}
                        />

                        <BaseButton
                            variant={filtersOpen || activeFilterCount > 0 ? 'primary' : 'outline'}
                            className={`ssv-filter-toggle-btn ${filtersOpen ? 'is-open' : ''}`}
                            icon={<SlidersHorizontal size={15} />}
                            text={filterButtonText}
                            onClick={onToggleFiltersOpen}
                        />

                        <BaseButton
                            variant={cartTotalQty > 0 ? 'primary' : 'outline'}
                            className={`ssv-cart-trigger-btn ${cartTotalQty > 0 ? 'has-items' : ''}`}
                            icon={<ShoppingCart size={16} />}
                            text={cartButtonText}
                            onClick={onOpenCart}
                        />
                    </div>
                </div>
            </div>

            {filtersOpen && (
                <div className="ssv-filter-panel">
                    <div className="ssv-filter-field">
                        <span className="ssv-filter-label">
                            {t('sicak_satis.vitrin.filter_group', 'Ürün Grubu')}
                        </span>
                        <BaseDropdownSecici
                            id="ssv-filter-grup"
                            value={selectedGrupId ?? ''}
                            options={grupOptions}
                            clearable={true}
                            autoFocusNext={false}
                            placeholder={t('sicak_satis.vitrin.all_groups', 'Tüm gruplar')}
                            emptyMessage={t('sicak_satis.vitrin.no_option_found', 'Kayıt bulunamadı.')}
                            onChange={(val) => {
                                const parsed = Number(val);
                                onSelectGrup(Number.isFinite(parsed) && parsed > 0 ? parsed : null);
                            }}
                        />
                    </div>

                    <div className="ssv-filter-field">
                        <span className="ssv-filter-label">
                            {t('sicak_satis.vitrin.filter_brand', 'Marka')}
                        </span>
                        <BaseDropdownSecici
                            id="ssv-filter-marka"
                            value={selectedMarkaId ?? ''}
                            options={markaOptions}
                            clearable={true}
                            autoFocusNext={false}
                            placeholder={t('sicak_satis.vitrin.all_brands', 'Tüm markalar')}
                            emptyMessage={t('sicak_satis.vitrin.no_option_found', 'Kayıt bulunamadı.')}
                            onChange={(val) => {
                                const parsed = Number(val);
                                onSelectMarka(Number.isFinite(parsed) && parsed > 0 ? parsed : null);
                            }}
                        />
                    </div>

                    {mode === 'katalog' && (
                        <div className="ssv-filter-field">
                            <span className="ssv-filter-label">
                                {t('sicak_satis.vitrin.filter_sort', 'Sıralama')}
                            </span>
                            <BaseDropdownSecici
                                id="ssv-filter-siralama"
                                value={siralama}
                                options={siralamaOptions}
                                clearable={false}
                                autoFocusNext={false}
                                onChange={(val) => {
                                    if (val) onSiralamaChange(val as SicakSatisKatalogSiralama);
                                }}
                            />
                        </div>
                    )}

                    <div className="ssv-filter-switches">
                        <div className="ssv-switch-box">
                            <BaseSwitch
                                checked={sadeceStoktakiler}
                                onChange={(e) => onToggleSadeceStoktakiler(e.target.checked)}
                                label={t('sicak_satis.vitrin.only_in_stock', 'Sadece stoktakiler')}
                            />
                        </div>

                        {mode === 'katalog' && selectedDepoId && (
                            <div className="ssv-switch-box">
                                <BaseSwitch
                                    checked={sadeceTeshir}
                                    onChange={(e) => onToggleSadeceTeshir(e.target.checked)}
                                    label={t('sicak_satis.vitrin.only_display', 'Sadece teşhirdekiler')}
                                />
                            </div>
                        )}
                    </div>

                    {activeFilterCount > 0 && (
                        <div className="ssv-filter-reset-wrap">
                            <BaseButton
                                variant="outline"
                                className="ssv-filter-reset-btn"
                                icon={<RotateCcw size={14} />}
                                text={t('sicak_satis.vitrin.clear_filters', 'Temizle')}
                                onClick={onResetFilters}
                            />
                        </div>
                    )}
                </div>
            )}

            {!filtersOpen && activeFilterCount > 0 && (
                <div className="ssv-active-chips-row">
                    {selectedGrupLabel && (
                        <Chip
                            variant="tag"
                            label={`${t('sicak_satis.vitrin.filter_group', 'Ürün Grubu')}: ${selectedGrupLabel}`}
                            onRemove={() => onSelectGrup(null)}
                        />
                    )}
                    {selectedMarkaLabel && (
                        <Chip
                            variant="tag"
                            label={`${t('sicak_satis.vitrin.filter_brand', 'Marka')}: ${selectedMarkaLabel}`}
                            onRemove={() => onSelectMarka(null)}
                        />
                    )}
                    {sadeceStoktakiler && (
                        <Chip
                            variant="success"
                            label={t('sicak_satis.vitrin.only_in_stock', 'Sadece stoktakiler')}
                            onRemove={() => onToggleSadeceStoktakiler(false)}
                        />
                    )}
                    {mode === 'katalog' && sadeceTeshir && (
                        <Chip
                            variant="warning"
                            label={t('sicak_satis.vitrin.only_display', 'Sadece teşhirdekiler')}
                            onRemove={() => onToggleSadeceTeshir(false)}
                        />
                    )}
                    <BaseButton
                        variant="outline"
                        className="ssv-chip-clear-all-btn"
                        icon={<RotateCcw size={12} />}
                        text={t('sicak_satis.vitrin.clear_filters', 'Temizle')}
                        onClick={onResetFilters}
                    />
                </div>
            )}
        </div>
    );
};

export default SicakSatisVitrinToolbar;
