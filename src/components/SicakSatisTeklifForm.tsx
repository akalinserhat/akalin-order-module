/**
 * Webakus ERP - Sıcak Satış & Teklif Sihirbazı Ana Bileşeni (SicakSatisTeklifForm.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Safha 1 (Ürün Gösterimi & Sepete Atma): E-ticaret tarzı tam genişlik ürün vitrini sunmak.
 * - Seçili mağazanın fiziksel reyon sırasına (Kat / Bölge / Reyon / Alt Bölüm / SiraNo) göre
 *   ürünleri listelemek ve tek tıkla "Tüm Katalog" (sayfalı, filtreli, sıralamalı) moduna geçmek.
 * - Ürün aramasını ve barkod/kod ile hızlı Enter eklemeyi uygulama üst başlığındaki
 *   merkezi GlobalSearch (@akalin/global_search_module) bileşeni üzerinden yürütmek.
 * - Üst çubuk sepet ikonu ve sabit alt özet barından açılan sağ sepet çekmecesi
 *   (SicakSatisSepetDrawer) ile sepeti yönetmek ve taslak teklif olarak kaydetmek.
 * - Kullanıcı tercihlerini (son seçilen mağaza, aktif vitrin modu) tek otorite olan
 *   useUserPreference / KullaniciSayfaAyarlari altyapısında saklamak.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
    Store,
    ShoppingCart,
    RefreshCw,
    RotateCcw,
    Search,
    Layers,
    ChevronLeft,
    ChevronRight,
    PackageOpen,
    LayoutGrid
} from 'lucide-react';
import {
    BaseWizardPage,
    WizardStep,
    BaseButton,
    BarcodeScannerModal,
    PagePreferenceProvider,
    canOpenBarcodeScanner,
    useHeaderApi,
    useGlobalSearch,
    useSearchFieldsRegister,
    useUserPreference,
    type ActionMenuItem,
    type SearchType
} from '@akalin/ui';
import { useHeaderCollapsible } from '../hooks/useHeaderCollapsible';
import {
    useSicakSatisTeklifAutoFocus,
    focusSicakSatisGlobalSearch
} from '../hooks/useSicakSatisTeklifAutoFocus';
import { getCurrencySymbol } from '../utils/currencyUtils';
import { satisBelgeleriService } from '../services/SatisBelgeleriService';
import { sicakSatisVitrinService } from '../services/SicakSatisVitrinService';
import {
    SicakSatisFiltreSecenekDto,
    SicakSatisKatalogSiralama,
    SicakSatisMagazaDto,
    SicakSatisVitrinReyonDto,
    SicakSatisVitrinUrunDto
} from '../dtos/SicakSatisVitrinDto';
import {
    KATALOG_SAYFA_BOYUTU,
    SicakSatisSepetKalemi,
    SicakSatisTeklifDraftState,
    SicakSatisVitrinMod,
    buildSicakSatisDraftPayload,
    calculateSepetTotals,
    getSicakSatisTeklifDefaultValues,
    mapVitrinUrunToSepetKalemi,
    normalizeTurkishSearch
} from '../defaults/sicakSatisTeklifDefaultValue';
import {
    normalizeSepetMiktar,
    validateSicakSatisSepet
} from '../validators/sicakSatisTeklifValidation';
import SicakSatisVitrinToolbar from './sicakSatis/SicakSatisVitrinToolbar';
import SicakSatisReyonNavigator, { formatKatLabel } from './sicakSatis/SicakSatisReyonNavigator';
import SicakSatisUrunCard from './sicakSatis/SicakSatisUrunCard';
import SicakSatisSepetDrawer from './sicakSatis/SicakSatisSepetDrawer';
import SicakSatisSepetFooterBar from './sicakSatis/SicakSatisSepetFooterBar';

const PAGE_PREF_CODE = 'doc:sicak-satis-teklif';
const SKELETON_CARD_COUNT = 8;

export interface SicakSatisTeklifFormProps {
    initialData?: any;
    onSuccess?: (returnedId?: any) => void;
    onCancel?: () => void;
    onDirtyChange?: (isDirty: boolean) => void;
    headerCollapsible?: boolean;
    defaultHeaderCollapsed?: boolean;
}

const SicakSatisTeklifFormInner: React.FC<SicakSatisTeklifFormProps> = ({
    initialData,
    onSuccess,
    onCancel,
    onDirtyChange,
    headerCollapsible = true,
    defaultHeaderCollapsed = false
}) => {
    const { t } = useTranslation();
    const isEditMode = Boolean(initialData?.id);
    const vitrinSearchForceId = useId();
    const { setGlobalSearchForceVisible } = useHeaderApi() || {};

    useHeaderCollapsible(headerCollapsible, defaultHeaderCollapsed);

    // BaseWizardPage varsayılan olarak GlobalSearch'ü gizler; vitrin sayfasında zorunlu görünür kıl
    useEffect(() => {
        if (!setGlobalSearchForceVisible) return;
        setGlobalSearchForceVisible(vitrinSearchForceId, true);
        return () => {
            setGlobalSearchForceVisible(vitrinSearchForceId, false);
        };
    }, [vitrinSearchForceId, setGlobalSearchForceVisible]);

    // Merkezi GlobalSearch (@akalin/global_search_module) arama veri türleri kaydı
    const vitrinSearchFields: SearchType[] = useMemo(
        () => [
            {
                id: 'Tumu',
                label: t('sicak_satis.vitrin.search_type_all', 'Genel'),
                iconName: 'Search',
                type: 'text',
                placeholder: t(
                    'sicak_satis.vitrin.search_placeholder',
                    'Ürün adı, kod, marka veya barkod okutun (Enter)...'
                )
            },
            {
                id: 'Ad',
                label: t('sicak_satis.vitrin.search_type_name', 'Ürün Adı'),
                iconName: 'Type',
                type: 'text',
                placeholder: t('sicak_satis.vitrin.search_placeholder_name', 'Ürün adına göre ara...')
            },
            {
                id: 'Kod',
                label: t('sicak_satis.vitrin.search_type_code', 'Ürün Kodu'),
                iconName: 'Tag',
                type: 'text',
                placeholder: t('sicak_satis.vitrin.search_placeholder_code', 'Ürün kodu giriniz...')
            },
            {
                id: 'Barkod',
                label: t('sicak_satis.vitrin.search_type_barcode', 'Barkod'),
                iconName: 'Barcode',
                type: 'barcode',
                formatType: 'barcode',
                placeholder: t('sicak_satis.vitrin.search_placeholder_barcode', 'Barkod okutun veya yazın (Enter)...')
            },
            {
                id: 'UreticiKodu',
                label: t('sicak_satis.vitrin.mfr_code', 'Üretici Kodu'),
                iconName: 'Hash',
                type: 'text',
                placeholder: t('sicak_satis.vitrin.search_placeholder_mfr', 'Üretici kodu giriniz...')
            },
            {
                id: 'Marka',
                label: t('sicak_satis.vitrin.filter_brand', 'Marka'),
                iconName: 'Store',
                type: 'text',
                placeholder: t('sicak_satis.vitrin.search_placeholder_brand', 'Marka adına göre ara...')
            },
            {
                id: 'Grup',
                label: t('sicak_satis.vitrin.filter_group', 'Ürün Grubu'),
                iconName: 'Layers',
                type: 'text',
                placeholder: t('sicak_satis.vitrin.search_placeholder_group', 'Ürün grubuna göre ara...')
            }
        ],
        [t]
    );

    useSearchFieldsRegister(vitrinSearchFields);

    const {
        state: globalSearchState,
        activeSearchType,
        setActiveSearchType,
        clearSearch,
        focusSearchInput
    } = useGlobalSearch();

    const searchText = globalSearchState?.searchTerm || '';
    const activeSearchTypeId = activeSearchType?.id || 'Tumu';

    useSicakSatisTeklifAutoFocus(true, focusSearchInput);

    // Kullanıcı tercihleri (KullaniciSayfaAyarlari - Tek Otorite)
    const depoPref = useUserPreference<number | null>('vitrin', 'depoId', null, {
        sayfaKodu: PAGE_PREF_CODE
    });
    const modePref = useUserPreference<SicakSatisVitrinMod>('vitrin', 'mode', 'reyon', {
        sayfaKodu: PAGE_PREF_CODE
    });

    // Taslak & sepet state'i
    const [draft, setDraft] = useState<SicakSatisTeklifDraftState>(() =>
        getSicakSatisTeklifDefaultValues(
            initialData,
            7,
            t('sicak_satis.vitrin.default_cart_name', 'Sepet 1')
        )
    );
    const [isSaving, setIsSaving] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);

    // Mağaza & reyon vitrini state'i
    const [magazalar, setMagazalar] = useState<SicakSatisMagazaDto[]>([]);
    const [selectedDepoId, setSelectedDepoId] = useState<number | null>(null);
    const [reyonlar, setReyonlar] = useState<SicakSatisVitrinReyonDto[]>([]);
    const [toplamReyonUrunSayisi, setToplamReyonUrunSayisi] = useState(0);
    const [gruplar, setGruplar] = useState<SicakSatisFiltreSecenekDto[]>([]);
    const [markalar, setMarkalar] = useState<SicakSatisFiltreSecenekDto[]>([]);
    const [isReyonLoading, setIsReyonLoading] = useState(true);
    const [reyonError, setReyonError] = useState<string | null>(null);

    // Reyon içi gezinti seçimleri
    const [selectedKat, setSelectedKat] = useState<number | 'all'>('all');
    const [selectedBolge, setSelectedBolge] = useState<string | 'all'>('all');
    const [selectedReyonId, setSelectedReyonId] = useState<number | 'all'>('all');
    const [selectedDetayId, setSelectedDetayId] = useState<number | 'all'>('all');

    // Ortak arama (GlobalSearch'ten okunur) ve filtreler
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedGrupId, setSelectedGrupId] = useState<number | null>(null);
    const [selectedMarkaId, setSelectedMarkaId] = useState<number | null>(null);
    const [sadeceStoktakiler, setSadeceStoktakiler] = useState(false);
    const [sadeceTeshir, setSadeceTeshir] = useState(false);
    const [siralama, setSiralama] = useState<SicakSatisKatalogSiralama>('reyon');
    const [filtersOpen, setFiltersOpen] = useState(false);

    // Tüm katalog (sayfalı) state'i
    const [katalogItems, setKatalogItems] = useState<SicakSatisVitrinUrunDto[]>([]);
    const [katalogTotal, setKatalogTotal] = useState<number | null>(null);
    const [katalogSayfa, setKatalogSayfa] = useState(1);
    const [isKatalogLoading, setIsKatalogLoading] = useState(false);

    // Barkod okuyucu
    const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
    const [isBarcodeLookingUp, setIsBarcodeLookingUp] = useState(false);

    const reyonReqSeqRef = useRef(0);
    const katalogReqSeqRef = useRef(0);
    const initialReyonLoadedRef = useRef(false);
    const isDirtyRef = useRef(false);

    const markDirty = useCallback(() => {
        if (!isDirtyRef.current) {
            isDirtyRef.current = true;
            onDirtyChange?.(true);
        }
    }, [onDirtyChange]);

    // Düzenleme modunda mevcut teklif satırlarının görsel ve stok bilgisini zenginleştir
    useEffect(() => {
        if (!initialData?.id) return;
        const initialDraft = getSicakSatisTeklifDefaultValues(
            initialData,
            7,
            t('sicak_satis.vitrin.default_cart_name', 'Sepet 1')
        );
        setDraft(initialDraft);
        isDirtyRef.current = false;
        onDirtyChange?.(false);

        const urunIds = Array.from(
            new Set(initialDraft.kalemler.map((k) => k.urunVeHizmetKartiId).filter((pid) => pid > 0))
        );
        if (urunIds.length === 0) return;

        let active = true;
        satisBelgeleriService
            .urunMaliyetAnaliz(urunIds, initialDraft.tarih, initialData.cariId ?? null)
            .then((list) => {
                if (!active || !Array.isArray(list) || list.length === 0) return;
                const map = new Map(list.map((x) => [x.urunId, x]));
                setDraft((prev) => ({
                    ...prev,
                    kalemler: prev.kalemler.map((k) => {
                        const info = map.get(k.urunVeHizmetKartiId);
                        if (!info) return k;
                        return {
                            ...k,
                            anaResimUrl: k.anaResimUrl || info.anaResimUrl || null,
                            toplamSatilabilirStok: info.satilabilirStokMiktari,
                            birimAlisMaliyeti: k.birimAlisMaliyeti || info.birimAlisMaliyetiKdvHaric,
                            birimBshFiyatFarki: k.birimBshFiyatFarki || info.birimBshFiyatFarki
                        };
                    })
                }));
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [initialData, onDirtyChange, t]);

    // Arama metni / tipi debounce (katalog sorguları için)
    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchText.trim());
            setKatalogSayfa(1);
        }, 260);
        return () => window.clearTimeout(timer);
    }, [searchText, activeSearchTypeId]);

    // Reyon vitrini yükle
    const loadReyonVitrini = useCallback(
        async (targetDepoId?: number | null) => {
            const seq = ++reyonReqSeqRef.current;
            setIsReyonLoading(true);
            setReyonError(null);
            try {
                const res = await sicakSatisVitrinService.getReyonVitrini(targetDepoId);
                if (seq !== reyonReqSeqRef.current) return;

                setMagazalar(res.magazalar || []);
                setSelectedDepoId(res.seciliDepoId ?? null);
                setReyonlar(res.reyonlar || []);
                setToplamReyonUrunSayisi(res.toplamReyonUrunSayisi || 0);
                setGruplar(res.gruplar || []);
                setMarkalar(res.markalar || []);
                setSelectedKat('all');
                setSelectedBolge('all');
                setSelectedReyonId('all');
                setSelectedDetayId('all');
            } catch (err: any) {
                if (seq !== reyonReqSeqRef.current) return;
                setReyonError(
                    err?.response?.data?.mesaj ||
                        t('sicak_satis.vitrin.load_error', 'Vitrin ürünleri yüklenirken bir hata oluştu.')
                );
            } finally {
                if (seq === reyonReqSeqRef.current) {
                    setIsReyonLoading(false);
                }
            }
        },
        [t]
    );

    // Kullanıcı mağaza tercihi yüklendikten sonra ilk vitrin verisini tek seferde çek
    useEffect(() => {
        if (!depoPref.loaded || initialReyonLoadedRef.current) return;
        initialReyonLoadedRef.current = true;
        loadReyonVitrini(depoPref.value);
    }, [depoPref.loaded, depoPref.value, loadReyonVitrini]);

    // Katalog verisi yükle (Tüm Katalog modu aktifken)
    const loadKatalog = useCallback(async () => {
        const seq = ++katalogReqSeqRef.current;
        setIsKatalogLoading(true);
        try {
            const res = await sicakSatisVitrinService.getKatalog({
                depoId: selectedDepoId,
                arama: debouncedSearch || undefined,
                aramaTipi: debouncedSearch ? activeSearchTypeId : undefined,
                grupId: selectedGrupId,
                markaId: selectedMarkaId,
                sadeceStoktakiler,
                sadeceTeshir,
                siralama,
                sayfa: katalogSayfa,
                sayfaBoyutu: KATALOG_SAYFA_BOYUTU
            });
            if (seq !== katalogReqSeqRef.current) return;
            setKatalogItems(res.items || []);
            setKatalogTotal(res.totalCount ?? 0);
        } catch (err: any) {
            if (seq !== katalogReqSeqRef.current) return;
            toast.error(
                err?.response?.data?.mesaj ||
                    t('sicak_satis.vitrin.catalog_load_error', 'Katalog ürünleri yüklenemedi.')
            );
        } finally {
            if (seq === katalogReqSeqRef.current) {
                setIsKatalogLoading(false);
            }
        }
    }, [
        selectedDepoId,
        debouncedSearch,
        activeSearchTypeId,
        selectedGrupId,
        selectedMarkaId,
        sadeceStoktakiler,
        sadeceTeshir,
        siralama,
        katalogSayfa,
        t
    ]);

    useEffect(() => {
        if (modePref.value !== 'katalog' || !depoPref.loaded) return;
        loadKatalog();
    }, [modePref.value, depoPref.loaded, loadKatalog]);

    // Mağaza değişimi
    const handleSelectDepo = useCallback(
        (nextDepoId: number | null) => {
            setSelectedDepoId(nextDepoId);
            depoPref.setValue(nextDepoId);
            setKatalogSayfa(1);
            loadReyonVitrini(nextDepoId);
        },
        [depoPref, loadReyonVitrini]
    );

    // Mod değişimi
    const handleModeChange = useCallback(
        (nextMode: SicakSatisVitrinMod) => {
            modePref.setValue(nextMode);
            if (nextMode === 'katalog') {
                setKatalogSayfa(1);
            }
        },
        [modePref]
    );

    // Filtre sıfırlama
    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (selectedGrupId) count++;
        if (selectedMarkaId) count++;
        if (sadeceStoktakiler) count++;
        if (modePref.value === 'katalog' && sadeceTeshir) count++;
        return count;
    }, [selectedGrupId, selectedMarkaId, sadeceStoktakiler, sadeceTeshir, modePref.value]);

    const handleResetFilters = useCallback(() => {
        setSelectedGrupId(null);
        setSelectedMarkaId(null);
        setSadeceStoktakiler(false);
        setSadeceTeshir(false);
        setSiralama('reyon');
        setSelectedKat('all');
        setSelectedBolge('all');
        setSelectedReyonId('all');
        setSelectedDetayId('all');
        setKatalogSayfa(1);
    }, []);

    // Sepet işlemleri
    const cartQtyMap = useMemo(() => {
        const map = new Map<number, number>();
        for (const k of draft.kalemler) {
            map.set(k.urunVeHizmetKartiId, (map.get(k.urunVeHizmetKartiId) || 0) + Number(k.miktar || 0));
        }
        return map;
    }, [draft.kalemler]);

    const sepetOzeti = useMemo(() => calculateSepetTotals(draft.kalemler), [draft.kalemler]);
    const currencySymbol = useMemo(() => getCurrencySymbol(draft.paraBirimi || 'TRY'), [draft.paraBirimi]);

    const handleAddToCart = useCallback(
        (urun: SicakSatisVitrinUrunDto, showToast: boolean = false) => {
            setDraft((prev) => {
                const idx = prev.kalemler.findIndex((k) => k.urunVeHizmetKartiId === urun.urunId);
                if (idx >= 0) {
                    const nextKalemler = [...prev.kalemler];
                    const current = nextKalemler[idx];
                    nextKalemler[idx] = {
                        ...current,
                        miktar: normalizeSepetMiktar(current.miktar + 1),
                        anaResimUrl: current.anaResimUrl || urun.anaResimUrl || null,
                        magazaStok: urun.magazaStok,
                        toplamSatilabilirStok: urun.toplamSatilabilirStok,
                        teshirdeMi: urun.teshirdeMi,
                        reyonAdi: current.reyonAdi || urun.reyonAdi || null
                    };
                    return { ...prev, kalemler: nextKalemler };
                }

                const yeniKalem = mapVitrinUrunToSepetKalemi(urun, selectedDepoId, 1);
                return { ...prev, kalemler: [...prev.kalemler, yeniKalem] };
            });

            markDirty();

            if (showToast) {
                toast.success(
                    t('sicak_satis.vitrin.added_to_cart_toast', '{{ad}} sepete eklendi.', {
                        ad: urun.ad
                    })
                );
            }
        },
        [selectedDepoId, markDirty, t]
    );

    const handleIncrementItem = useCallback(
        (urunId: number) => {
            setDraft((prev) => ({
                ...prev,
                kalemler: prev.kalemler.map((k) =>
                    k.urunVeHizmetKartiId === urunId
                        ? { ...k, miktar: normalizeSepetMiktar(k.miktar + 1) }
                        : k
                )
            }));
            markDirty();
        },
        [markDirty]
    );

    const handleDecrementItem = useCallback(
        (urunId: number) => {
            setDraft((prev) => {
                const target = prev.kalemler.find((k) => k.urunVeHizmetKartiId === urunId);
                if (!target) return prev;
                if (target.miktar <= 1) {
                    return {
                        ...prev,
                        kalemler: prev.kalemler.filter((k) => k.urunVeHizmetKartiId !== urunId)
                    };
                }
                return {
                    ...prev,
                    kalemler: prev.kalemler.map((k) =>
                        k.urunVeHizmetKartiId === urunId ? { ...k, miktar: k.miktar - 1 } : k
                    )
                };
            });
            markDirty();
        },
        [markDirty]
    );

    const handleUpdateItemQty = useCallback(
        (urunId: number, nextQty: number) => {
            const safeQty = normalizeSepetMiktar(nextQty);
            setDraft((prev) => ({
                ...prev,
                kalemler: prev.kalemler.map((k) =>
                    k.urunVeHizmetKartiId === urunId ? { ...k, miktar: safeQty } : k
                )
            }));
            markDirty();
        },
        [markDirty]
    );

    const handleRemoveItem = useCallback(
        (urunId: number) => {
            setDraft((prev) => ({
                ...prev,
                kalemler: prev.kalemler.filter((k) => k.urunVeHizmetKartiId !== urunId)
            }));
            markDirty();
        },
        [markDirty]
    );

    const handleClearCart = useCallback(() => {
        setDraft((prev) => ({ ...prev, kalemler: [] }));
        markDirty();
        toast.success(t('sicak_satis.vitrin.cart_cleared_toast', 'Sepet temizlendi.'));
    }, [markDirty, t]);

    // Barkod / tam kod ile hızlı ekleme
    const handleBarcodeLookup = useCallback(
        async (rawCode: string, fromCamera: boolean = false) => {
            const code = rawCode.trim();
            if (!code) return;

            setIsBarcodeLookingUp(true);
            try {
                const found = await sicakSatisVitrinService.findByBarkod(code, selectedDepoId);
                if (found) {
                    handleAddToCart(found, true);
                    clearSearch();
                    setDebouncedSearch('');
                    focusSicakSatisGlobalSearch(focusSearchInput);
                } else if (fromCamera) {
                    toast.error(
                        t('sicak_satis.vitrin.barcode_not_found', '"{{kod}}" ile eşleşen ürün bulunamadı.', {
                            kod: code
                        })
                    );
                } else if (modePref.value === 'reyon') {
                    setDebouncedSearch(code);
                }
            } catch {
                toast.error(
                    t('sicak_satis.vitrin.barcode_lookup_error', 'Barkod sorgulanırken hata oluştu.')
                );
            } finally {
                setIsBarcodeLookingUp(false);
            }
        },
        [selectedDepoId, handleAddToCart, clearSearch, focusSearchInput, modePref.value, t]
    );

    // GlobalSearch giriş alanında Enter tuşuna basıldığında birebir barkod/kod eşleşmesini hızlıca sepete ekle
    useEffect(() => {
        const handleGlobalSearchEnter = (e: KeyboardEvent) => {
            if (e.key !== 'Enter') return;
            const activeEl = document.activeElement as HTMLElement | null;
            if (!activeEl || !activeEl.closest('.global-search-wrapper')) return;
            if (!activeEl.classList.contains('search-input')) return;
            const query = searchText.trim();
            if (!query) return;
            e.preventDefault();
            handleBarcodeLookup(query, activeSearchTypeId === 'Barkod');
        };

        window.addEventListener('keydown', handleGlobalSearchEnter);
        return () => window.removeEventListener('keydown', handleGlobalSearchEnter);
    }, [searchText, activeSearchTypeId, handleBarcodeLookup]);

    const handleOpenBarcodeAction = useCallback(() => {
        if (canOpenBarcodeScanner()) {
            setBarcodeModalOpen(true);
            return;
        }
        if (searchText.trim()) {
            handleBarcodeLookup(searchText, true);
            return;
        }
        const barkodField = vitrinSearchFields.find((f) => f.id === 'Barkod');
        if (barkodField) {
            setActiveSearchType(barkodField);
        }
        focusSicakSatisGlobalSearch(focusSearchInput);
        toast(
            t(
                'sicak_satis.vitrin.barcode_keyboard_hint',
                'Barkod veya ürün kodunu yazıp Enter tuşuna basın.'
            )
        );
    }, [searchText, handleBarcodeLookup, vitrinSearchFields, setActiveSearchType, focusSearchInput, t]);

    // Reyon modu client-side filtreleme (GlobalSearch aktif veri türüne duyarlı, Türkçe toleranslı)
    const normalizedSearch = useMemo(() => normalizeTurkishSearch(searchText), [searchText]);

    const matchesCommonFilters = useCallback(
        (u: SicakSatisVitrinUrunDto) => {
            if (selectedGrupId && u.urunGrubuId !== selectedGrupId) return false;
            if (selectedMarkaId && u.markaId !== selectedMarkaId) return false;
            if (sadeceStoktakiler && u.urunTuru !== 2 && Number(u.toplamSatilabilirStok || 0) <= 0) {
                return false;
            }
            if (normalizedSearch) {
                let targetText = '';
                switch (activeSearchTypeId) {
                    case 'Ad':
                        targetText = u.ad;
                        break;
                    case 'Kod':
                        targetText = u.kod;
                        break;
                    case 'Barkod':
                        targetText = u.barkod || '';
                        break;
                    case 'UreticiKodu':
                        targetText = u.ureticiKodu || '';
                        break;
                    case 'Marka':
                        targetText = u.markaAdi || '';
                        break;
                    case 'Grup':
                        targetText = u.urunGrubuAdi || '';
                        break;
                    default:
                        targetText = `${u.ad} ${u.kod} ${u.ureticiKodu || ''} ${u.barkod || ''} ${u.markaAdi || ''} ${u.urunGrubuAdi || ''} ${u.reyonAdi || ''}`;
                        break;
                }
                if (!normalizeTurkishSearch(targetText).includes(normalizedSearch)) return false;
            }
            return true;
        },
        [selectedGrupId, selectedMarkaId, sadeceStoktakiler, normalizedSearch, activeSearchTypeId]
    );

    const scopedReyonlar = useMemo(() => {
        return reyonlar.filter((r) => {
            if (selectedKat !== 'all' && r.kat !== selectedKat) return false;
            if (selectedBolge !== 'all' && (r.bolge || '').trim() !== selectedBolge) return false;
            return true;
        });
    }, [reyonlar, selectedKat, selectedBolge]);

    const filteredReyonSections = useMemo(() => {
        const countMap = new Map<number, number>();
        let total = 0;

        const sections = scopedReyonlar.map((reyon, idx) => {
            const filteredItems = reyon.urunler.filter((u) => {
                if (!matchesCommonFilters(u)) return false;
                if (selectedReyonId === reyon.id && selectedDetayId !== 'all') {
                    return u.reyonDetayId === selectedDetayId;
                }
                return true;
            });

            countMap.set(reyon.id, filteredItems.length);
            total += filteredItems.length;

            return {
                reyon,
                orderIndex: idx + 1,
                items: filteredItems
            };
        });

        const visibleSections =
            selectedReyonId === 'all'
                ? sections.filter((s) => s.items.length > 0)
                : sections.filter((s) => s.reyon.id === selectedReyonId);

        return { countMap, total, visibleSections };
    }, [scopedReyonlar, matchesCommonFilters, selectedReyonId, selectedDetayId]);

    // Kaydet (Taslak Teklif)
    const handleSaveDraft = useCallback(async () => {
        const validationErrors = validateSicakSatisSepet(draft.kalemler, t);
        const firstError = Object.values(validationErrors)[0];
        if (firstError) {
            toast.error(firstError);
            return;
        }

        setIsSaving(true);
        try {
            const payload = buildSicakSatisDraftPayload(draft, sepetOzeti, selectedDepoId, initialData);
            let savedId = initialData?.id;

            if (isEditMode && savedId) {
                await satisBelgeleriService.updateTeklif(savedId, { id: savedId, ...payload });
                toast.success(
                    t('sicak_satis.vitrin.quote_updated_toast', 'Teklif sepeti güncellendi.')
                );
            } else {
                const created = await satisBelgeleriService.teklifOlustur(payload);
                savedId = created?.id;
                toast.success(
                    t('sicak_satis.vitrin.quote_saved_toast', 'Teklif taslağı kaydedildi.')
                );
            }

            isDirtyRef.current = false;
            onDirtyChange?.(false);
            setCartOpen(false);
            onSuccess?.(savedId);
        } catch (err: any) {
            toast.error(
                err?.response?.data?.mesaj ||
                    err?.response?.data?.message ||
                    err?.response?.data?.Message ||
                    t('sicak_satis.vitrin.quote_save_error', 'Teklif kaydedilirken bir hata oluştu.')
            );
        } finally {
            setIsSaving(false);
        }
    }, [draft, sepetOzeti, selectedDepoId, initialData, isEditMode, onDirtyChange, onSuccess, t]);

    // Üst ActionMenu aksiyonları (rozet / etiket yok)
    const extraDropdownActions: ActionMenuItem[] = useMemo(
        () => [
            {
                id: 'open-cart',
                label: t('sicak_satis.vitrin.open_cart', 'Sepeti Gör'),
                icon: <ShoppingCart size={15} />,
                onClick: () => setCartOpen(true)
            },
            {
                id: 'refresh-vitrin',
                label: t('sicak_satis.vitrin.refresh', 'Vitrini Yenile'),
                icon: <RefreshCw size={15} />,
                onClick: () => {
                    loadReyonVitrini(selectedDepoId);
                    if (modePref.value === 'katalog') {
                        loadKatalog();
                    }
                }
            },
            {
                id: 'clear-filters',
                label: t('sicak_satis.vitrin.clear_filters', 'Filtreleri Temizle'),
                icon: <RotateCcw size={15} />,
                hidden: activeFilterCount === 0 && !searchText.trim(),
                onClick: () => {
                    clearSearch();
                    setDebouncedSearch('');
                    handleResetFilters();
                }
            }
        ],
        [
            t,
            loadReyonVitrini,
            selectedDepoId,
            modePref.value,
            loadKatalog,
            activeFilterCount,
            searchText,
            clearSearch,
            handleResetFilters
        ]
    );

    const totalPages = useMemo(
        () => Math.max(1, Math.ceil((katalogTotal ?? 0) / KATALOG_SAYFA_BOYUTU)),
        [katalogTotal]
    );

    const pageTitle = isEditMode
        ? draft.belgeNo
            ? `${draft.belgeNo} — ${t('sicak_satis.wizard_page_title', 'Sıcak Satış & Teklif')}`
            : t('sicak_satis.wizard_edit_title', 'Sıcak Satış Teklifi')
        : t('sicak_satis.wizard_page_title', 'Sıcak Satış & Teklif');

    const recordBreadcrumbTitle = isEditMode
        ? draft.belgeNo || initialData?.cariUnvan || t('sicak_satis.wizard_edit_title', 'Sıcak Satış Teklifi')
        : t('sicak_satis.new_quote_btn', 'Yeni Sıcak Satış Teklifi');

    const pageSubtitle = t(
        'sicak_satis.vitrin.page_subtitle',
        'Mağaza reyon sırasıyla veya tüm katalogdan ürünleri inceleyin, beğendiklerinizi sepete ekleyin.'
    );

    const renderSkeletonGrid = () => (
        <div className="ssv-product-grid" aria-busy="true">
            {Array.from({ length: SKELETON_CARD_COUNT }).map((_, i) => (
                <div key={i} className="ssv-skeleton-card">
                    <div className="ssv-skeleton-media" />
                    <div className="ssv-skeleton-body">
                        <div className="ssv-skeleton-line is-short" />
                        <div className="ssv-skeleton-line is-long" />
                        <div className="ssv-skeleton-line is-medium" />
                        <div className="ssv-skeleton-btn" />
                    </div>
                </div>
            ))}
        </div>
    );

    const renderReyonContent = () => {
        if (isReyonLoading) {
            return renderSkeletonGrid();
        }

        if (reyonError) {
            return (
                <div className="ssv-empty-state">
                    <span className="ssv-empty-icon is-danger" aria-hidden="true">
                        <PackageOpen size={36} strokeWidth={1.5} />
                    </span>
                    <h3 className="ssv-empty-title">
                        {t('sicak_satis.vitrin.load_error_title', 'Vitrin yüklenemedi')}
                    </h3>
                    <p className="ssv-empty-desc">{reyonError}</p>
                    <BaseButton
                        variant="primary"
                        icon={<RefreshCw size={15} />}
                        text={t('sicak_satis.vitrin.retry', 'Tekrar Dene')}
                        onClick={() => loadReyonVitrini(selectedDepoId)}
                    />
                </div>
            );
        }

        if (reyonlar.length === 0 || toplamReyonUrunSayisi === 0) {
            return (
                <div className="ssv-empty-state">
                    <span className="ssv-empty-icon" aria-hidden="true">
                        <Layers size={36} strokeWidth={1.5} />
                    </span>
                    <h3 className="ssv-empty-title">
                        {t('sicak_satis.vitrin.no_reyon_products_title', 'Bu mağazada reyon ürünü henüz yok')}
                    </h3>
                    <p className="ssv-empty-desc">
                        {t(
                            'sicak_satis.vitrin.no_reyon_products_desc',
                            'Depo ve Şube kartından mağaza reyonlarına ürün atayabilir veya hemen tüm katalogdan seçim yapabilirsiniz.'
                        )}
                    </p>
                    <BaseButton
                        variant="primary"
                        icon={<LayoutGrid size={15} />}
                        text={t('sicak_satis.vitrin.switch_to_catalog', 'Tüm Kataloğu Göster')}
                        onClick={() => handleModeChange('katalog')}
                    />
                </div>
            );
        }

        return (
            <div className="ssv-reyon-content">
                <SicakSatisReyonNavigator
                    reyonlar={reyonlar}
                    filteredCountByReyonId={filteredReyonSections.countMap}
                    selectedKat={selectedKat}
                    onSelectKat={(kat) => {
                        setSelectedKat(kat);
                        setSelectedBolge('all');
                        setSelectedReyonId('all');
                        setSelectedDetayId('all');
                    }}
                    selectedBolge={selectedBolge}
                    onSelectBolge={(bolge) => {
                        setSelectedBolge(bolge);
                        setSelectedReyonId('all');
                        setSelectedDetayId('all');
                    }}
                    selectedReyonId={selectedReyonId}
                    onSelectReyon={(rId) => {
                        setSelectedReyonId(rId);
                        setSelectedDetayId('all');
                    }}
                    selectedDetayId={selectedDetayId}
                    onSelectDetay={setSelectedDetayId}
                    totalVisibleProducts={filteredReyonSections.total}
                />

                {filteredReyonSections.visibleSections.length === 0 ||
                filteredReyonSections.visibleSections.every((s) => s.items.length === 0) ? (
                    <div className="ssv-empty-state">
                        <span className="ssv-empty-icon" aria-hidden="true">
                            <Search size={34} strokeWidth={1.5} />
                        </span>
                        <h3 className="ssv-empty-title">
                            {t('sicak_satis.vitrin.no_match_in_reyons', 'Reyonlarda eşleşen ürün bulunamadı')}
                        </h3>
                        <p className="ssv-empty-desc">
                            {t(
                                'sicak_satis.vitrin.no_match_in_reyons_desc',
                                'Arama veya filtrelerinizi değiştirebilir ya da aynı kriterlerle tüm katalogda arayabilirsiniz.'
                            )}
                        </p>
                        <div className="ssv-empty-actions">
                            <BaseButton
                                variant="primary"
                                icon={<LayoutGrid size={15} />}
                                text={t('sicak_satis.vitrin.search_in_all_catalog', 'Tüm Katalogda Ara')}
                                onClick={() => handleModeChange('katalog')}
                            />
                            <BaseButton
                                variant="outline"
                                icon={<RotateCcw size={15} />}
                                text={t('sicak_satis.vitrin.clear_filters', 'Filtreleri Temizle')}
                                onClick={() => {
                                    clearSearch();
                                    setDebouncedSearch('');
                                    handleResetFilters();
                                }}
                            />
                        </div>
                    </div>
                ) : (
                    <div className="ssv-reyon-sections">
                        {filteredReyonSections.visibleSections.map(({ reyon, orderIndex, items }) => {
                            const metaParts = [
                                reyon.kat !== null && reyon.kat !== undefined
                                    ? formatKatLabel(reyon.kat, t)
                                    : '',
                                reyon.konumAdi || '',
                                reyon.bolge || '',
                                reyon.rafKati && reyon.rafKati > 0
                                    ? t('sicak_satis.vitrin.shelf_level', '{{kat}}. Raf', {
                                          kat: reyon.rafKati
                                      })
                                    : ''
                            ].filter(Boolean);

                            const capacityText = reyon.kapasite
                                ? `${items.length} / ${reyon.kapasite}`
                                : t('sicak_satis.vitrin.product_count', '{{count}} ürün', {
                                      count: items.length
                                  });

                            return (
                                <section key={reyon.id} className="ssv-reyon-section">
                                    <div className="ssv-reyon-section-head">
                                        <div className="ssv-reyon-section-left">
                                            <span className="ssv-reyon-index">
                                                {String(orderIndex).padStart(2, '0')}
                                            </span>
                                            <div className="ssv-reyon-title-wrap">
                                                <h2 className="ssv-reyon-title">{reyon.ad}</h2>
                                                {metaParts.length > 0 && (
                                                    <span className="ssv-reyon-meta">
                                                        {metaParts.join(' · ')}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <span className="ssv-reyon-count">{capacityText}</span>
                                    </div>

                                    <div className="ssv-product-grid">
                                        {items.map((urun, uIdx) => (
                                            <SicakSatisUrunCard
                                                key={urun.reyonUrunId ?? `${reyon.id}-${urun.urunId}-${uIdx}`}
                                                urun={urun}
                                                cartQty={cartQtyMap.get(urun.urunId) || 0}
                                                displayOrderNumber={uIdx + 1}
                                                showReyonTag={Boolean(urun.reyonDetayAdi)}
                                                hasSelectedStore={Boolean(selectedDepoId)}
                                                onAdd={(u) => handleAddToCart(u, false)}
                                                onIncrement={handleIncrementItem}
                                                onDecrement={handleDecrementItem}
                                            />
                                        ))}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    };

    const renderKatalogContent = () => {
        if (isKatalogLoading && katalogItems.length === 0) {
            return renderSkeletonGrid();
        }

        if (!isKatalogLoading && katalogItems.length === 0) {
            return (
                <div className="ssv-empty-state">
                    <span className="ssv-empty-icon" aria-hidden="true">
                        <Search size={34} strokeWidth={1.5} />
                    </span>
                    <h3 className="ssv-empty-title">
                        {t('sicak_satis.vitrin.no_catalog_match', 'Katalogda eşleşen ürün bulunamadı')}
                    </h3>
                    <p className="ssv-empty-desc">
                        {t(
                            'sicak_satis.vitrin.no_catalog_match_desc',
                            'Farklı bir arama kelimesi deneyin veya aktif filtreleri temizleyin.'
                        )}
                    </p>
                    {(activeFilterCount > 0 || searchText.trim()) && (
                        <BaseButton
                            variant="outline"
                            icon={<RotateCcw size={15} />}
                            text={t('sicak_satis.vitrin.clear_filters', 'Filtreleri Temizle')}
                            onClick={() => {
                                clearSearch();
                                setDebouncedSearch('');
                                handleResetFilters();
                            }}
                        />
                    )}
                </div>
            );
        }

        return (
            <div className={`ssv-catalog-content ${isKatalogLoading ? 'is-refreshing' : ''}`}>
                <div className="ssv-catalog-statusbar">
                    <span className="ssv-catalog-count">
                        {t('sicak_satis.vitrin.catalog_total_found', 'Toplam {{count}} ürün listeleniyor', {
                            count: katalogTotal ?? katalogItems.length
                        })}
                    </span>
                </div>

                <div className="ssv-product-grid">
                    {katalogItems.map((urun) => (
                        <SicakSatisUrunCard
                            key={urun.urunId}
                            urun={urun}
                            cartQty={cartQtyMap.get(urun.urunId) || 0}
                            showReyonTag={urun.teshirdeMi}
                            hasSelectedStore={Boolean(selectedDepoId)}
                            onAdd={(u) => handleAddToCart(u, false)}
                            onIncrement={handleIncrementItem}
                            onDecrement={handleDecrementItem}
                        />
                    ))}
                </div>

                {totalPages > 1 && (
                    <div className="ssv-pagination">
                        <BaseButton
                            variant="outline"
                            className="ssv-page-btn"
                            icon={<ChevronLeft size={16} />}
                            text={t('sicak_satis.vitrin.prev_page', 'Önceki')}
                            disabled={katalogSayfa <= 1 || isKatalogLoading}
                            onClick={() => setKatalogSayfa((p) => Math.max(1, p - 1))}
                        />
                        <span className="ssv-page-info ssv-tabular">
                            {t('sicak_satis.vitrin.page_of', 'Sayfa {{page}} / {{total}}', {
                                page: katalogSayfa,
                                total: totalPages
                            })}
                        </span>
                        <BaseButton
                            variant="outline"
                            className="ssv-page-btn"
                            icon={<ChevronRight size={16} />}
                            iconPosition="right"
                            text={t('sicak_satis.vitrin.next_page', 'Sonraki')}
                            disabled={katalogSayfa >= totalPages || isKatalogLoading}
                            onClick={() => setKatalogSayfa((p) => Math.min(totalPages, p + 1))}
                        />
                    </div>
                )}
            </div>
        );
    };

    return (
        <>
            <BaseWizardPage
                id="sicakSatisTeklifWizardPage"
                className="ssv-wizard-page ssv-single-step"
                title={pageTitle}
                recordTitle={recordBreadcrumbTitle}
                subtitle={pageSubtitle}
                icon={<Store size={20} />}
                showBackButton={true}
                onClose={onCancel}
                onFinish={handleSaveDraft}
                finishText={t('kaydet', 'Kaydet')}
                isFinishing={isSaving}
                stickyFooter={true}
                showFooterInTabMode={true}
                hideCancelButton={true}
                hidePrevOnFirstStep={true}
                allowFreeNavigation={true}
                extraDropdownActions={extraDropdownActions}
                footerSummary={
                    <SicakSatisSepetFooterBar
                        ozet={sepetOzeti}
                        currencySymbol={currencySymbol}
                        onOpenCart={() => setCartOpen(true)}
                    />
                }
            >
                <WizardStep
                    id="step-vitrin-sepet"
                    title={t('sicak_satis.vitrin.step_title', 'Ürün Vitrini')}
                    icon={<Store size={15} />}
                >
                    <div className="ssv-page-shell">
                        <SicakSatisVitrinToolbar
                            magazalar={magazalar}
                            selectedDepoId={selectedDepoId}
                            onSelectDepo={handleSelectDepo}
                            mode={modePref.value}
                            onModeChange={handleModeChange}
                            reyonUrunSayisi={toplamReyonUrunSayisi}
                            katalogToplamSayisi={katalogTotal}
                            isBarcodeLookingUp={isBarcodeLookingUp}
                            onOpenBarcodeScanner={handleOpenBarcodeAction}
                            gruplar={gruplar}
                            markalar={markalar}
                            selectedGrupId={selectedGrupId}
                            onSelectGrup={(val) => {
                                setSelectedGrupId(val);
                                setKatalogSayfa(1);
                            }}
                            selectedMarkaId={selectedMarkaId}
                            onSelectMarka={(val) => {
                                setSelectedMarkaId(val);
                                setKatalogSayfa(1);
                            }}
                            sadeceStoktakiler={sadeceStoktakiler}
                            onToggleSadeceStoktakiler={(val) => {
                                setSadeceStoktakiler(val);
                                setKatalogSayfa(1);
                            }}
                            sadeceTeshir={sadeceTeshir}
                            onToggleSadeceTeshir={(val) => {
                                setSadeceTeshir(val);
                                setKatalogSayfa(1);
                            }}
                            siralama={siralama}
                            onSiralamaChange={(val) => {
                                setSiralama(val);
                                setKatalogSayfa(1);
                            }}
                            filtersOpen={filtersOpen}
                            onToggleFiltersOpen={() => setFiltersOpen((prev) => !prev)}
                            onResetFilters={handleResetFilters}
                            activeFilterCount={activeFilterCount}
                            cartTotalQty={sepetOzeti.toplamAdet}
                            onOpenCart={() => setCartOpen(true)}
                        />

                        {modePref.value === 'reyon' ? renderReyonContent() : renderKatalogContent()}
                    </div>
                </WizardStep>
            </BaseWizardPage>

            <SicakSatisSepetDrawer
                isOpen={cartOpen}
                onClose={() => setCartOpen(false)}
                kalemler={draft.kalemler}
                ozet={sepetOzeti}
                currencySymbol={currencySymbol}
                isSaving={isSaving}
                onUpdateQty={handleUpdateItemQty}
                onRemoveItem={handleRemoveItem}
                onClearCart={handleClearCart}
                onSave={handleSaveDraft}
            />

            <BarcodeScannerModal
                isOpen={barcodeModalOpen}
                onClose={() => setBarcodeModalOpen(false)}
                onScan={(decodedText) => {
                    setBarcodeModalOpen(false);
                    if (decodedText) {
                        handleBarcodeLookup(decodedText, true);
                    }
                }}
            />
        </>
    );
};

const SicakSatisTeklifForm: React.FC<SicakSatisTeklifFormProps> = (props) => (
    <PagePreferenceProvider sayfaKodu={PAGE_PREF_CODE}>
        <SicakSatisTeklifFormInner {...props} />
    </PagePreferenceProvider>
);

export default SicakSatisTeklifForm;
