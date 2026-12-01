/**
 * @file useSicakSatisTeklifActionMenu.tsx
 * @description Sıcak Satış & Pazarlık (Teklif) Sihirbazı ActionMenu ve bağlamsal aksiyonları hook'u.
 *
 * Sorumluluklar:
 * - BaseWizardPage sağ üst ActionMenu içerisine:
 *   - Teklif & Geçerlilik Bilgileri aç/kapat
 *   - Kampanyalar ve Fırsatlar (uygulanabilir sayı ile)
 *   - Seçenekleri Karşılaştır (2+ seçenek varken)
 *   - Aktif Seçeneği Kopyala (Klonla)
 *   - Teklifi Yazdır / PDF Önizle (canlı sepet verisiyle)
 *   - 2. Adımda Cari Kayıtlı Adreslerinden Seç & Merkezi Adres Rehberinden Seç
 *   aksiyonlarını bağlamak.
 * - Cari Kayıtlı Adresleri (`CariAdresSecici`) ve Merkezi Adres Rehberi (`AdresSeciciModal`) modallarını render etmek.
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
    MapPin,
    Building2,
    Sparkles,
    Copy,
    Printer,
    Columns2,
    SlidersHorizontal
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import {
    CariAdresSecici,
    type CariAdresItem,
    AdresSeciciModal,
    type AdresSeciciFormResult,
    ModulTanitimModal,
    useModulGate,
    type ActionMenuItem
} from '@akalin/ui';
import {
    createEmptyAdresValue,
    type SicakSatisTeklifFormData
} from '../defaults/sicakSatisTeklifDefaultValue';

export interface UseSicakSatisTeklifActionMenuProps {
    activeStepIndex: number;
    formData: SicakSatisTeklifFormData;
    optionCount: number;
    hasCartItems: boolean;
    applicableCampaignCount: number;
    onApplyAddressFromPicker: (
        target: 'sevk' | 'fatura',
        text: string,
        meta?: { telefon?: string; unvan?: string; vergiDairesi?: string; vergiNo?: string; ilId?: number | null; ilceId?: number | null; ilAdi?: string | null; ilceAdi?: string | null }
    ) => void;
    onToggleDocumentMetaBar: () => void;
    onOpenCampaignModal: () => void;
    onCloneActiveOption: () => void;
    onOpenCompareModal: () => void;
    onOpenPrintPreview: () => void;
}

export const useSicakSatisTeklifActionMenu = ({
    activeStepIndex,
    formData,
    optionCount,
    hasCartItems,
    applicableCampaignCount,
    onApplyAddressFromPicker,
    onToggleDocumentMetaBar,
    onOpenCampaignModal,
    onCloneActiveOption,
    onOpenCompareModal,
    onOpenPrintPreview
}: UseSicakSatisTeklifActionMenuProps) => {
    const { t } = useTranslation();
    const [isCariAdresModalOpen, setIsCariAdresModalOpen] = useState(false);
    const [isAdresRehberiOpen, setIsAdresRehberiOpen] = useState(false);
    const [addressTarget, setAddressTarget] = useState<'sevk' | 'fatura'>('sevk');
    const { requireModule, isModalOpen: isPromoOpen, closeModal: closePromo } = useModulGate('MOD_ADRES');

    const openCariAdresModal = useCallback(
        (target: 'sevk' | 'fatura' = 'sevk') => {
            if (!formData?.cariId) {
                toast.error(t('CariAdresSecici_cariSeciniz', 'Lütfen önce bir cari seçiniz.'), { icon: '⚠️' });
                return;
            }
            setAddressTarget(target);
            setIsCariAdresModalOpen(true);
        },
        [formData?.cariId, t]
    );

    const openMerkeziAdresModal = useCallback(
        (target: 'sevk' | 'fatura' = 'sevk') => {
            setAddressTarget(target);
            requireModule(() => {
                setIsAdresRehberiOpen(true);
            });
        },
        [requireModule]
    );

    const handleCariAdresSelect = useCallback(
        (adres: CariAdresItem) => {
            const fullText = adres.acikAdres || adres.formattedAdres || adres.baslik || '';
            onApplyAddressFromPicker(addressTarget, fullText, {
                telefon: adres.telefon,
                unvan: adres.unvan,
                vergiDairesi: adres.vergiDairesi,
                vergiNo: adres.vergiNo,
                ilId: (adres as any).ilId ?? null,
                ilceId: (adres as any).ilceId ?? null,
                ilAdi: (adres as any).ilAdi ?? null,
                ilceAdi: (adres as any).ilceAdi ?? null
            });
            setIsCariAdresModalOpen(false);
            toast.success(t('siparis_adres_aktarildi', 'Adres başarıyla aktarıldı.'));
        },
        [addressTarget, onApplyAddressFromPicker, t]
    );

    const handleRehberAdresSelect = useCallback(
        (adres: AdresSeciciFormResult) => {
            const fullText = adres.formattedAdres || '';
            onApplyAddressFromPicker(addressTarget, fullText, {
                ilId: (adres as any).adresIlId ?? (adres as any).ilId ?? null,
                ilceId: (adres as any).adresIlceId ?? (adres as any).ilceId ?? null,
                ilAdi: (adres as any).ilAdi ?? null,
                ilceAdi: (adres as any).ilceAdi ?? null
            });
            setIsAdresRehberiOpen(false);
            toast.success(t('siparis_rehber_adres_aktarildi', 'Adres rehberden aktarıldı.'));
        },
        [addressTarget, onApplyAddressFromPicker, t]
    );

    const extraDropdownActions = useMemo<ActionMenuItem[]>(() => {
        const items: ActionMenuItem[] = [
            {
                label: t('sicak_satis.menu_doc_settings', 'Teklif & Geçerlilik Bilgileri'),
                icon: <SlidersHorizontal size={16} />,
                onClick: onToggleDocumentMetaBar
            },
            {
                label: t('sicak_satis.menu_print_preview', 'Teklifi Yazdır / PDF Önizle'),
                icon: <Printer size={16} />,
                onClick: onOpenPrintPreview,
                disabled: !hasCartItems
            },
            {
                label: t('sicak_satis.menu_compare_options', 'Seçenekleri Karşılaştır ({{count}})', {
                    count: optionCount
                }),
                icon: <Columns2 size={16} />,
                onClick: onOpenCompareModal,
                hidden: optionCount < 2
            },
            {
                label:
                    applicableCampaignCount > 0
                        ? t('sicak_satis.campaigns_count', 'Kampanyalar ({{count}} Uygulanabilir)', {
                              count: applicableCampaignCount
                          })
                        : t('sicak_satis.campaigns_and_deals', 'Kampanyalar ve Fırsatlar'),
                icon: <Sparkles size={16} />,
                onClick: onOpenCampaignModal
            },
            {
                label: t('sicak_satis.clone_active_option', 'Aktif Seçeneği Kopyala (Klonla)'),
                icon: <Copy size={16} />,
                onClick: onCloneActiveOption
            }
        ];

        if (activeStepIndex === 1) {
            items.push(
                {
                    label: t('auto_cari_nakliye_adresleri', 'Cari Nakliye Adreslerinden Seç'),
                    icon: <MapPin size={16} />,
                    onClick: () => openCariAdresModal('sevk')
                },
                {
                    label: t('auto_merkezi_adres_rehberi', 'Merkezi Adres Rehberinden Seç'),
                    icon: <Building2 size={16} />,
                    onClick: () => openMerkeziAdresModal('sevk')
                }
            );
        }

        return items;
    }, [
        activeStepIndex,
        optionCount,
        hasCartItems,
        applicableCampaignCount,
        onToggleDocumentMetaBar,
        onOpenPrintPreview,
        onOpenCompareModal,
        onOpenCampaignModal,
        onCloneActiveOption,
        openCariAdresModal,
        openMerkeziAdresModal,
        t
    ]);

    const renderAddressModals = useCallback(
        () => (
            <>
                {isCariAdresModalOpen && (
                    <CariAdresSecici
                        isOpen={isCariAdresModalOpen}
                        onClose={() => setIsCariAdresModalOpen(false)}
                        cariId={formData?.cariId}
                        adresTipi={addressTarget === 'sevk' ? 2 : 1}
                        onSelect={handleCariAdresSelect}
                    />
                )}
                {isAdresRehberiOpen && (
                    <AdresSeciciModal
                        isOpen={isAdresRehberiOpen}
                        onClose={() => setIsAdresRehberiOpen(false)}
                        onSave={handleRehberAdresSelect}
                    />
                )}
                <ModulTanitimModal
                    isOpen={isPromoOpen}
                    onClose={closePromo}
                    modulKodu="MOD_ADRES"
                />
            </>
        ),
        [
            isCariAdresModalOpen,
            isAdresRehberiOpen,
            formData?.cariId,
            addressTarget,
            handleCariAdresSelect,
            handleRehberAdresSelect,
            isPromoOpen,
            closePromo
        ]
    );

    return {
        extraDropdownActions,
        openCariAdresModal,
        openMerkeziAdresModal,
        renderAddressModals,
        createEmptyAdresValue
    };
};

export default useSicakSatisTeklifActionMenu;
