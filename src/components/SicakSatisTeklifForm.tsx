/**
 * Webakus ERP - Sıcak Satış & Pazarlık (Teklif) Sihirbazı Bileşeni (SicakSatisTeklifForm.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Geliştirilmiş BaseWizardPage (stickyFooter, allowFreeNavigation, stepBanner, footerSummary,
 *   footerExtraActions, düzenleme modunda Tab görünümü) ile 2 adımlı yüksek hızlı sıcak satış deneyimi sunmak:
 *   1. Adım: Ürünler, Pazarlık & Ödeme (2 sütunlu kokpit: sol tarafta alternatif seçenekler, canlı arama/kamera barkod,
 *            sepet; sağda sabit POS/taksit simülatörü, kampanya ve düz hesap pazarlık paneli)
 *   2. Adım: Müşteri, Teslimat & Onay (Kayıtlı cari + Hızlı Yeni Müşteri modalı + misafir teklif esnekliği,
 *            AdresInput, "Fatura teslimatla aynı" anahtarı, seçenek özeti ve Yazdır/PDF önizleme)
 * - Stepper altında kompakt açılır/kapanır Teklif & Geçerlilik Bilgisi şeridi (DateRangeInput + ParaBirimiSelector)
 * - Sabit footer üzerinde kamuflajlı Kârlılık & Canlı Özet Barı + son adımda "Kaydet" ve "Siparişe Dönüştür" aksiyonları
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, UserCheck, CheckCircle2 } from 'lucide-react';
import {
    BaseWizardPage,
    WizardStep,
    BaseButton,
    UrunSeciciModal,
    BasePopup
} from '@akalin/ui';
import { CariSeciciList as CariSeciciModal } from '@akalin/customer_module';
import { getCurrencySymbol } from '../utils/currencyUtils';
import { useHeaderCollapsible } from '../hooks/useHeaderCollapsible';
import {
    useSicakSatisTeklifAutoFocus,
    focusSicakSatisCariField
} from '../hooks/useSicakSatisTeklifAutoFocus';
import { useSicakSatisTeklifActionMenu } from '../hooks/useSicakSatisTeklifActionMenu';

import { satisBelgeleriService } from '../services/SatisBelgeleriService';
import { SicakSatisBaglamDto, SicakSatisUrunMaliyetDto } from '../dtos/SatisBelgeleriDto';
import {
    SicakSatisTeklifFormData,
    SicakSatisTeklifSecenegiState,
    SicakSatisSepetKalemi,
    getSicakSatisTeklifDefaultValues,
    createEmptyTeklifSecenegi,
    createEmptyAdresValue,
    formatAdresValueToText
} from '../defaults/sicakSatisTeklifDefaultValue';
import {
    validateSicakSatisTeklifStep1,
    validateSicakSatisTeklifStep2ForQuote,
    validateSicakSatisTeklifForm,
    validateHedefNetTutar
} from '../validators/sicakSatisTeklifValidation';

import SicakSatisBelgeBanner from './SicakSatisBelgeBanner';
import SicakSatisUrunSecimStep from './SicakSatisUrunSecimStep';
import SicakSatisTuketiciStep from './SicakSatisTuketiciStep';
import SicakSatisKarlilikBar from './SicakSatisKarlilikBar';
import SicakSatisSecenekKarsilastirmaModal from './SicakSatisSecenekKarsilastirmaModal';
import SicakSatisTeklifYazdirModal from './SicakSatisTeklifYazdirModal';
import SicakSatisHizliCariModal from './SicakSatisHizliCariModal';
import SiparisKampanyaAnalizModal from './SiparisKampanyaAnalizModal';

import {
    kampanyalarService,
    paketVeSetService,
    type SiparisKampanyaAnalizSonucuDto,
    type KampanyaDegerlendirmeSonucuDto,
    type IPaketVeSetListItem
} from '@akalin/product_module';

export interface SicakSatisTeklifFormProps {
    initialData?: any;
    onSuccess?: (returnedId?: any) => void;
    onCancel?: () => void;
    onDirtyChange?: (isDirty: boolean) => void;
    headerCollapsible?: boolean;
    defaultHeaderCollapsed?: boolean;
}

const SicakSatisTeklifForm: React.FC<SicakSatisTeklifFormProps> = ({
    initialData,
    onSuccess,
    onCancel,
    onDirtyChange,
    headerCollapsible = true,
    defaultHeaderCollapsed = false
}) => {
    const { t } = useTranslation();
    const isEditMode = Boolean(initialData?.id);

    // Üst başlık alanının gizlenebilme özelliğini yönet
    useHeaderCollapsible(headerCollapsible, defaultHeaderCollapsed);

    const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
    const [isDocMetaExpanded, setIsDocMetaExpanded] = useState<boolean>(false);

    const [loading, setLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isConvertingOrder, setIsConvertingOrder] = useState(false);

    // Sıcak Satış Bağlamı (Belge Ayarı, Kârlılık Eşikleri, POS Cihazları)
    const [baglam, setBaglam] = useState<SicakSatisBaglamDto>({
        otomatikNumaraVerilsinMi: true,
        varsayilanGecerlilikGunu: 7,
        kritikKarOrani: 5,
        hedefKarOrani: 15,
        yuksekKarOrani: 25,
        posCihazlari: []
    });

    // Form & Teklif Seçenekleri State'i
    const initialDefaults = useMemo(
        () => getSicakSatisTeklifDefaultValues(initialData, baglam.varsayilanGecerlilikGunu),
        [initialData, baglam.varsayilanGecerlilikGunu]
    );

    const [formData, setFormData] = useState<SicakSatisTeklifFormData>(initialDefaults.formData);
    const [secenekler, setSecenekler] = useState<SicakSatisTeklifSecenegiState[]>(initialDefaults.secenekler);
    const [activeSecenekId, setActiveSecenekId] = useState<string>(
        initialDefaults.secenekler[0]?.id || ''
    );
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Hızlı Barkod / Canlı Ürün Arama
    const [quickSearchText, setQuickSearchText] = useState('');
    const [isSearchingProduct, setIsSearchingProduct] = useState(false);

    // Modallar
    const [cariModalOpen, setCariModalOpen] = useState(false);
    const [quickCariModalOpen, setQuickCariModalOpen] = useState(false);
    const [urunModalOpen, setUrunModalOpen] = useState(false);
    const [paketModalOpen, setPaketModalOpen] = useState(false);
    const [paketListesi, setPaketListesi] = useState<IPaketVeSetListItem[]>([]);
    const [isPaketLoading, setIsPaketLoading] = useState(false);
    const [compareModalOpen, setCompareModalOpen] = useState(false);
    const [printModalOpen, setPrintModalOpen] = useState(false);

    // Kampanya Analizi State
    const [kampanyaModalOpen, setKampanyaModalOpen] = useState(false);
    const [kampanyaAnalizSonucu, setKampanyaAnalizSonucu] = useState<SiparisKampanyaAnalizSonucuDto | null>(null);

    // Aktif Teklif Seçeneği
    const activeSecenek = useMemo(() => {
        return secenekler.find((s) => s.id === activeSecenekId) || secenekler[0];
    }, [secenekler, activeSecenekId]);

    const currencySymbol = useMemo(() => getCurrencySymbol(formData.paraBirimi), [formData.paraBirimi]);

    // Adım bazlı otomatik odaklanma
    useSicakSatisTeklifAutoFocus({
        activeStepIndex,
        activeOptionTabId: activeSecenek?.id,
        hasSelectedCari: Boolean(formData.cariId)
    });

    // 1. Sıcak Satış Bağlamını Yükle
    useEffect(() => {
        let mounted = true;
        satisBelgeleriService
            .getSicakSatisBaglami()
            .then((res) => {
                if (!mounted || !res) return;
                setBaglam(res);

                if (!initialData?.id && res.posCihazlari && res.posCihazlari.length > 0) {
                    const defaultPos = res.posCihazlari[0];
                    const defaultTaksit = defaultPos.taksitler?.[0];
                    setSecenekler((prev) =>
                        prev.map((sec, idx) =>
                            idx === 0 && !sec.secilenPosCihazId
                                ? {
                                      ...sec,
                                      secilenPosCihazId: defaultPos.posCihazId,
                                      secilenPosCihazAdi: defaultPos.posCihazAdi,
                                      secilenTaksitSayisi: defaultTaksit?.taksitSayisi || 1,
                                      musteriVadeFarkiOrani: defaultTaksit?.musteriVadeFarkiOrani || 0,
                                      bankaKesintiOrani: defaultTaksit?.bankaKesintiOrani || 0,
                                      vadeFarkiniMusteriyeYansit:
                                          Number(defaultTaksit?.musteriVadeFarkiOrani || 0) > 0
                                  }
                                : sec
                        )
                    );
                }
            })
            .catch((err) => {
                console.error('Sıcak satış bağlamı yüklenemedi:', err);
            });
        return () => {
            mounted = false;
        };
    }, [initialData?.id]);

    // 2. Düzenleme modunda mevcut kalemlerin güncel stok/maliyet/BSH bilgilerini zenginleştir
    useEffect(() => {
        if (!initialData?.id) return;
        const allProductIds = Array.from(
            new Set(
                secenekler
                    .flatMap((s) => s.kalemler.map((k) => k.urunVeHizmetKartiId))
                    .filter((pid) => pid > 0)
            )
        );
        if (allProductIds.length === 0) return;

        satisBelgeleriService
            .urunMaliyetAnaliz(
                allProductIds,
                formData.tarih,
                formData.cariId ? Number(formData.cariId) : null
            )
            .then((analizList) => {
                if (!analizList || analizList.length === 0) return;
                const map = new Map<number, SicakSatisUrunMaliyetDto>();
                analizList.forEach((item) => map.set(item.urunId, item));

                setSecenekler((prev) =>
                    prev.map((sec) => ({
                        ...sec,
                        kalemler: sec.kalemler.map((k) => {
                            const info = map.get(k.urunVeHizmetKartiId);
                            if (!info) return k;
                            return {
                                ...k,
                                birimAlisMaliyeti:
                                    k.birimAlisMaliyeti > 0
                                        ? k.birimAlisMaliyeti
                                        : info.birimAlisMaliyetiKdvHaric,
                                alisMaliyetKaynagi: info.alisMaliyetKaynagi,
                                birimBshFiyatFarki:
                                    k.birimBshFiyatFarki > 0
                                        ? k.birimBshFiyatFarki
                                        : info.birimBshFiyatFarki,
                                satilabilirStokMiktari: info.satilabilirStokMiktari,
                                toplamDepoMiktari: info.toplamDepoMiktari,
                                anaResimUrl: info.anaResimUrl
                            };
                        })
                    }))
                );
            })
            .catch(() => {});
    }, [initialData?.id]);

    // 3. Aktif Seçenek İçin Kampanya Analizi
    const fetchKampanyaAnalizi = useCallback(async () => {
        if (!activeSecenek || activeSecenek.kalemler.length === 0) {
            setKampanyaAnalizSonucu(null);
            return;
        }

        const gecerliKalemler = activeSecenek.kalemler.map((k) => {
            const kdvHaricListe = k.kdvOrani > 0 ? k.listeFiyati / (1 + k.kdvOrani / 100) : k.listeFiyati;
            return {
                urunVeHizmetKartiId: k.urunVeHizmetKartiId,
                miktar: k.miktar,
                listeFiyati: k.listeFiyati,
                kdvHaricFiyat: Number(kdvHaricListe.toFixed(2)),
                kdvOrani: k.kdvOrani
            };
        });

        try {
            const res = await kampanyalarService.siparisKampanyaAnalizi({
                cariId: formData.cariId ? Number(formData.cariId) : undefined,
                tarih: formData.tarih || new Date().toISOString(),
                kalemler: gecerliKalemler
            });
            setKampanyaAnalizSonucu(res);
        } catch (err) {
            console.error('Kampanya analizi alınamadı:', err);
        }
    }, [activeSecenek, formData.cariId, formData.tarih]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchKampanyaAnalizi();
        }, 450);
        return () => clearTimeout(timer);
    }, [fetchKampanyaAnalizi]);

    // Master alan güncelleme
    const handleMasterChange = useCallback(
        (field: string, value: any) => {
            setFormData((prev) => {
                const updated = { ...prev, [field]: value };
                if (field === 'cariMetni') {
                    updated.cariId = '';
                }
                return updated;
            });
            if (onDirtyChange) onDirtyChange(true);
            setErrors((prev) => {
                if (!prev[field]) return prev;
                const copy = { ...prev };
                delete copy[field];
                return copy;
            });
        },
        [onDirtyChange]
    );

    // Cari nesnesini forma uygulayan ortak yardımcı (hem CariSecici hem Hızlı Cari için)
    const applyCariToForm = useCallback(
        (cari: any) => {
            if (!cari) return;
            const cariTamIsim =
                cari.tipi === 1
                    ? cari.unvan
                    : [cari.ad, cari.ortaIsim, cari.soyad].filter(Boolean).join(' ');

            setFormData((prev) => {
                const isCorporate = cari.tipi === 1;
                const next: SicakSatisTeklifFormData = {
                    ...prev,
                    cariId: String(cari.id),
                    cariMetni: cariTamIsim,
                    faturaUnvan: cariTamIsim,
                    teslimAlacakKisi: cariTamIsim,
                    vergiDairesi: cari.vergiDairesi || '',
                    vergiNo: cari.vergiNo || cari.tcKimlikNo || '',
                    nakliyeTelefon: cari.varsayilanAdresTelefon || cari.telefon || prev.nakliyeTelefon || '',
                    faturaTeslimatAyni: !isCorporate && !cari.vergiDairesi
                };

                if (cari.adresler && cari.adresler.length > 0) {
                    const faturaAdresleri = cari.adresler.filter((a: any) => a.tipi === 1 || a.tipi === 3);
                    const nakliyeAdresleri = cari.adresler.filter((a: any) => a.tipi === 2 || a.tipi === 3);
                    const varsayilanFatura =
                        faturaAdresleri.find((a: any) => a.varsayilanMi) ||
                        faturaAdresleri[0] ||
                        cari.adresler[0];
                    const varsayilanNakliye =
                        nakliyeAdresleri.find((a: any) => a.varsayilanMi) ||
                        nakliyeAdresleri[0] ||
                        cari.adresler[0];

                    const faturaMetni = varsayilanFatura
                        ? varsayilanFatura.formattedAdres || varsayilanFatura.acikAdres || ''
                        : '';
                    const nakliyeMetni = varsayilanNakliye
                        ? varsayilanNakliye.formattedAdres || varsayilanNakliye.acikAdres || ''
                        : '';

                    next.faturaAdresMetni = faturaMetni;
                    next.faturaAdres = {
                        ilId: varsayilanFatura?.ilId ?? null,
                        ilceId: varsayilanFatura?.ilceId ?? null,
                        ilAdi: varsayilanFatura?.ilAdi ?? null,
                        ilceAdi: varsayilanFatura?.ilceAdi ?? null,
                        acikAdres: varsayilanFatura?.acikAdres || faturaMetni
                    };
                    next.sevkAdresMetni = nakliyeMetni;
                    next.sevkAdres = {
                        ilId: varsayilanNakliye?.ilId ?? null,
                        ilceId: varsayilanNakliye?.ilceId ?? null,
                        ilAdi: varsayilanNakliye?.ilAdi ?? null,
                        ilceAdi: varsayilanNakliye?.ilceAdi ?? null,
                        acikAdres: varsayilanNakliye?.acikAdres || nakliyeMetni
                    };
                }
                return next;
            });

            setErrors((prev) => {
                const copy = { ...prev };
                delete copy.cariId;
                delete copy.teslimAlacakKisi;
                return copy;
            });
            if (onDirtyChange) onDirtyChange(true);
        },
        [onDirtyChange]
    );

    // Cari Seçimi (Modal'dan)
    const handleCariSelect = useCallback(
        async (selectedItem: any) => {
            try {
                setLoading(true);
                const res = await axios.get(`/api/Cari/${selectedItem.id}`);
                applyCariToForm(res.data);
                setCariModalOpen(false);
            } catch {
                toast.error(t('sicak_satis.customer_load_error', 'Cari detayları yüklenemedi.'));
            } finally {
                setLoading(false);
            }
        },
        [applyCariToForm, t]
    );

    // Adres Seçici / Rehberden Adres Uygulama
    const handleApplyAddressFromPicker = useCallback(
        (
            target: 'sevk' | 'fatura',
            text: string,
            meta?: {
                telefon?: string;
                unvan?: string;
                vergiDairesi?: string;
                vergiNo?: string;
                ilId?: number | null;
                ilceId?: number | null;
                ilAdi?: string | null;
                ilceAdi?: string | null;
            }
        ) => {
            const adresObj = {
                ...createEmptyAdresValue(text),
                ilId: meta?.ilId ?? null,
                ilceId: meta?.ilceId ?? null,
                ilAdi: meta?.ilAdi ?? null,
                ilceAdi: meta?.ilceAdi ?? null,
                acikAdres: text
            };

            if (target === 'sevk') {
                handleMasterChange('sevkAdres', adresObj);
                handleMasterChange('sevkAdresMetni', formatAdresValueToText(adresObj, text));
                if (meta?.telefon && !formData.nakliyeTelefon) {
                    handleMasterChange('nakliyeTelefon', meta.telefon);
                }
            } else {
                handleMasterChange('faturaTeslimatAyni', false);
                handleMasterChange('faturaAdres', adresObj);
                handleMasterChange('faturaAdresMetni', formatAdresValueToText(adresObj, text));
                if (meta?.unvan) handleMasterChange('faturaUnvan', meta.unvan);
                if (meta?.vergiDairesi) handleMasterChange('vergiDairesi', meta.vergiDairesi);
                if (meta?.vergiNo) handleMasterChange('vergiNo', meta.vergiNo);
            }
        },
        [handleMasterChange, formData.nakliyeTelefon]
    );

    // Aktif seçeneği güncelleme
    const updateActiveSecenek = useCallback(
        (updater: (sec: SicakSatisTeklifSecenegiState) => SicakSatisTeklifSecenegiState) => {
            setSecenekler((prev) =>
                prev.map((sec) => (sec.id === activeSecenek.id ? updater(sec) : sec))
            );
            if (onDirtyChange) onDirtyChange(true);
            setErrors((prev) => {
                if (!prev.kalemler) return prev;
                const copy = { ...prev };
                delete copy.kalemler;
                return copy;
            });
        },
        [activeSecenek?.id, onDirtyChange]
    );

    // Ödeme Türü ve POS/Taksit Kontrolleri
    const handleOdemeTuruChange = useCallback(
        (odemeTuru: number) => {
            updateActiveSecenek((sec) => {
                if (odemeTuru === 1) {
                    return {
                        ...sec,
                        odemeTuru: 1,
                        secilenTaksitSayisi: 1,
                        musteriVadeFarkiOrani: 0,
                        bankaKesintiOrani: 0,
                        vadeFarkiniMusteriyeYansit: false
                    };
                }
                if (odemeTuru === 3) {
                    return {
                        ...sec,
                        odemeTuru: 3,
                        secilenPosCihazId: null,
                        secilenPosCihazAdi: t('sicak_satis.payment_loan_short', 'Tüketici Kredisi'),
                        secilenTaksitSayisi: sec.secilenTaksitSayisi >= 6 ? sec.secilenTaksitSayisi : 12,
                        bankaKesintiOrani: 0
                    };
                }
                // odemeTuru === 2 (Kredi Kartı / POS)
                const defaultPos =
                    baglam.posCihazlari.find((p) => p.posCihazId === sec.secilenPosCihazId) ||
                    baglam.posCihazlari[0];
                const defaultTaksit =
                    defaultPos?.taksitler?.find((tk) => tk.taksitSayisi === sec.secilenTaksitSayisi) ||
                    defaultPos?.taksitler?.[0];

                const bankaOran = Number(defaultTaksit?.bankaKesintiOrani || 0);
                const musteriOran = sec.vadeFarkiniMusteriyeYansit
                    ? Number(defaultTaksit?.musteriVadeFarkiOrani || bankaOran)
                    : Number(defaultTaksit?.musteriVadeFarkiOrani || 0);

                return {
                    ...sec,
                    odemeTuru: 2,
                    secilenPosCihazId: defaultPos?.posCihazId || null,
                    secilenPosCihazAdi: defaultPos?.posCihazAdi || null,
                    secilenTaksitSayisi: defaultTaksit?.taksitSayisi || 1,
                    musteriVadeFarkiOrani: musteriOran,
                    bankaKesintiOrani: bankaOran
                };
            });
        },
        [updateActiveSecenek, baglam.posCihazlari, t]
    );

    const handlePosTaksitSelect = useCallback(
        (
            posCihazId: number | null,
            posCihazAdi: string | null,
            taksitSayisi: number,
            musteriVadeFarkiOrani: number,
            bankaKesintiOrani: number,
            vadeFarkiniMusteriyeYansit?: boolean
        ) => {
            updateActiveSecenek((sec) => ({
                ...sec,
                secilenPosCihazId: posCihazId,
                secilenPosCihazAdi: posCihazAdi,
                secilenTaksitSayisi: taksitSayisi,
                musteriVadeFarkiOrani,
                bankaKesintiOrani,
                vadeFarkiniMusteriyeYansit:
                    vadeFarkiniMusteriyeYansit !== undefined
                        ? vadeFarkiniMusteriyeYansit
                        : sec.vadeFarkiniMusteriyeYansit
            }));
        },
        [updateActiveSecenek]
    );

    const handleToggleVadeFarkiYansit = useCallback(
        (yansit: boolean) => {
            updateActiveSecenek((sec) => {
                if (!yansit) {
                    return {
                        ...sec,
                        vadeFarkiniMusteriyeYansit: false,
                        musteriVadeFarkiOrani: 0
                    };
                }
                const currentPos = baglam.posCihazlari.find(
                    (p) => p.posCihazId === sec.secilenPosCihazId
                );
                const currentTaksit = currentPos?.taksitler?.find(
                    (tk) => tk.taksitSayisi === sec.secilenTaksitSayisi
                );
                const suggestedRate =
                    Number(currentTaksit?.musteriVadeFarkiOrani || 0) > 0
                        ? Number(currentTaksit?.musteriVadeFarkiOrani || 0)
                        : Number(sec.bankaKesintiOrani || currentTaksit?.bankaKesintiOrani || 0);

                return {
                    ...sec,
                    vadeFarkiniMusteriyeYansit: true,
                    musteriVadeFarkiOrani: suggestedRate
                };
            });
        },
        [updateActiveSecenek, baglam.posCihazlari]
    );

    const handleMusteriVadeFarkiOranChange = useCallback(
        (oran: number) => {
            updateActiveSecenek((sec) => ({
                ...sec,
                musteriVadeFarkiOrani: oran,
                vadeFarkiniMusteriyeYansit: oran > 0 ? true : sec.vadeFarkiniMusteriyeYansit
            }));
        },
        [updateActiveSecenek]
    );

    // Sepete Ürün Ekleme
    const addProductsToActiveCart = useCallback(
        async (itemsToLoad: Array<{ urunId: number; miktar: number; fallbackPrice?: number }>) => {
            if (!itemsToLoad || itemsToLoad.length === 0) return;
            try {
                setIsSearchingProduct(true);
                const urunIds = itemsToLoad.map((i) => i.urunId);
                const maliyetBilgileri = await satisBelgeleriService.urunMaliyetAnaliz(
                    urunIds,
                    formData.tarih,
                    formData.cariId ? Number(formData.cariId) : null
                );

                if (!maliyetBilgileri || maliyetBilgileri.length === 0) {
                    toast.error(t('sicak_satis.product_not_found', 'Ürün bilgileri alınamadı.'));
                    return;
                }

                const miktarMap = new Map<number, number>();
                const fallbackPriceMap = new Map<number, number>();
                itemsToLoad.forEach((item) => {
                    miktarMap.set(item.urunId, (miktarMap.get(item.urunId) || 0) + item.miktar);
                    if (item.fallbackPrice && item.fallbackPrice > 0) {
                        fallbackPriceMap.set(item.urunId, item.fallbackPrice);
                    }
                });

                updateActiveSecenek((sec) => {
                    const mevcutKalemler = [...sec.kalemler];

                    maliyetBilgileri.forEach((info) => {
                        const eklenecekMiktar = miktarMap.get(info.urunId) || 1;
                        const fallbackFiyat = fallbackPriceMap.get(info.urunId) || 0;
                        const resolvedListeFiyati =
                            Number(info.listeSatisFiyatiKdvDahil || 0) || fallbackFiyat;
                        const existingIndex = mevcutKalemler.findIndex(
                            (k) => k.urunVeHizmetKartiId === info.urunId
                        );

                        if (existingIndex > -1) {
                            const existing = mevcutKalemler[existingIndex];
                            const yeniMiktar = existing.miktar + eklenecekMiktar;
                            const bazListeFiyati =
                                existing.listeFiyati > 0 ? existing.listeFiyati : resolvedListeFiyati;
                            const bazTeklifFiyati =
                                existing.teklifBirimFiyati > 0
                                    ? existing.teklifBirimFiyati
                                    : bazListeFiyati;
                            const yeniSatirToplam = Number((yeniMiktar * bazTeklifFiyati).toFixed(2));
                            const yeniIskontoTutari = Math.max(
                                0,
                                Number((yeniMiktar * bazListeFiyati - yeniSatirToplam).toFixed(2))
                            );
                            mevcutKalemler[existingIndex] = {
                                ...existing,
                                miktar: yeniMiktar,
                                listeFiyati: bazListeFiyati,
                                perakendeFiyat: bazListeFiyati,
                                teklifBirimFiyati: bazTeklifFiyati,
                                satirToplam: yeniSatirToplam,
                                iskontoTutari: yeniIskontoTutari,
                                birimAlisMaliyeti: info.birimAlisMaliyetiKdvHaric,
                                alisMaliyetKaynagi: info.alisMaliyetKaynagi,
                                birimBshFiyatFarki: info.birimBshFiyatFarki,
                                satilabilirStokMiktari: info.satilabilirStokMiktari,
                                toplamDepoMiktari: info.toplamDepoMiktari
                            };
                        } else {
                            const satirToplam = Number((eklenecekMiktar * resolvedListeFiyati).toFixed(2));
                            const yeniKalem: SicakSatisSepetKalemi = {
                                id: `kalem_${Date.now()}_${info.urunId}_${Math.random().toString(36).substring(2, 6)}`,
                                urunVeHizmetKartiId: info.urunId,
                                urunKodu: info.urunKodu,
                                urunAdi: info.urunAdi,
                                barkod: info.barkod,
                                birimAdi: info.birimAdi || t('common.unit_piece', 'Adet'),
                                miktar: eklenecekMiktar,
                                kdvOrani: Number(info.kdvOrani ?? 20),
                                listeFiyati: resolvedListeFiyati,
                                perakendeFiyat: resolvedListeFiyati,
                                teklifBirimFiyati: resolvedListeFiyati,
                                iskontoOrani: 0,
                                iskontoTutari: 0,
                                satirToplam,
                                birimAlisMaliyeti: Number(info.birimAlisMaliyetiKdvHaric || 0),
                                alisMaliyetKaynagi: info.alisMaliyetKaynagi,
                                birimBshFiyatFarki: Number(info.birimBshFiyatFarki || 0),
                                satilabilirStokMiktari: Number(info.satilabilirStokMiktari || 0),
                                toplamDepoMiktari: Number(info.toplamDepoMiktari || 0),
                                anaResimUrl: info.anaResimUrl
                            };
                            mevcutKalemler.push(yeniKalem);
                        }
                    });

                    return {
                        ...sec,
                        kalemler: mevcutKalemler
                    };
                });
            } catch (err) {
                console.error('Ürün sepete eklenirken hata:', err);
                toast.error(
                    t('sicak_satis.add_to_cart_error', 'Ürün sepete eklenirken bir hata oluştu.')
                );
            } finally {
                setIsSearchingProduct(false);
            }
        },
        [formData.tarih, formData.cariId, updateActiveSecenek, t]
    );

    // Canlı öneri dropdown'ından tek tıkla ekleme
    const handleAddSuggestionProduct = useCallback(
        async (product: { urunId: number; fallbackPrice?: number; ad?: string; kod?: string }) => {
            await addProductsToActiveCart([
                {
                    urunId: product.urunId,
                    miktar: 1,
                    fallbackPrice: product.fallbackPrice
                }
            ]);
            toast.success(
                t('sicak_satis.product_added_toast', '{{urun}} sepete eklendi.', {
                    urun: product.ad || product.kod || ''
                })
            );
        },
        [addProductsToActiveCart, t]
    );

    // Barkod veya Kod ile Hızlı Ürün Arama
    const handleQuickProductSearch = useCallback(
        async (overrideQuery?: string) => {
            const query = (overrideQuery !== undefined ? overrideQuery : quickSearchText).trim();
            if (!query) return;

            try {
                setIsSearchingProduct(true);
                const res = await axios.get('/api/UrunVeHizmetKartlari', {
                    params: { aramaKelimesi: query, sayfa: 1, sayfaBoyutu: 10 }
                });
                const list = Array.isArray(res.data)
                    ? res.data
                    : res.data?.items || res.data?.data || [];

                if (list.length === 1) {
                    const u = list[0];
                    const fallbackPrice = Number(u.satisFiyatiKdvDahil || u.satisFiyati || 0);
                    await addProductsToActiveCart([
                        {
                            urunId: u.id,
                            miktar: 1,
                            fallbackPrice: fallbackPrice > 0 ? fallbackPrice : undefined
                        }
                    ]);
                    setQuickSearchText('');
                    toast.success(
                        t('sicak_satis.product_added_toast', '{{urun}} sepete eklendi.', {
                            urun: u.ad || u.kod
                        })
                    );
                } else if (list.length > 1) {
                    const exact = list.find(
                        (u: any) =>
                            (u.barkod && u.barkod.toLowerCase() === query.toLowerCase()) ||
                            (u.kod && u.kod.toLowerCase() === query.toLowerCase())
                    );
                    if (exact) {
                        const fallbackPrice = Number(exact.satisFiyatiKdvDahil || exact.satisFiyati || 0);
                        await addProductsToActiveCart([
                            {
                                urunId: exact.id,
                                miktar: 1,
                                fallbackPrice: fallbackPrice > 0 ? fallbackPrice : undefined
                            }
                        ]);
                        setQuickSearchText('');
                        toast.success(
                            t('sicak_satis.product_added_toast', '{{urun}} sepete eklendi.', {
                                urun: exact.ad || exact.kod
                            })
                        );
                    } else {
                        setUrunModalOpen(true);
                    }
                } else {
                    setUrunModalOpen(true);
                }
            } catch {
                setUrunModalOpen(true);
            } finally {
                setIsSearchingProduct(false);
            }
        },
        [quickSearchText, addProductsToActiveCart, t]
    );

    // Paket / Set Rehberini Aç
    const handleOpenPaketModal = useCallback(async () => {
        setPaketModalOpen(true);
        try {
            setIsPaketLoading(true);
            const res = await paketVeSetService.getAll({ sayfa: 1, sayfaBoyutu: 100 });
            const items = Array.isArray(res) ? res : (res as any)?.items || (res as any)?.data || [];
            setPaketListesi(items.filter((p: IPaketVeSetListItem) => p.aktifMi && !p.silindiMi));
        } catch {
            toast.error(t('sicak_satis.package_load_error', 'Paket ve set listesi yüklenemedi.'));
        } finally {
            setIsPaketLoading(false);
        }
    }, [t]);

    // Seçilen Paket / Seti Sepete Yükle
    const handlePaketSelect = useCallback(
        async (paketItem: IPaketVeSetListItem) => {
            try {
                setIsPaketLoading(true);
                const detay = await paketVeSetService.getById(paketItem.id);
                const urunKalemleri = ((detay as any)?.kalemler || [])
                    .filter((k: any) => k.urunVeHizmetKartiId && Number(k.urunVeHizmetKartiId) > 0)
                    .map((k: any) => ({
                        urunId: Number(k.urunVeHizmetKartiId),
                        miktar: Number(k.miktar || 1)
                    }));

                if (urunKalemleri.length === 0) {
                    toast.error(
                        t(
                            'sicak_satis.package_empty_warning',
                            'Seçilen pakette doğrudan eklenecek tekil ürün bulunamadı.'
                        )
                    );
                    return;
                }

                await addProductsToActiveCart(urunKalemleri);
                setPaketModalOpen(false);
                toast.success(
                    t('sicak_satis.package_loaded_success', '{{paket}} paketindeki ürünler sepete yüklendi.', {
                        paket: paketItem.ad
                    })
                );
            } catch {
                toast.error(t('sicak_satis.package_detail_error', 'Paket içeriği yüklenirken hata oluştu.'));
            } finally {
                setIsPaketLoading(false);
            }
        },
        [addProductsToActiveCart, t]
    );

    // Yeni Teklif Seçeneği (Sekme) Ekleme
    const handleAddOptionTab = useCallback(() => {
        const nextSira = secenekler.length + 1;
        const yeniSecenek = createEmptyTeklifSecenegi(nextSira, t('sicak_satis.option_prefix', 'Seçenek'));
        if (baglam.posCihazlari.length > 0) {
            const defaultPos = baglam.posCihazlari[0];
            const defaultTaksit = defaultPos.taksitler?.[0];
            yeniSecenek.secilenPosCihazId = defaultPos.posCihazId;
            yeniSecenek.secilenPosCihazAdi = defaultPos.posCihazAdi;
            yeniSecenek.secilenTaksitSayisi = defaultTaksit?.taksitSayisi || 1;
            yeniSecenek.musteriVadeFarkiOrani = defaultTaksit?.musteriVadeFarkiOrani || 0;
            yeniSecenek.bankaKesintiOrani = defaultTaksit?.bankaKesintiOrani || 0;
            yeniSecenek.vadeFarkiniMusteriyeYansit = Number(defaultTaksit?.musteriVadeFarkiOrani || 0) > 0;
        }
        setSecenekler((prev) => [...prev, yeniSecenek]);
        setActiveSecenekId(yeniSecenek.id);
        if (onDirtyChange) onDirtyChange(true);
    }, [secenekler.length, baglam.posCihazlari, onDirtyChange, t]);

    // Mevcut Teklif Seçeneğini Kopyalama (Klonlama)
    const handleCloneActiveOptionTab = useCallback(() => {
        if (!activeSecenek) return;
        const nextSira = secenekler.length + 1;
        const cloned: SicakSatisTeklifSecenegiState = {
            ...activeSecenek,
            id: `secenek_clone_${Date.now()}_${nextSira}`,
            dbId: undefined,
            siraNo: nextSira,
            secenekAdi: `${activeSecenek.secenekAdi} (${t('sicak_satis.copy_suffix', 'Alternatif')})`,
            kalemler: activeSecenek.kalemler.map((k) => ({
                ...k,
                id: `kalem_clone_${Date.now()}_${k.urunVeHizmetKartiId}_${Math.random().toString(36).substring(2, 5)}`,
                dbId: undefined
            }))
        };
        setSecenekler((prev) => [...prev, cloned]);
        setActiveSecenekId(cloned.id);
        if (onDirtyChange) onDirtyChange(true);
        toast.success(
            t('sicak_satis.option_cloned_toast', '{{ad}} yeni bir seçenek olarak kopyalandı.', {
                ad: activeSecenek.secenekAdi
            })
        );
    }, [activeSecenek, secenekler.length, onDirtyChange, t]);

    // Seçenek Silme
    const handleRemoveOptionTab = useCallback(
        (secenekId: string) => {
            if (secenekler.length <= 1) {
                toast.error(
                    t('sicak_satis.min_one_option_warning', 'Teklifte en az bir seçenek bulunmalıdır.')
                );
                return;
            }
            setSecenekler((prev) => {
                const filtered = prev
                    .filter((s) => s.id !== secenekId)
                    .map((s, idx) => ({
                        ...s,
                        siraNo: idx + 1
                    }));
                if (activeSecenekId === secenekId && filtered.length > 0) {
                    setActiveSecenekId(filtered[0].id);
                }
                return filtered;
            });
            if (onDirtyChange) onDirtyChange(true);
        },
        [secenekler.length, activeSecenekId, onDirtyChange, t]
    );

    // Seçenek Adını Değiştirme
    const handleRenameSecenek = useCallback(
        (secenekId: string, yeniAd: string) => {
            setSecenekler((prev) =>
                prev.map((s) => (s.id === secenekId ? { ...s, secenekAdi: yeniAd } : s))
            );
            if (onDirtyChange) onDirtyChange(true);
        },
        [onDirtyChange]
    );

    // Bir Seçeneğin Finansal ve Kârlılık Hesaplaması
    const calculateSecenekSummary = useCallback((sec: SicakSatisTeklifSecenegiState) => {
        const listeToplam = sec.kalemler.reduce((acc, k) => acc + k.miktar * k.listeFiyati, 0);
        const araToplam = sec.kalemler.reduce((acc, k) => acc + k.satirToplam, 0);
        const satirIskontoToplam = Math.max(0, listeToplam - araToplam);

        const kampanyaIndirim = Number(sec.kampanyaIndirimTutari || 0);
        const ekPazarlik = Number(sec.ekPazarlikIndirimTutari || 0);
        const netSatisToplam = Math.max(0, Number((araToplam - kampanyaIndirim - ekPazarlik).toFixed(2)));
        const toplamMusteriKazanci = Math.max(0, Number((listeToplam - netSatisToplam).toFixed(2)));

        const oranFactor = araToplam > 0 ? netSatisToplam / araToplam : 1;
        let kdvHaricNetSatisToplam = 0;
        let toplamAlisMaliyeti = 0;
        let toplamBshFiyatFarki = 0;

        sec.kalemler.forEach((k) => {
            const satirPayiKdvDahil = k.satirToplam * oranFactor;
            const satirKdvHaric =
                k.kdvOrani > 0 ? satirPayiKdvDahil / (1 + k.kdvOrani / 100) : satirPayiKdvDahil;
            kdvHaricNetSatisToplam += satirKdvHaric;
            toplamAlisMaliyeti += k.miktar * (k.birimAlisMaliyeti || 0);
            toplamBshFiyatFarki += k.miktar * (k.birimBshFiyatFarki || 0);
        });

        const hasMaturityDiff = sec.odemeTuru === 2 || sec.odemeTuru === 3;
        const vadeFarkiTutari = hasMaturityDiff
            ? Number((netSatisToplam * ((sec.musteriVadeFarkiOrani || 0) / 100)).toFixed(2))
            : 0;
        const taksitliToplam = Number((netSatisToplam + vadeFarkiTutari).toFixed(2));
        const posKomisyonTutari =
            sec.odemeTuru === 2
                ? Number((taksitliToplam * ((sec.bankaKesintiOrani || 0) / 100)).toFixed(2))
                : 0;

        const kampanyaFirmaHakEdis = Number(sec.kampanyaFirmaHakEdisTutari || 0);

        const gercekNetKarTutari = Number(
            (
                kdvHaricNetSatisToplam -
                toplamAlisMaliyeti +
                kampanyaFirmaHakEdis +
                toplamBshFiyatFarki -
                posKomisyonTutari
            ).toFixed(2)
        );

        const gercekNetKarOrani =
            kdvHaricNetSatisToplam > 0
                ? Number(((gercekNetKarTutari / kdvHaricNetSatisToplam) * 100).toFixed(2))
                : 0;

        return {
            listeToplam,
            satirIskontoToplam,
            araToplam,
            netSatisToplam,
            toplamMusteriKazanci,
            vadeFarkiTutari,
            taksitliToplam,
            posKomisyonTutari,
            toplamAlisMaliyeti,
            toplamBshFiyatFarki,
            kampanyaFirmaHakEdis,
            gercekNetKarTutari,
            gercekNetKarOrani
        };
    }, []);

    const activeSummary = useMemo(
        () => calculateSecenekSummary(activeSecenek),
        [activeSecenek, calculateSecenekSummary]
    );

    // Kampanya Uygulama
    const handleKampanyaUygula = useCallback(
        (kampanya: KampanyaDegerlendirmeSonucuDto) => {
            const araToplam = activeSummary.araToplam;
            let indirimTutari = Number(kampanya.kazanilanIndirimTutari || 0);
            if (indirimTutari <= 0 && kampanya.aksiyonTipi === 1 && kampanya.aksiyonDegeri) {
                indirimTutari = Number((araToplam * (kampanya.aksiyonDegeri / 100)).toFixed(2));
            } else if (indirimTutari <= 0 && kampanya.aksiyonTipi === 2 && kampanya.aksiyonDegeri) {
                indirimTutari = Number(kampanya.aksiyonDegeri);
            }

            let firmaHakEdis = 0;
            if (kampanya.firmaHakEdisTutari && kampanya.firmaHakEdisTutari > 0) {
                firmaHakEdis = Number(kampanya.firmaHakEdisTutari);
            } else if (kampanya.firmaHakEdisOrani && kampanya.firmaHakEdisOrani > 0) {
                firmaHakEdis = Number((indirimTutari * (kampanya.firmaHakEdisOrani / 100)).toFixed(2));
            }

            updateActiveSecenek((sec) => ({
                ...sec,
                uygulananKampanyaId: kampanya.kampanyaId,
                uygulananKampanyaAdi: kampanya.kampanyaAdi,
                kampanyaIndirimTutari: indirimTutari,
                kampanyaFirmaHakEdisTutari: firmaHakEdis
            }));

            setKampanyaModalOpen(false);
            toast.success(
                t('sicak_satis.campaign_applied_toast', '{{adi}} kampanyası aktif teklif seçeneğine uygulandı.', {
                    adi: kampanya.kampanyaAdi
                })
            );
        },
        [activeSummary.araToplam, updateActiveSecenek, t]
    );

    // Kampanya Kaldırma
    const handleKampanyaKaldir = useCallback(() => {
        updateActiveSecenek((sec) => ({
            ...sec,
            uygulananKampanyaId: null,
            uygulananKampanyaAdi: null,
            kampanyaIndirimTutari: 0,
            kampanyaFirmaHakEdisTutari: 0
        }));
        toast.success(t('sicak_satis.campaign_removed_toast', 'Kampanya bu seçenekten kaldırıldı.'));
    }, [updateActiveSecenek, t]);

    // Düz Hesap Hedef Net Tutara Yuvarlama
    const handleHedefNetTutarApply = useCallback(
        (hedefNet: number) => {
            const kampanyaSonrasiTutar = Math.max(
                0,
                activeSummary.araToplam - (activeSecenek.kampanyaIndirimTutari || 0)
            );
            const validationErr = validateHedefNetTutar(hedefNet, kampanyaSonrasiTutar, t);
            if (validationErr) {
                toast.error(validationErr);
                return;
            }
            const gerekenEkPazarlik = Number((kampanyaSonrasiTutar - hedefNet).toFixed(2));
            updateActiveSecenek((sec) => ({
                ...sec,
                ekPazarlikIndirimTutari: gerekenEkPazarlik,
                hedefNetTutarInput: String(hedefNet)
            }));
            toast.success(
                t('sicak_satis.round_applied_toast', 'Teklif net tutarı düz hesap {{tutar}} {{pb}} yapıldı.', {
                    tutar: hedefNet.toLocaleString('tr-TR', { minimumFractionDigits: 2 }),
                    pb: currencySymbol
                })
            );
        },
        [activeSummary.araToplam, activeSecenek?.kampanyaIndirimTutari, updateActiveSecenek, currencySymbol, t]
    );

    // Payload Oluşturma
    const buildSavePayload = useCallback(() => {
        const teklifSecenekleriPayload = secenekler.map((sec, idx) => {
            const sum = calculateSecenekSummary(sec);
            const oranFactor = sum.araToplam > 0 ? sum.netSatisToplam / sum.araToplam : 1;

            return {
                id: sec.dbId || undefined,
                secenekAdi: sec.secenekAdi,
                siraNo: idx + 1,
                secildiMi: sec.id === activeSecenek.id,
                listeToplam: sum.listeToplam,
                satirIskontoToplam: sum.satirIskontoToplam,
                kampanyaIndirimTutari: sec.kampanyaIndirimTutari || 0,
                ekPazarlikIndirimTutari: sec.ekPazarlikIndirimTutari || 0,
                netSatisToplam: sum.netSatisToplam,
                uygulananKampanyaId: sec.uygulananKampanyaId || null,
                uygulananKampanyaAdi: sec.uygulananKampanyaAdi || null,
                kampanyaFirmaHakEdisTutari: sec.kampanyaFirmaHakEdisTutari || 0,
                bshFiyatFarkiToplam: sum.toplamBshFiyatFarki,
                odemeTuru: sec.odemeTuru,
                secilenPosCihazId: sec.secilenPosCihazId || null,
                secilenPosCihazAdi: sec.secilenPosCihazAdi || null,
                secilenTaksitSayisi: sec.secilenTaksitSayisi || 1,
                musteriVadeFarkiOrani: sec.musteriVadeFarkiOrani || 0,
                musteriVadeFarkiTutari: sum.vadeFarkiTutari,
                vadeFarkiTutari: sum.vadeFarkiTutari,
                musteriOdemeToplam: sum.taksitliToplam,
                taksitliToplamTutar: sum.taksitliToplam,
                bankaKesintiOrani: sec.bankaKesintiOrani || 0,
                bankaKesintiTutari: sum.posKomisyonTutari,
                posKomisyonTutari: sum.posKomisyonTutari,
                toplamAlisMaliyeti: sum.toplamAlisMaliyeti,
                toplamBshFiyatFarki: sum.toplamBshFiyatFarki,
                netKarTutari: sum.gercekNetKarTutari,
                netKarOrani: sum.gercekNetKarOrani,
                gercekNetKarTutari: sum.gercekNetKarTutari,
                gercekNetKarOrani: sum.gercekNetKarOrani,
                kalemler: sec.kalemler.map((k) => {
                    const satirNetKdvDahil = Number((k.satirToplam * oranFactor).toFixed(2));
                    const kdvHaricTutar =
                        k.kdvOrani > 0
                            ? Number((satirNetKdvDahil / (1 + k.kdvOrani / 100)).toFixed(2))
                            : satirNetKdvDahil;
                    const kdvHaricListeBirim =
                        k.kdvOrani > 0
                            ? Number((k.listeFiyati / (1 + k.kdvOrani / 100)).toFixed(4))
                            : k.listeFiyati;
                    const brutKdvHaric = Number((k.miktar * kdvHaricListeBirim).toFixed(2));
                    const iskonto1Tutar = Math.max(0, Number((brutKdvHaric - kdvHaricTutar).toFixed(2)));
                    const iskonto1Oran =
                        brutKdvHaric > 0 ? Number(((iskonto1Tutar / brutKdvHaric) * 100).toFixed(2)) : 0;

                    return {
                        urunVeHizmetKartiId: k.urunVeHizmetKartiId,
                        miktar: k.miktar,
                        birimAdi: k.birimAdi,
                        birimCarpan: 1,
                        listeFiyati: k.listeFiyati,
                        kdvOrani: k.kdvOrani,
                        kdvHaricFiyat: kdvHaricListeBirim,
                        iskonto1Oran,
                        iskonto1Tutar,
                        iskonto2Oran: 0,
                        iskonto2Tutar: 0,
                        kdvHaricTutar,
                        kdvDahilTutar: satirNetKdvDahil,
                        birimAlisMaliyeti: k.birimAlisMaliyeti,
                        birimBshFiyatFarki: k.birimBshFiyatFarki
                    };
                })
            };
        });

        const aktifPayload =
            teklifSecenekleriPayload.find((p) => p.secildiMi) || teklifSecenekleriPayload[0];

        const resolvedSevkText = formatAdresValueToText(formData.sevkAdres, formData.sevkAdresMetni);
        const resolvedFaturaText = formData.faturaTeslimatAyni
            ? resolvedSevkText
            : formatAdresValueToText(formData.faturaAdres, formData.faturaAdresMetni);

        const resolvedFaturaUnvan = formData.faturaTeslimatAyni
            ? formData.cariMetni || formData.teslimAlacakKisi || formData.faturaUnvan || null
            : formData.faturaUnvan || formData.cariMetni || formData.teslimAlacakKisi || null;

        const sevkAdresDetay =
            formData.sevkAdres?.ilId || formData.sevkAdres?.ilceId
                ? {
                      adresIlId: formData.sevkAdres.ilId ? Number(formData.sevkAdres.ilId) : null,
                      adresIlceId: formData.sevkAdres.ilceId ? Number(formData.sevkAdres.ilceId) : null
                  }
                : null;

        const faturaAdresSource = formData.faturaTeslimatAyni ? formData.sevkAdres : formData.faturaAdres;
        const faturaAdresDetay =
            faturaAdresSource?.ilId || faturaAdresSource?.ilceId
                ? {
                      adresIlId: faturaAdresSource.ilId ? Number(faturaAdresSource.ilId) : null,
                      adresIlceId: faturaAdresSource.ilceId ? Number(faturaAdresSource.ilceId) : null
                  }
                : null;

        return {
            belgeNo: baglam.otomatikNumaraVerilsinMi ? formData.belgeNo || '[OTOMATIK]' : formData.belgeNo,
            belgeTuru: 1, // SatisBelgeTuru.Teklif
            islemTuru: 1, // SatisIslemTuru.Satis
            tarih: formData.tarih,
            gecerlilikTarihi: formData.gecerlilikTarihi || null,
            cariId: formData.cariId ? Number(formData.cariId) : null,
            teslimAlacakKisi: formData.teslimAlacakKisi || formData.cariMetni || null,
            nakliyeTelefon: formData.nakliyeTelefon || null,
            sevkAdresMetni: resolvedSevkText || null,
            sevkAdresDetay,
            faturaUnvan: resolvedFaturaUnvan,
            vergiDairesi: formData.faturaTeslimatAyni ? null : formData.vergiDairesi || null,
            vergiNo: formData.faturaTeslimatAyni ? null : formData.vergiNo || null,
            faturaAdresMetni: resolvedFaturaText || null,
            faturaAdresDetay,
            aciklama: formData.aciklama || null,
            siparisNotu: formData.siparisNotu || null,
            paraBirimi: formData.paraBirimi || 'TRY',
            kalemler: aktifPayload?.kalemler || [],
            teklifSecenekleri: teklifSecenekleriPayload
        };
    }, [secenekler, activeSecenek?.id, calculateSecenekSummary, baglam.otomatikNumaraVerilsinMi, formData]);

    // 1. ADIM DOĞRULAMASI (Belge Meta + Ürünler & Sepet)
    const handleValidateStep1 = useCallback((): boolean => {
        const { fieldErrors, cartError } = validateSicakSatisTeklifStep1(
            formData,
            secenekler,
            activeSecenek,
            baglam.otomatikNumaraVerilsinMi,
            t
        );

        if (Object.keys(fieldErrors).length > 0) {
            setErrors((prev) => ({ ...prev, ...fieldErrors }));
            setIsDocMetaExpanded(true);
            toast.error(Object.values(fieldErrors)[0]);
            return false;
        }

        if (cartError) {
            toast.error(cartError);
            return false;
        }

        return true;
    }, [formData, secenekler, activeSecenek, baglam.otomatikNumaraVerilsinMi, t]);

    // 2. ADIM DOĞRULAMASI (Teklif Kaydetme: Cari VEYA Misafir Adı)
    const handleValidateStep2 = useCallback((): boolean => {
        const step2Errors = validateSicakSatisTeklifStep2ForQuote(formData, t);
        if (Object.keys(step2Errors).length > 0) {
            setErrors((prev) => ({ ...prev, ...step2Errors }));
            toast.error(Object.values(step2Errors)[0]);
            return false;
        }
        return true;
    }, [formData, t]);

    // TEKLİFİ KAYDETME (onFinish)
    const handleFinish = useCallback(async () => {
        if (!handleValidateStep1()) {
            setActiveStepIndex(0);
            return;
        }
        if (!handleValidateStep2()) {
            setActiveStepIndex(1);
            return;
        }

        try {
            setIsSaving(true);
            const payload = buildSavePayload();
            let savedId = initialData?.id;

            if (initialData?.id) {
                await satisBelgeleriService.update(initialData.id, {
                    id: initialData.id,
                    ...payload
                });
                toast.success(
                    t('sicak_satis.quote_updated_success', 'Sıcak satış teklifi başarıyla güncellendi.')
                );
            } else {
                const res = await satisBelgeleriService.teklifOlustur(payload);
                savedId = res?.id;
                toast.success(
                    t('sicak_satis.quote_created_success', 'Sıcak satış teklifi başarıyla kaydedildi.')
                );
            }

            if (onDirtyChange) onDirtyChange(false);
            if (onSuccess) onSuccess(savedId);
        } catch (err: any) {
            toast.error(
                err?.response?.data?.mesaj ||
                    err?.response?.data?.message ||
                    t('sicak_satis.save_error', 'Teklif kaydedilirken bir hata oluştu.')
            );
        } finally {
            setIsSaving(false);
        }
    }, [
        handleValidateStep1,
        handleValidateStep2,
        buildSavePayload,
        initialData?.id,
        onDirtyChange,
        onSuccess,
        t
    ]);

    // SEÇİLİ SEÇENEĞİ ALINAN SİPARİŞE DÖNÜŞTÜRME (Yalnız 2. Adım / Düzenleme Modunda — Cari Zorunlu)
    const handleConvertToOrder = useCallback(async () => {
        const validationErrors = validateSicakSatisTeklifForm(
            formData,
            secenekler,
            baglam.otomatikNumaraVerilsinMi,
            true,
            t
        );

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            toast.error(Object.values(validationErrors)[0]);

            if (validationErrors.belgeNo || validationErrors.tarih || validationErrors.gecerlilikTarihi) {
                setIsDocMetaExpanded(true);
            } else if (validationErrors.kalemler) {
                setActiveStepIndex(0);
            } else if (validationErrors.cariId) {
                setActiveStepIndex(1);
                focusSicakSatisCariField();
            }
            return;
        }

        try {
            setIsConvertingOrder(true);
            const payload = buildSavePayload();
            let belgeId = initialData?.id;

            if (belgeId) {
                await satisBelgeleriService.update(belgeId, { id: belgeId, ...payload });
            } else {
                const created = await satisBelgeleriService.teklifOlustur(payload);
                belgeId = created?.id;
            }

            if (!belgeId) {
                throw new Error(t('sicak_satis.doc_id_missing_error', 'Belge ID alınamadı.'));
            }

            const guncelBelge = await satisBelgeleriService.getById(belgeId);
            const secenekList = guncelBelge?.teklifSecenekleri || [];
            const activeIndex = secenekler.findIndex((s) => s.id === activeSecenek.id);
            const eslesenSecenek =
                secenekList[activeIndex] ||
                secenekList.find((s: any) => s.secenekAdi === activeSecenek.secenekAdi) ||
                secenekList[0];

            if (!eslesenSecenek?.id) {
                throw new Error(
                    t('sicak_satis.option_not_found_error', 'Onaylanacak teklif seçeneği bulunamadı.')
                );
            }

            const onayRes = await satisBelgeleriService.teklifSecenegiOnayla(
                belgeId,
                eslesenSecenek.id
            );

            toast.success(
                onayRes?.mesaj ||
                    t(
                        'sicak_satis.converted_to_order_success',
                        'Seçilen teklif alternatifi başarıyla Alınan Siparişe dönüştürüldü!'
                    )
            );

            if (onDirtyChange) onDirtyChange(false);
            if (onSuccess) onSuccess(belgeId);
        } catch (err: any) {
            toast.error(
                err?.response?.data?.mesaj ||
                    err?.response?.data?.message ||
                    t('sicak_satis.convert_order_error', 'Siparişe dönüştürme sırasında hata oluştu.')
            );
        } finally {
            setIsConvertingOrder(false);
        }
    }, [
        formData,
        secenekler,
        baglam.otomatikNumaraVerilsinMi,
        buildSavePayload,
        initialData?.id,
        activeSecenek,
        onDirtyChange,
        onSuccess,
        t
    ]);

    const totalCartItems = useMemo(
        () => secenekler.reduce((acc, s) => acc + s.kalemler.length, 0),
        [secenekler]
    );

    // Sağ üst ActionMenu Hook
    const actionMenu = useSicakSatisTeklifActionMenu({
        activeStepIndex,
        formData,
        optionCount: secenekler.length,
        hasCartItems: totalCartItems > 0,
        applicableCampaignCount: kampanyaAnalizSonucu?.uygulanabilirKampanyalar?.length || 0,
        onApplyAddressFromPicker: handleApplyAddressFromPicker,
        onToggleDocumentMetaBar: () => setIsDocMetaExpanded((prev) => !prev),
        onOpenCampaignModal: () => setKampanyaModalOpen(true),
        onCloneActiveOption: handleCloneActiveOptionTab,
        onOpenCompareModal: () => setCompareModalOpen(true),
        onOpenPrintPreview: () => setPrintModalOpen(true)
    });

    const pageTitle = isEditMode
        ? formData.belgeNo
            ? `${formData.belgeNo} — ${t('sicak_satis.wizard_edit_title', 'Sıcak Satış Teklifi')}`
            : t('sicak_satis.wizard_edit_title', 'Sıcak Satış Teklifi Düzenle')
        : t('sicak_satis.wizard_page_title', 'Sıcak Satış & Teklif');

    const pageSubtitle = t(
        'sicak_satis.wizard_subtitle_v2',
        'Ürünleri ekleyip alternatif sepetler ve POS taksit planları hazırlayın, ardından müşteri bilgilerini tamamlayarak teklifi kaydedin veya siparişe dönüştürün.'
    );

    const recordBreadcrumbTitle = isEditMode
        ? formData.belgeNo || formData.cariMetni || t('sicak_satis.wizard_edit_title', 'Sıcak Satış Teklifi')
        : t('sicak_satis.new_quote_btn', 'Yeni Sıcak Satış Teklifi');

    const stickyProfitSummary = (
        <SicakSatisKarlilikBar
            secenekAdi={activeSecenek.secenekAdi}
            currencySymbol={currencySymbol}
            odemeTuru={activeSecenek.odemeTuru}
            netSatisToplam={activeSummary.netSatisToplam}
            taksitliToplam={activeSummary.taksitliToplam}
            secilenTaksitSayisi={activeSecenek.secilenTaksitSayisi}
            toplamAlisMaliyeti={activeSummary.toplamAlisMaliyeti}
            kampanyaFirmaHakEdisTutari={activeSummary.kampanyaFirmaHakEdis}
            toplamBshFiyatFarki={activeSummary.toplamBshFiyatFarki}
            posKomisyonTutari={activeSummary.posKomisyonTutari}
            gercekNetKarTutari={activeSummary.gercekNetKarTutari}
            gercekNetKarOrani={activeSummary.gercekNetKarOrani}
            kritikKarOrani={baglam.kritikKarOrani}
            hedefKarOrani={baglam.hedefKarOrani}
            yuksekKarOrani={baglam.yuksekKarOrani}
            kalemSayisi={activeSecenek.kalemler.length}
        />
    );

    const convertToOrderFooterAction = (
        <BaseButton
            variant="primary"
            className="sicak-satis-footer-convert-btn"
            onClick={handleConvertToOrder}
            disabled={loading || isSaving || isConvertingOrder || activeSecenek.kalemler.length === 0}
            isSaving={isConvertingOrder}
            loadingText={t('auto_isleniyor_3f1b', 'İşleniyor...')}
            icon={<CheckCircle2 size={16} />}
            text={t('sicak_satis.convert_to_order_action', 'Siparişe Dönüştür')}
        />
    );

    return (
        <>
            <BaseWizardPage
                id="sicakSatisTeklifWizardPage"
                title={pageTitle}
                recordTitle={recordBreadcrumbTitle}
                subtitle={pageSubtitle}
                icon={<ShoppingCart size={20} />}
                showBackButton={true}
                onClose={onCancel}
                onFinish={handleFinish}
                finishText={t('kaydet', 'Kaydet')}
                nextText={t('sicak_satis.next_to_customer_step', 'Müşteri & Onay')}
                isFinishing={loading || isSaving || isConvertingOrder}
                isEditMode={isEditMode}
                showFooterInTabMode={true}
                stickyFooter={true}
                allowFreeNavigation={true}
                hideCancelButton={true}
                hidePrevOnFirstStep={true}
                activeStepIndex={activeStepIndex}
                onStepChange={setActiveStepIndex}
                extraDropdownActions={actionMenu.extraDropdownActions}
                footerSummary={stickyProfitSummary}
                footerExtraActions={isEditMode ? convertToOrderFooterAction : undefined}
                stepBanner={
                    <SicakSatisBelgeBanner
                        formData={formData}
                        onMasterChange={handleMasterChange}
                        errors={errors}
                        baglam={baglam}
                        currencySymbol={currencySymbol}
                        isExpanded={isDocMetaExpanded}
                        onToggleExpanded={() => setIsDocMetaExpanded((prev) => !prev)}
                        isEditMode={isEditMode}
                    />
                }
            >
                {/* 1. ADIM: ÜRÜNLER, PAZARLIK & ÖDEME */}
                <WizardStep
                    id="step-urun-pazarlik"
                    title={t('sicak_satis.step1_cockpit_title', 'Ürünler, Pazarlık & Ödeme')}
                    description={t(
                        'sicak_satis.step1_cockpit_desc',
                        'Alternatif sepetler, iskonto ve POS taksit planı'
                    )}
                    icon={<ShoppingCart size={15} />}
                    badge={
                        activeSecenek.kalemler.length > 0
                            ? `${activeSecenek.kalemler.length} ${t('sicak_satis.item_short', 'Ürün')}`
                            : undefined
                    }
                    onValidate={handleValidateStep1}
                >
                    <SicakSatisUrunSecimStep
                        formData={formData}
                        baglam={baglam}
                        secenekler={secenekler}
                        activeSecenek={activeSecenek}
                        onSelectSecenekId={setActiveSecenekId}
                        onUpdateActiveSecenek={updateActiveSecenek}
                        onAddOptionTab={handleAddOptionTab}
                        onCloneActiveOptionTab={handleCloneActiveOptionTab}
                        onRemoveOptionTab={handleRemoveOptionTab}
                        onRenameSecenek={handleRenameSecenek}
                        quickSearchText={quickSearchText}
                        setQuickSearchText={setQuickSearchText}
                        isSearchingProduct={isSearchingProduct}
                        onQuickProductSearch={handleQuickProductSearch}
                        onAddSuggestionProduct={handleAddSuggestionProduct}
                        onOpenUrunModal={() => setUrunModalOpen(true)}
                        onOpenPaketModal={handleOpenPaketModal}
                        onOpenKampanyaModal={() => setKampanyaModalOpen(true)}
                        onKampanyaKaldir={handleKampanyaKaldir}
                        onOpenCompareModal={() => setCompareModalOpen(true)}
                        kampanyaAnalizSonucu={kampanyaAnalizSonucu}
                        currencySymbol={currencySymbol}
                        calculateSecenekSummary={calculateSecenekSummary}
                        handleHedefNetTutarApply={handleHedefNetTutarApply}
                        onOdemeTuruChange={handleOdemeTuruChange}
                        onPosTaksitSelect={handlePosTaksitSelect}
                        onToggleVadeFarkiYansit={handleToggleVadeFarkiYansit}
                        onMusteriVadeFarkiOranChange={handleMusteriVadeFarkiOranChange}
                    />
                </WizardStep>

                {/* 2. ADIM: MÜŞTERİ, TESLİMAT & ONAY */}
                <WizardStep
                    id="step-musteri-onay"
                    title={t('sicak_satis.step2_customer_title', 'Müşteri, Teslimat & Onay')}
                    description={t(
                        'sicak_satis.step2_customer_desc',
                        'Cari seçimi, hızlı müşteri kaydı, adres ve çıktı'
                    )}
                    icon={<UserCheck size={15} />}
                    badge={
                        formData.cariMetni || formData.teslimAlacakKisi
                            ? formData.cariMetni || formData.teslimAlacakKisi
                            : undefined
                    }
                    onValidate={handleValidateStep2}
                    footerExtraActions={convertToOrderFooterAction}
                >
                    <SicakSatisTuketiciStep
                        formData={formData}
                        onMasterChange={handleMasterChange}
                        errors={errors}
                        secenekler={secenekler}
                        activeSecenek={activeSecenek}
                        activeSecenekId={activeSecenekId}
                        onSelectSecenekId={setActiveSecenekId}
                        currencySymbol={currencySymbol}
                        calculateSecenekSummary={calculateSecenekSummary}
                        onOpenCariModal={() => setCariModalOpen(true)}
                        onOpenQuickCariModal={() => setQuickCariModalOpen(true)}
                        onOpenAddressModal={(target) => actionMenu.openCariAdresModal(target)}
                        onOpenCompareModal={() => setCompareModalOpen(true)}
                        onOpenPrintPreview={() => setPrintModalOpen(true)}
                    />
                </WizardStep>
            </BaseWizardPage>

            {/* Cari Seçici Modal */}
            <CariSeciciModal
                isOpen={cariModalOpen}
                onClose={() => setCariModalOpen(false)}
                onSelect={handleCariSelect}
                initialSearchText={formData.cariMetni}
            />

            {/* Hızlı Yeni Müşteri Oluşturma Modalı */}
            <SicakSatisHizliCariModal
                isOpen={quickCariModalOpen}
                onClose={() => setQuickCariModalOpen(false)}
                initialName={formData.teslimAlacakKisi || formData.cariMetni}
                initialPhone={formData.nakliyeTelefon}
                initialAdres={formData.sevkAdres}
                paraBirimi={formData.paraBirimi}
                onCreated={applyCariToForm}
            />

            {/* Ürün Seçici Modal */}
            <UrunSeciciModal
                isOpen={urunModalOpen}
                onClose={() => setUrunModalOpen(false)}
                onSelect={async (selectedProduct: any) => {
                    if (!selectedProduct?.id) return;
                    const fallbackPrice = Number(
                        selectedProduct.satisFiyatiKdvDahil || selectedProduct.satisFiyati || 0
                    );
                    await addProductsToActiveCart([
                        {
                            urunId: Number(selectedProduct.id),
                            miktar: 1,
                            fallbackPrice: fallbackPrice > 0 ? fallbackPrice : undefined
                        }
                    ]);
                    setUrunModalOpen(false);
                    setQuickSearchText('');
                }}
                initialSearchText={quickSearchText}
            />

            {/* Hazır Paket / Set Seçici Modal */}
            {paketModalOpen && (
                <BasePopup
                    isOpen={paketModalOpen}
                    onClose={() => setPaketModalOpen(false)}
                    title={t('sicak_satis.select_package_modal_title', 'Hazır Paket / Set Yükle')}
                    modalSize="md"
                    hideFooter={true}
                >
                    <div className="sicak-satis-paket-modal-list">
                        {isPaketLoading ? (
                            <div className="p-24 text-center text-secondary">
                                {t('common.loading', 'Yükleniyor...')}
                            </div>
                        ) : paketListesi.length === 0 ? (
                            <div className="p-24 text-center text-secondary">
                                {t('sicak_satis.no_active_package', 'Tanımlı aktif paket veya set bulunamadı.')}
                            </div>
                        ) : (
                            paketListesi.map((paket) => (
                                <div
                                    key={paket.id}
                                    className="sicak-satis-paket-item"
                                    onClick={() => handlePaketSelect(paket)}
                                >
                                    <div className="sicak-satis-paket-info">
                                        <span className="code-badge">{paket.kod}</span>
                                        <strong>{paket.ad}</strong>
                                        <span className="text-secondary text-12">
                                            ({paket.kalemSayisi} {t('sicak_satis.item_short', 'Ürün')})
                                        </span>
                                    </div>
                                    <BaseButton
                                        variant="primary"
                                        className="sicak-satis-compact-btn"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handlePaketSelect(paket);
                                        }}
                                        text={t('sicak_satis.load_into_cart', 'Sepete Yükle')}
                                    />
                                </div>
                            ))
                        )}
                    </div>
                </BasePopup>
            )}

            {/* Alternatif Seçenek Karşılaştırma Modalı (Müşteri Sunumu) */}
            <SicakSatisSecenekKarsilastirmaModal
                isOpen={compareModalOpen}
                onClose={() => setCompareModalOpen(false)}
                secenekler={secenekler}
                activeSecenekId={activeSecenek.id}
                currencySymbol={currencySymbol}
                calculateSecenekSummary={calculateSecenekSummary}
                onSelectSecenek={(secId) => {
                    setActiveSecenekId(secId);
                    const picked = secenekler.find((s) => s.id === secId);
                    if (picked) {
                        toast.success(
                            t('sicak_satis.option_selected_toast', '{{ad}} aktif teklif seçeneği olarak seçildi.', {
                                ad: picked.secenekAdi
                            })
                        );
                    }
                }}
                onOpenPrintPreview={() => setPrintModalOpen(true)}
            />

            {/* Teklif Yazdır / PDF Önizleme Modalı */}
            <SicakSatisTeklifYazdirModal
                isOpen={printModalOpen}
                onClose={() => setPrintModalOpen(false)}
                formData={formData}
                secenekler={secenekler}
                activeSecenekId={activeSecenek.id}
                currencySymbol={currencySymbol}
                calculateSecenekSummary={calculateSecenekSummary}
            />

            {/* Kampanya Analiz Modalı */}
            <SiparisKampanyaAnalizModal
                isOpen={kampanyaModalOpen}
                onClose={() => setKampanyaModalOpen(false)}
                analizSonucu={kampanyaAnalizSonucu}
                isLoading={false}
                onKampanyaUygula={handleKampanyaUygula}
                uygulananKampanya={
                    kampanyaAnalizSonucu?.uygulanabilirKampanyalar.find(
                        (k) => k.kampanyaId === activeSecenek.uygulananKampanyaId
                    ) || null
                }
                onKampanyaKaldir={handleKampanyaKaldir}
            />

            {/* Cari Adres & Merkezi Adres Rehberi Modalları */}
            {actionMenu.renderAddressModals()}
        </>
    );
};

export default SicakSatisTeklifForm;
