/**
 * Webakus ERP - Sıcak Satış Sihirbazı 1. Adım: 2 Sütunlu Ürün, Pazarlık & Ödeme Kokpiti (SicakSatisUrunSecimStep.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Sol Sütun (~%65):
 *   1. Alternatif Teklif Seçenekleri sekme çubuğu (TabLayout: ekle, klonla, yeniden adlandır, sil + 2+ seçenekte Karşılaştır)
 *   2. Canlı öneri listeli hızlı ürün arama (resim, kod, satılabilir stok, liste fiyatı, klavye ↑/↓/Enter) + kamera barkod okuyucu
 *      + Ürün Rehberi ve Hazır Paket/Set yükleme butonları
 *   3. Zengin sepet tablosu (yumuşak stok aşımı uyarısı, TamsayiInput stepper, YuzdelikInput iskonto, CurrencyInput teklif fiyatı)
 * - Sağ Sütun (~%35, sticky):
 *   - SicakSatisPosTaksitPanel (Tam POS/Taksit simülatörü, kampanya, pazarlık, düz hesap, net toplam)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import {
    Plus,
    Copy,
    Trash2,
    ShoppingCart,
    Search,
    Layers,
    Package,
    Minus,
    Barcode,
    Sparkles,
    Edit3,
    Image as ImageIcon,
    ScanBarcode,
    Columns2,
    AlertTriangle,
    Loader2
} from 'lucide-react';
import {
    TabLayout,
    BaseInput,
    BaseButton,
    CurrencyInput,
    YuzdelikInput,
    TamsayiInput,
    BarcodeScannerModal,
    canOpenBarcodeScanner,
    AlertDialog
} from '@akalin/ui';
import { SicakSatisBaglamDto } from '../dtos/SatisBelgeleriDto';
import {
    SicakSatisTeklifFormData,
    SicakSatisTeklifSecenegiState
} from '../defaults/sicakSatisTeklifDefaultValue';
import { type SiparisKampanyaAnalizSonucuDto } from '@akalin/product_module';
import SicakSatisPosTaksitPanel from './SicakSatisPosTaksitPanel';

interface LiveProductSuggestion {
    id: number;
    kod: string;
    ad: string;
    barkod?: string;
    birimAdi?: string;
    satisFiyatiKdvDahil?: number;
    satisFiyati?: number;
    satilabilirStokMiktari?: number;
    stokMiktari?: number;
    anaResimUrl?: string;
}

export interface SicakSatisUrunSecimStepProps {
    formData: SicakSatisTeklifFormData;
    baglam: SicakSatisBaglamDto;
    secenekler: SicakSatisTeklifSecenegiState[];
    activeSecenek: SicakSatisTeklifSecenegiState;
    onSelectSecenekId: (id: string) => void;
    onUpdateActiveSecenek: (updater: (sec: SicakSatisTeklifSecenegiState) => SicakSatisTeklifSecenegiState) => void;
    onAddOptionTab: () => void;
    onCloneActiveOptionTab: () => void;
    onRemoveOptionTab: (secenekId: string) => void;
    onRenameSecenek: (secenekId: string, yeniAd: string) => void;
    quickSearchText: string;
    setQuickSearchText: (text: string) => void;
    isSearchingProduct: boolean;
    onQuickProductSearch: (overrideQuery?: string) => void;
    onAddSuggestionProduct: (product: { urunId: number; fallbackPrice?: number; ad?: string; kod?: string }) => Promise<void>;
    onOpenUrunModal: () => void;
    onOpenPaketModal: () => void;
    onOpenKampanyaModal: () => void;
    onKampanyaKaldir: () => void;
    onOpenCompareModal: () => void;
    kampanyaAnalizSonucu: SiparisKampanyaAnalizSonucuDto | null;
    currencySymbol: string;
    calculateSecenekSummary: (sec: SicakSatisTeklifSecenegiState) => any;
    handleHedefNetTutarApply: (hedefNet: number) => void;
    onOdemeTuruChange: (odemeTuru: number) => void;
    onPosTaksitSelect: (
        posCihazId: number | null,
        posCihazAdi: string | null,
        taksitSayisi: number,
        musteriVadeFarkiOrani: number,
        bankaKesintiOrani: number,
        vadeFarkiniMusteriyeYansit?: boolean
    ) => void;
    onToggleVadeFarkiYansit: (yansit: boolean) => void;
    onMusteriVadeFarkiOranChange: (oran: number) => void;
}

export const SicakSatisUrunSecimStep: React.FC<SicakSatisUrunSecimStepProps> = ({
    baglam,
    secenekler,
    activeSecenek,
    onSelectSecenekId,
    onUpdateActiveSecenek,
    onAddOptionTab,
    onCloneActiveOptionTab,
    onRemoveOptionTab,
    onRenameSecenek,
    quickSearchText,
    setQuickSearchText,
    isSearchingProduct,
    onQuickProductSearch,
    onAddSuggestionProduct,
    onOpenUrunModal,
    onOpenPaketModal,
    onOpenKampanyaModal,
    onKampanyaKaldir,
    onOpenCompareModal,
    kampanyaAnalizSonucu,
    currencySymbol,
    calculateSecenekSummary,
    handleHedefNetTutarApply,
    onOdemeTuruChange,
    onPosTaksitSelect,
    onToggleVadeFarkiYansit,
    onMusteriVadeFarkiOranChange
}) => {
    const { t } = useTranslation();
    const [editingSecenekNameId, setEditingSecenekNameId] = useState<string | null>(null);

    // Canlı Ürün Arama Önerileri
    const [suggestions, setSuggestions] = useState<LiveProductSuggestion[]>([]);
    const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [highlightedIdx, setHighlightedIdx] = useState(-1);
    const searchWrapRef = useRef<HTMLDivElement | null>(null);

    // Kamera Barkod Okuyucu
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scannerUnsupportedOpen, setScannerUnsupportedOpen] = useState(false);

    const activeSummary = calculateSecenekSummary(activeSecenek);

    // Dışarı tıklandığında canlı öneri listesini kapat
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchWrapRef.current && !searchWrapRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Debounced canlı ürün arama
    useEffect(() => {
        const query = quickSearchText.trim();
        if (query.length < 2) {
            setSuggestions([]);
            setIsDropdownOpen(false);
            setHighlightedIdx(-1);
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                setIsLoadingSuggestions(true);
                const res = await axios.get('/api/UrunVeHizmetKartlari', {
                    params: { aramaKelimesi: query, sayfa: 1, sayfaBoyutu: 8 }
                });
                if (cancelled) return;
                const list: LiveProductSuggestion[] = Array.isArray(res.data)
                    ? res.data
                    : res.data?.items || res.data?.data || [];
                setSuggestions(list);
                setIsDropdownOpen(true);
                setHighlightedIdx(list.length > 0 ? 0 : -1);
            } catch {
                if (!cancelled) {
                    setSuggestions([]);
                }
            } finally {
                if (!cancelled) setIsLoadingSuggestions(false);
            }
        }, 240);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [quickSearchText]);

    const handlePickSuggestion = useCallback(
        async (item: LiveProductSuggestion) => {
            setIsDropdownOpen(false);
            setSuggestions([]);
            setHighlightedIdx(-1);
            const fallbackPrice = Number(item.satisFiyatiKdvDahil || item.satisFiyati || 0);
            await onAddSuggestionProduct({
                urunId: item.id,
                fallbackPrice: fallbackPrice > 0 ? fallbackPrice : undefined,
                ad: item.ad,
                kod: item.kod
            });
            setQuickSearchText('');
        },
        [onAddSuggestionProduct, setQuickSearchText]
    );

    const handleOpenBarcodeCamera = useCallback(async () => {
        const supported = await canOpenBarcodeScanner();
        if (supported) {
            setScannerOpen(true);
        } else {
            setScannerUnsupportedOpen(true);
        }
    }, []);

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown' && isDropdownOpen && suggestions.length > 0) {
            e.preventDefault();
            setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
            return;
        }
        if (e.key === 'ArrowUp' && isDropdownOpen && suggestions.length > 0) {
            e.preventDefault();
            setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
            return;
        }
        if (e.key === 'Escape') {
            setIsDropdownOpen(false);
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            if (isDropdownOpen && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
                const qLower = quickSearchText.trim().toLowerCase();
                const exact = suggestions.find(
                    (s) =>
                        (s.barkod && s.barkod.toLowerCase() === qLower) ||
                        (s.kod && s.kod.toLowerCase() === qLower)
                );
                handlePickSuggestion(exact || suggestions[highlightedIdx]);
            } else {
                setIsDropdownOpen(false);
                onQuickProductSearch();
            }
        }
    };

    // Sepet Miktar Güncelleme
    const handleKalemMiktarChange = (kalemId: string, yeniMiktar: number) => {
        const miktar = Math.max(1, yeniMiktar);
        onUpdateActiveSecenek((sec) => ({
            ...sec,
            kalemler: sec.kalemler.map((k) => {
                if (k.id !== kalemId) return k;
                const satirToplam = Number((miktar * k.teklifBirimFiyati).toFixed(2));
                const listeSatir = miktar * k.listeFiyati;
                const iskontoTutari = Math.max(0, Number((listeSatir - satirToplam).toFixed(2)));
                return {
                    ...k,
                    miktar,
                    satirToplam,
                    iskontoTutari
                };
            })
        }));
    };

    // Sepet İskonto Oranı Güncelleme
    const handleKalemIskontoOranChange = (kalemId: string, yeniOran: number) => {
        const oran = Math.min(100, Math.max(0, yeniOran));
        onUpdateActiveSecenek((sec) => ({
            ...sec,
            kalemler: sec.kalemler.map((k) => {
                if (k.id !== kalemId) return k;
                const teklifBirimFiyati = Number((k.listeFiyati * (1 - oran / 100)).toFixed(2));
                const satirToplam = Number((k.miktar * teklifBirimFiyati).toFixed(2));
                const iskontoTutari = Math.max(0, Number((k.miktar * k.listeFiyati - satirToplam).toFixed(2)));
                return {
                    ...k,
                    iskontoOrani: oran,
                    teklifBirimFiyati,
                    satirToplam,
                    iskontoTutari
                };
            })
        }));
    };

    // Sepet Teklif Birim Fiyatı Güncelleme
    const handleKalemTeklifFiyatChange = (kalemId: string, yeniTeklifFiyati: number) => {
        const fiyat = Math.max(0, yeniTeklifFiyati);
        onUpdateActiveSecenek((sec) => ({
            ...sec,
            kalemler: sec.kalemler.map((k) => {
                if (k.id !== kalemId) return k;
                const satirToplam = Number((k.miktar * fiyat).toFixed(2));
                const listeSatir = k.miktar * k.listeFiyati;
                const iskontoTutari = Math.max(0, Number((listeSatir - satirToplam).toFixed(2)));
                const iskontoOrani =
                    listeSatir > 0 ? Number(((iskontoTutari / listeSatir) * 100).toFixed(2)) : 0;
                return {
                    ...k,
                    teklifBirimFiyati: fiyat,
                    satirToplam,
                    iskontoTutari,
                    iskontoOrani
                };
            })
        }));
    };

    // Sepetten Kalem Silme
    const handleKalemSil = (kalemId: string) => {
        onUpdateActiveSecenek((sec) => ({
            ...sec,
            kalemler: sec.kalemler.filter((k) => k.id !== kalemId)
        }));
    };

    // Teklif Seçenekleri TabLayout Öğeleri
    const optionTabItems = secenekler.map((sec) => {
        const sum = calculateSecenekSummary(sec);
        const isEditingName = editingSecenekNameId === sec.id;
        const displayTotal = sec.odemeTuru === 2 || sec.odemeTuru === 3 ? sum.taksitliToplam : sum.netSatisToplam;

        return {
            id: sec.id,
            closable: secenekler.length > 1,
            label: (
                <div className="sicak-satis-option-tab-label">
                    {isEditingName ? (
                        <div
                            className="sicak-satis-option-rename-wrap"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <BaseInput
                                className="sicak-satis-option-rename-input"
                                value={sec.secenekAdi}
                                autoFocus
                                onChange={(e) => onRenameSecenek(sec.id, e.target.value)}
                                onBlur={() => setEditingSecenekNameId(null)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === 'Escape') {
                                        e.preventDefault();
                                        setEditingSecenekNameId(null);
                                    }
                                }}
                            />
                        </div>
                    ) : (
                        <span
                            className="sicak-satis-option-name"
                            onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingSecenekNameId(sec.id);
                            }}
                        >
                            {sec.secenekAdi}
                        </span>
                    )}

                    <span className="sicak-satis-option-count-badge">
                        {sec.kalemler.length} {t('sicak_satis.item_short', 'Ürün')}
                    </span>

                    <span className="sicak-satis-option-amount-badge">
                        {displayTotal.toLocaleString('tr-TR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                        })}{' '}
                        {currencySymbol}
                    </span>
                </div>
            )
        };
    });

    const tabActions = [
        {
            label: t('sicak_satis.rename_btn', 'Adlandır'),
            icon: <Edit3 size={14} />,
            onClick: () => setEditingSecenekNameId(activeSecenek.id),
            title: t('sicak_satis.rename_option_tooltip', 'Aktif seçenek adını değiştir')
        },
        {
            label: t('sicak_satis.clone_option_btn', 'Kopyala'),
            icon: <Copy size={14} />,
            onClick: onCloneActiveOptionTab,
            title: t(
                'sicak_satis.clone_option_tooltip',
                'Mevcut sepeti yeni bir alternatif seçenek olarak kopyala'
            )
        },
        ...(secenekler.length >= 2
            ? [
                  {
                      label: t('sicak_satis.compare_options_short', 'Karşılaştır'),
                      icon: <Columns2 size={14} />,
                      onClick: onOpenCompareModal,
                      title: t(
                          'sicak_satis.compare_options_tooltip',
                          'Alternatif teklif seçeneklerini müşteri için yan yana karşılaştır'
                      )
                  }
              ]
            : [])
    ];

    return (
        <div className="sicak-satis-cockpit-grid">
            {/* SOL SÜTUN (%65): SEÇENEKLER, HIZLI ARAMA & SEPET */}
            <div className="sicak-satis-left-cockpit">
                {/* 1. TEKLİF SEÇENEKLERİ SEKMELERİ */}
                <div className="sicak-satis-options-bar">
                    <TabLayout
                        tabs={optionTabItems}
                        activeId={activeSecenek.id}
                        onChange={(id) => onSelectSecenekId(String(id))}
                        hideIfSingleTab={false}
                        variant="secondary"
                        editable
                        onAddTab={onAddOptionTab}
                        onCloseTab={(id) => onRemoveOptionTab(String(id))}
                        actions={tabActions}
                    />
                </div>

                {/* 2. CANLI ARAMA, KAMERA BARKOD & REHBER ÇUBUĞU */}
                <div className="sicak-satis-cart-toolbar">
                    <div className="sicak-satis-live-search-wrap" ref={searchWrapRef}>
                        <div className="sicak-satis-quick-search-box">
                            <div className="sicak-satis-quick-input-holder">
                                <BaseInput
                                    id="sicakSatisBarkodInput"
                                    icon={
                                        isLoadingSuggestions || isSearchingProduct ? (
                                            <Loader2 size={16} className="animate-spin" />
                                        ) : (
                                            <Barcode size={17} />
                                        )
                                    }
                                    value={quickSearchText}
                                    onChange={(e) => setQuickSearchText(e.target.value)}
                                    onFocus={() => {
                                        if (suggestions.length > 0) setIsDropdownOpen(true);
                                    }}
                                    onKeyDown={handleSearchKeyDown}
                                    placeholder={t(
                                        'sicak_satis.live_search_placeholder',
                                        'Barkod okutun veya ürün kodu / adı yazın...'
                                    )}
                                />
                            </div>

                            <BaseButton
                                variant="outline"
                                className="sicak-satis-camera-btn"
                                onClick={handleOpenBarcodeCamera}
                                icon={<ScanBarcode size={16} />}
                                title={t('sicak_satis.scan_barcode_camera', 'Kamera ile Barkod Okut')}
                            />

                            <BaseButton
                                variant="primary"
                                className="sicak-satis-quick-add-btn"
                                disabled={isSearchingProduct || !quickSearchText.trim()}
                                onClick={() => {
                                    setIsDropdownOpen(false);
                                    onQuickProductSearch();
                                }}
                                icon={<Search size={15} />}
                                text={t('sicak_satis.add_to_cart_btn', 'Ekle')}
                            />
                        </div>

                        {/* CANLI ÖNERİ DROPDOWN LİSTESİ */}
                        {isDropdownOpen && quickSearchText.trim().length >= 2 && (
                            <div className="sicak-satis-live-dropdown" role="listbox">
                                {isLoadingSuggestions && suggestions.length === 0 ? (
                                    <div className="sicak-satis-live-dropdown-empty">
                                        {t('common.searching', 'Aranıyor...')}
                                    </div>
                                ) : suggestions.length === 0 ? (
                                    <div className="sicak-satis-live-dropdown-empty">
                                        <span>
                                            {t(
                                                'sicak_satis.no_live_product_match',
                                                'Eşleşen ürün bulunamadı.'
                                            )}
                                        </span>
                                        <BaseButton
                                            variant="outline"
                                            className="sicak-satis-compact-btn"
                                            onClick={() => {
                                                setIsDropdownOpen(false);
                                                onOpenUrunModal();
                                            }}
                                            text={t('sicak_satis.open_full_catalog', 'Ürün Rehberinde Ara')}
                                        />
                                    </div>
                                ) : (
                                    suggestions.map((item, idx) => {
                                        const stockVal = Number(
                                            item.satilabilirStokMiktari ?? item.stokMiktari ?? 0
                                        );
                                        const priceVal = Number(
                                            item.satisFiyatiKdvDahil || item.satisFiyati || 0
                                        );
                                        return (
                                            <div
                                                key={item.id}
                                                role="option"
                                                aria-selected={idx === highlightedIdx}
                                                className={`sicak-satis-live-item ${
                                                    idx === highlightedIdx ? 'is-highlighted' : ''
                                                }`}
                                                onMouseEnter={() => setHighlightedIdx(idx)}
                                                onMouseDown={(e) => {
                                                    e.preventDefault();
                                                    handlePickSuggestion(item);
                                                }}
                                            >
                                                <div
                                                    className={`sicak-satis-live-thumb ${
                                                        !item.anaResimUrl ? 'is-placeholder' : ''
                                                    }`}
                                                >
                                                    {item.anaResimUrl ? (
                                                        <img
                                                            src={item.anaResimUrl}
                                                            alt={item.ad}
                                                            className="sicak-satis-circular-img"
                                                        />
                                                    ) : (
                                                        <ImageIcon size={15} className="sicak-satis-placeholder-icon" />
                                                    )}
                                                </div>
                                                <div className="sicak-satis-live-meta">
                                                    <div className="sicak-satis-live-name">{item.ad}</div>
                                                    <div className="sicak-satis-live-sub">
                                                        <span className="code-badge">{item.kod}</span>
                                                        {item.barkod && (
                                                            <span className="text-11 text-secondary">
                                                                {item.barkod}
                                                            </span>
                                                        )}
                                                        <span
                                                            className={`sicak-satis-stock-pill ${
                                                                stockVal > 0 ? 'in-stock' : 'low-stock'
                                                            }`}
                                                        >
                                                            {t('sicak_satis.stock_short', 'Stok')}: {stockVal}{' '}
                                                            {item.birimAdi || t('common.unit_piece', 'Adet')}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="sicak-satis-live-price-col">
                                                    {priceVal > 0 && (
                                                        <strong className="sicak-satis-live-price">
                                                            {priceVal.toLocaleString('tr-TR', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2
                                                            })}{' '}
                                                            {currencySymbol}
                                                        </strong>
                                                    )}
                                                    <span className="sicak-satis-live-add-hint">
                                                        <Plus size={13} />
                                                        {t('common.add', 'Ekle')}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>

                    <div className="sicak-satis-toolbar-buttons">
                        <BaseButton
                            variant="outline"
                            className="sicak-satis-catalog-btn"
                            onClick={onOpenUrunModal}
                            icon={<Package size={15} />}
                            text={t('sicak_satis.select_from_catalog', 'Ürün Rehberi')}
                        />

                        <BaseButton
                            variant="outline"
                            className="sicak-satis-catalog-btn accent"
                            onClick={onOpenPaketModal}
                            icon={<Layers size={15} />}
                            text={t('sicak_satis.load_package_set', 'Paket / Set')}
                        />
                    </div>
                </div>

                {/* 3. SEPET KALEMLERİ TABLOSU */}
                <div className="sicak-satis-cart-wrapper">
                    {activeSecenek.kalemler.length === 0 ? (
                        <div className="sicak-satis-empty-cart">
                            <div className="sicak-satis-empty-icon">
                                <ShoppingCart size={32} />
                            </div>
                            <h4 className="sicak-satis-empty-title">
                                {t(
                                    'sicak_satis.empty_cart_title',
                                    '{{secenek}} sepetinde henüz ürün bulunmuyor',
                                    { secenek: activeSecenek.secenekAdi }
                                )}
                            </h4>
                            <p className="sicak-satis-empty-desc">
                                {t(
                                    'sicak_satis.empty_cart_desc',
                                    'Barkod okutarak, yukarıdan canlı ürün arayarak, Ürün Rehberinden seçerek veya Hazır Paket/Set yükleyerek teklif sepetini oluşturmaya başlayın.'
                                )}
                            </p>
                            <div className="sicak-satis-empty-actions">
                                <BaseButton
                                    variant="primary"
                                    onClick={onOpenUrunModal}
                                    icon={<Package size={15} />}
                                    text={t('sicak_satis.select_from_catalog', 'Ürün Rehberi')}
                                />
                                <BaseButton
                                    variant="outline"
                                    onClick={onOpenPaketModal}
                                    icon={<Layers size={15} />}
                                    text={t('sicak_satis.load_package_set', 'Hazır Paket / Set Yükle')}
                                />
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* MASAÜSTÜ (>960px): 7 SÜTUNLU SEPET TABLOSU */}
                            <div className="sicak-satis-cart-table-container sicak-satis-cart-desktop-table">
                                <table className="sicak-satis-cart-table">
                                    <thead>
                                        <tr>
                                            <th>{t('sicak_satis.col_product', 'Ürün & Stok Durumu')}</th>
                                            <th className="text-center">{t('sicak_satis.col_quantity', 'Miktar')}</th>
                                            <th className="text-right">
                                                {t('sicak_satis.col_list_price', 'Liste Fiyatı')}
                                            </th>
                                            <th className="text-center">
                                                {t('sicak_satis.col_discount_rate', 'İskonto (%)')}
                                            </th>
                                            <th className="text-right">
                                                {t('sicak_satis.col_offer_unit_price', 'Teklif Fiyatı')}
                                            </th>
                                            <th className="text-right">
                                                {t('sicak_satis.col_line_total', 'Satır Toplamı')}
                                            </th>
                                            <th className="text-center"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activeSecenek.kalemler.map((kalem) => {
                                            const isOverStock = kalem.miktar > kalem.satilabilirStokMiktari;

                                            return (
                                                <tr key={kalem.id} className="sicak-satis-cart-row">
                                                    <td>
                                                        <div className="sicak-satis-product-cell">
                                                            <div
                                                                className={`sicak-satis-product-circular-thumb ${
                                                                    !kalem.anaResimUrl ? 'is-placeholder' : ''
                                                                }`}
                                                                title={kalem.urunAdi}
                                                            >
                                                                {kalem.anaResimUrl ? (
                                                                    <img
                                                                        src={kalem.anaResimUrl}
                                                                        alt={kalem.urunAdi}
                                                                        className="sicak-satis-circular-img"
                                                                    />
                                                                ) : (
                                                                    <ImageIcon
                                                                        size={18}
                                                                        className="sicak-satis-placeholder-icon"
                                                                    />
                                                                )}
                                                            </div>
                                                            <div className="sicak-satis-product-meta">
                                                                <div className="sicak-satis-product-name">
                                                                    {kalem.urunAdi}
                                                                </div>
                                                                <div className="sicak-satis-product-badges">
                                                                    <span className="code-badge">{kalem.urunKodu}</span>
                                                                    <span
                                                                        className={`sicak-satis-stock-pill ${
                                                                            kalem.satilabilirStokMiktari > 0
                                                                                ? 'in-stock'
                                                                                : 'low-stock'
                                                                        }`}
                                                                    >
                                                                        {t('sicak_satis.sellable_stock', 'Satılabilir')}:{' '}
                                                                        {kalem.satilabilirStokMiktari} {kalem.birimAdi}
                                                                    </span>
                                                                    {isOverStock && (
                                                                        <span
                                                                            className="sicak-satis-stock-warning-pill"
                                                                            title={t(
                                                                                'sicak_satis.over_stock_soft_tooltip',
                                                                                'İstenen miktar satılabilir stoğu aşıyor; siparişle tedarik edilebilir.'
                                                                            )}
                                                                        >
                                                                            <AlertTriangle size={11} />
                                                                            <span>
                                                                                {t(
                                                                                    'sicak_satis.over_stock_soft_badge',
                                                                                    'Stok Aşımı (Tedarik)'
                                                                                )}
                                                                            </span>
                                                                        </span>
                                                                    )}
                                                                    {kalem.birimBshFiyatFarki > 0 && (
                                                                        <span className="sicak-satis-bsh-pill">
                                                                            <Sparkles size={11} />
                                                                            {t(
                                                                                'sicak_satis.bsh_support_badge',
                                                                                'BSH Destekli'
                                                                            )}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="text-center">
                                                        <div className="sicak-satis-qty-stepper">
                                                            <BaseButton
                                                                variant="outline"
                                                                className="sicak-satis-qty-btn"
                                                                onClick={() =>
                                                                    handleKalemMiktarChange(kalem.id, kalem.miktar - 1)
                                                                }
                                                                disabled={kalem.miktar <= 1}
                                                                icon={<Minus size={13} />}
                                                            />
                                                            <div className="sicak-satis-qty-input-wrap">
                                                                <TamsayiInput
                                                                    value={kalem.miktar}
                                                                    onChange={(e) =>
                                                                        handleKalemMiktarChange(
                                                                            kalem.id,
                                                                            Number(e.target.value || 1)
                                                                        )
                                                                    }
                                                                    className="sicak-satis-qty-numeric"
                                                                />
                                                            </div>
                                                            <BaseButton
                                                                variant="outline"
                                                                className="sicak-satis-qty-btn"
                                                                onClick={() =>
                                                                    handleKalemMiktarChange(kalem.id, kalem.miktar + 1)
                                                                }
                                                                icon={<Plus size={13} />}
                                                            />
                                                        </div>
                                                    </td>

                                                    <td className="text-right">
                                                        <span className="sicak-satis-list-price">
                                                            {kalem.listeFiyati.toLocaleString('tr-TR', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2
                                                            })}{' '}
                                                            {currencySymbol}
                                                        </span>
                                                    </td>

                                                    <td className="text-center">
                                                        <div className="sicak-satis-discount-input-wrap">
                                                            <YuzdelikInput
                                                                value={kalem.iskontoOrani || 0}
                                                                onChange={(e) =>
                                                                    handleKalemIskontoOranChange(
                                                                        kalem.id,
                                                                        Number(e.target.value || 0)
                                                                    )
                                                                }
                                                                decimalPlaces={2}
                                                                className="sicak-satis-discount-numeric"
                                                            />
                                                        </div>
                                                    </td>

                                                    <td className="text-right">
                                                        <CurrencyInput
                                                            value={kalem.teklifBirimFiyati}
                                                            onChange={(e) =>
                                                                handleKalemTeklifFiyatChange(
                                                                    kalem.id,
                                                                    Number(e.target.value || 0)
                                                                )
                                                            }
                                                            suffix={currencySymbol}
                                                            decimalScale={2}
                                                            className="sicak-satis-offer-currency-input"
                                                        />
                                                    </td>

                                                    <td className="text-right">
                                                        <div className="sicak-satis-line-total">
                                                            {kalem.satirToplam.toLocaleString('tr-TR', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2
                                                            })}{' '}
                                                            {currencySymbol}
                                                        </div>
                                                        {kalem.iskontoTutari > 0 && (
                                                            <div className="sicak-satis-line-saved">
                                                                -{kalem.iskontoTutari.toLocaleString('tr-TR', {
                                                                    minimumFractionDigits: 2
                                                                })}{' '}
                                                                {currencySymbol}
                                                            </div>
                                                        )}
                                                    </td>

                                                    <td className="text-center">
                                                        <BaseButton
                                                            variant="outline"
                                                            className="sicak-satis-row-delete-btn"
                                                            onClick={() => handleKalemSil(kalem.id)}
                                                            title={t('common.delete', 'Sil')}
                                                            icon={<Trash2 size={15} />}
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* TABLET & TELEFON (≤960px): DOKUNMATİK ÜRÜN KARTLARI */}
                            <div className="sicak-satis-cart-mobile-cards">
                                {activeSecenek.kalemler.map((kalem) => {
                                    const isOverStock = kalem.miktar > kalem.satilabilirStokMiktari;

                                    return (
                                        <div key={`m_${kalem.id}`} className="sicak-satis-mobile-item-card">
                                            {/* Üst Satır: Görsel, Ad, Stok Rozetleri & Sil */}
                                            <div className="sicak-satis-mobile-item-header">
                                                <div className="sicak-satis-product-cell min-w-0 flex-1">
                                                    <div
                                                        className={`sicak-satis-product-circular-thumb ${
                                                            !kalem.anaResimUrl ? 'is-placeholder' : ''
                                                        }`}
                                                    >
                                                        {kalem.anaResimUrl ? (
                                                            <img
                                                                src={kalem.anaResimUrl}
                                                                alt={kalem.urunAdi}
                                                                className="sicak-satis-circular-img"
                                                            />
                                                        ) : (
                                                            <ImageIcon
                                                                size={18}
                                                                className="sicak-satis-placeholder-icon"
                                                            />
                                                        )}
                                                    </div>
                                                    <div className="sicak-satis-product-meta min-w-0">
                                                        <div className="sicak-satis-product-name">
                                                            {kalem.urunAdi}
                                                        </div>
                                                        <div className="sicak-satis-product-badges">
                                                            <span className="code-badge">{kalem.urunKodu}</span>
                                                            <span
                                                                className={`sicak-satis-stock-pill ${
                                                                    kalem.satilabilirStokMiktari > 0
                                                                        ? 'in-stock'
                                                                        : 'low-stock'
                                                                }`}
                                                            >
                                                                {t('sicak_satis.stock_short', 'Stok')}:{' '}
                                                                {kalem.satilabilirStokMiktari} {kalem.birimAdi}
                                                            </span>
                                                            {isOverStock && (
                                                                <span className="sicak-satis-stock-warning-pill">
                                                                    <AlertTriangle size={11} />
                                                                    <span>
                                                                        {t(
                                                                            'sicak_satis.over_stock_soft_badge',
                                                                            'Stok Aşımı (Tedarik)'
                                                                        )}
                                                                    </span>
                                                                </span>
                                                            )}
                                                            {kalem.birimBshFiyatFarki > 0 && (
                                                                <span className="sicak-satis-bsh-pill">
                                                                    <Sparkles size={11} />
                                                                    {t(
                                                                        'sicak_satis.bsh_support_badge',
                                                                        'BSH Destekli'
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <BaseButton
                                                    variant="outline"
                                                    className="sicak-satis-row-delete-btn sicak-satis-touch-icon-btn"
                                                    onClick={() => handleKalemSil(kalem.id)}
                                                    title={t('common.delete', 'Sil')}
                                                    icon={<Trash2 size={16} />}
                                                />
                                            </div>

                                            {/* Orta Alan: 2x2 Dokunmatik Kontrol Izgarası */}
                                            <div className="sicak-satis-mobile-item-controls">
                                                <div className="sicak-satis-mobile-control-box">
                                                    <span className="sicak-satis-mini-label">
                                                        {t('sicak_satis.col_quantity', 'Miktar')}
                                                    </span>
                                                    <div className="sicak-satis-qty-stepper sicak-satis-mobile-stepper">
                                                        <BaseButton
                                                            variant="outline"
                                                            className="sicak-satis-qty-btn sicak-satis-touch-step-btn"
                                                            onClick={() =>
                                                                handleKalemMiktarChange(kalem.id, kalem.miktar - 1)
                                                            }
                                                            disabled={kalem.miktar <= 1}
                                                            icon={<Minus size={15} />}
                                                        />
                                                        <div className="sicak-satis-mobile-qty-input">
                                                            <TamsayiInput
                                                                value={kalem.miktar}
                                                                onChange={(e) =>
                                                                    handleKalemMiktarChange(
                                                                        kalem.id,
                                                                        Number(e.target.value || 1)
                                                                    )
                                                                }
                                                                className="sicak-satis-qty-numeric"
                                                            />
                                                        </div>
                                                        <BaseButton
                                                            variant="outline"
                                                            className="sicak-satis-qty-btn sicak-satis-touch-step-btn"
                                                            onClick={() =>
                                                                handleKalemMiktarChange(kalem.id, kalem.miktar + 1)
                                                            }
                                                            icon={<Plus size={15} />}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="sicak-satis-mobile-control-box">
                                                    <span className="sicak-satis-mini-label">
                                                        {t('sicak_satis.col_list_price', 'Liste Fiyatı')}
                                                    </span>
                                                    <div className="sicak-satis-mobile-list-price-box">
                                                        <span
                                                            className={`sicak-satis-list-price ${
                                                                kalem.iskontoTutari > 0 ? 'strikethrough' : ''
                                                            }`}
                                                        >
                                                            {kalem.listeFiyati.toLocaleString('tr-TR', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2
                                                            })}{' '}
                                                            {currencySymbol}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="sicak-satis-mobile-control-box">
                                                    <span className="sicak-satis-mini-label">
                                                        {t('sicak_satis.col_discount_rate', 'İskonto (%)')}
                                                    </span>
                                                    <YuzdelikInput
                                                        value={kalem.iskontoOrani || 0}
                                                        onChange={(e) =>
                                                            handleKalemIskontoOranChange(
                                                                kalem.id,
                                                                Number(e.target.value || 0)
                                                            )
                                                        }
                                                        decimalPlaces={2}
                                                        className="sicak-satis-discount-numeric"
                                                    />
                                                </div>

                                                <div className="sicak-satis-mobile-control-box">
                                                    <span className="sicak-satis-mini-label">
                                                        {t('sicak_satis.col_offer_unit_price', 'Teklif Fiyatı')}
                                                    </span>
                                                    <CurrencyInput
                                                        value={kalem.teklifBirimFiyati}
                                                        onChange={(e) =>
                                                            handleKalemTeklifFiyatChange(
                                                                kalem.id,
                                                                Number(e.target.value || 0)
                                                            )
                                                        }
                                                        suffix={currencySymbol}
                                                        decimalScale={2}
                                                        className="sicak-satis-offer-currency-input"
                                                    />
                                                </div>
                                            </div>

                                            {/* Alt Satır: Satır Kazancı & Toplam */}
                                            <div className="sicak-satis-mobile-item-footer">
                                                <div className="sicak-satis-mobile-item-saved">
                                                    {kalem.iskontoTutari > 0 && (
                                                        <span className="sicak-satis-line-saved">
                                                            -{kalem.iskontoTutari.toLocaleString('tr-TR', {
                                                                minimumFractionDigits: 2
                                                            })}{' '}
                                                            {currencySymbol}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="sicak-satis-mobile-item-total-wrap">
                                                    <span className="sicak-satis-mini-label">
                                                        {t('sicak_satis.col_line_total', 'Satır Toplamı')}:
                                                    </span>
                                                    <strong className="sicak-satis-line-total">
                                                        {kalem.satirToplam.toLocaleString('tr-TR', {
                                                            minimumFractionDigits: 2,
                                                            maximumFractionDigits: 2
                                                        })}{' '}
                                                        {currencySymbol}
                                                    </strong>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* SAĞ SÜTUN (%35, STICKY): ÖDEME/POS & PAZARLIK */}
            <SicakSatisPosTaksitPanel
                activeSecenek={activeSecenek}
                currencySymbol={currencySymbol}
                listeToplam={activeSummary.listeToplam}
                satirIskontoToplam={activeSummary.satirIskontoToplam}
                araToplam={activeSummary.araToplam}
                netSatisToplam={activeSummary.netSatisToplam}
                vadeFarkiTutari={activeSummary.vadeFarkiTutari}
                taksitliToplam={activeSummary.taksitliToplam}
                toplamMusteriKazanci={activeSummary.toplamMusteriKazanci}
                posCihazlari={baglam.posCihazlari || []}
                onEkPazarlikChange={(tutar) =>
                    onUpdateActiveSecenek((sec) => ({
                        ...sec,
                        ekPazarlikIndirimTutari: tutar
                    }))
                }
                onHedefNetTutarApply={handleHedefNetTutarApply}
                onHedefNetInputChange={(val) =>
                    onUpdateActiveSecenek((sec) => ({
                        ...sec,
                        hedefNetTutarInput: val
                    }))
                }
                onOdemeTuruChange={onOdemeTuruChange}
                onPosTaksitSelect={onPosTaksitSelect}
                onToggleVadeFarkiYansit={onToggleVadeFarkiYansit}
                onMusteriVadeFarkiOranChange={onMusteriVadeFarkiOranChange}
                onOpenKampanyaModal={onOpenKampanyaModal}
                onKampanyaKaldir={onKampanyaKaldir}
                uygulanabilirKampanyaSayisi={
                    kampanyaAnalizSonucu?.uygulanabilirKampanyalar?.length || 0
                }
            />

            {/* KAMERA BARKOD OKUYUCU MODALI */}
            <BarcodeScannerModal
                isOpen={scannerOpen}
                onClose={() => setScannerOpen(false)}
                onScan={(code) => {
                    if (code) {
                        setQuickSearchText(code);
                        onQuickProductSearch(code);
                    }
                }}
            />

            <AlertDialog
                isOpen={scannerUnsupportedOpen}
                onClose={() => setScannerUnsupportedOpen(false)}
                type="info"
                title={t('sicak_satis.camera_barcode_title', 'Kamera ile Barkod Okuma')}
                message={t(
                    'sicak_satis.camera_barcode_desktop_hint',
                    'Kamera barkod tarayıcı mobil cihazlarda desteklenir. Masaüstünde el barkod okuyucunuzla doğrudan arama alanına okutabilirsiniz.'
                )}
                confirmText={t('common.ok', 'Tamam')}
            />
        </div>
    );
};

export default SicakSatisUrunSecimStep;
