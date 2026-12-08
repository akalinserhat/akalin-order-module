/**
 * Webakus ERP - Sıcak Satış Mağaza Reyon Gezinti Çubuğu (SicakSatisReyonNavigator.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Seçili mağazanın fiziksel yerleşimine göre kat, bölge, reyon (SiraNo sırasıyla) ve
 *   alt reyon / raf detayı (DepoReyonDetayi) hızlı geçiş düğmelerini sunmak.
 * - Tek katlı veya bölgesi tanımlanmamış mağazalarda gereksiz satırları otomatik gizlemek.
 */

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, MapPin, Compass } from 'lucide-react';
import { BaseButton } from '@akalin/ui';
import {
    SicakSatisVitrinReyonDetayDto,
    SicakSatisVitrinReyonDto
} from '../../dtos/SicakSatisVitrinDto';

export interface SicakSatisReyonNavigatorProps {
    reyonlar: SicakSatisVitrinReyonDto[];
    filteredCountByReyonId: Map<number, number>;
    selectedKat: number | 'all';
    onSelectKat: (kat: number | 'all') => void;
    selectedBolge: string | 'all';
    onSelectBolge: (bolge: string | 'all') => void;
    selectedReyonId: number | 'all';
    onSelectReyon: (reyonId: number | 'all') => void;
    selectedDetayId: number | 'all';
    onSelectDetay: (detayId: number | 'all') => void;
    totalVisibleProducts: number;
}

export const formatKatLabel = (
    kat: number | null | undefined,
    t: (key: string, fallback: string, opts?: Record<string, any>) => string
): string => {
    if (kat === null || kat === undefined) {
        return t('sicak_satis.vitrin.floor_unspecified', 'Genel');
    }
    if (kat === -100) {
        return t('sicak_satis.vitrin.floor_single', 'Tek Kat');
    }
    if (kat === 0) {
        return t('sicak_satis.vitrin.floor_ground', 'Giriş Kat');
    }
    if (kat < 0) {
        return t('sicak_satis.vitrin.floor_basement', '{{kat}}. Bodrum', { kat: Math.abs(kat) });
    }
    return t('sicak_satis.vitrin.floor_number', '{{kat}}. Kat', { kat });
};

export const formatDetayLabel = (
    dt: SicakSatisVitrinReyonDetayDto,
    t: (key: string, fallback: string, opts?: Record<string, any>) => string
): string => {
    if (dt.ad && dt.ad.trim()) return dt.ad.trim();
    const parts: string[] = [];
    if (dt.yonAdi) parts.push(dt.yonAdi);
    if (dt.kat && dt.kat > 0) {
        parts.push(t('sicak_satis.vitrin.shelf_level', '{{kat}}. Raf', { kat: dt.kat }));
    }
    if (parts.length > 0) return parts.join(' · ');
    return t('sicak_satis.vitrin.section_fallback', 'Bölüm {{no}}', { no: dt.siraNo + 1 });
};

const SicakSatisReyonNavigator: React.FC<SicakSatisReyonNavigatorProps> = ({
    reyonlar,
    filteredCountByReyonId,
    selectedKat,
    onSelectKat,
    selectedBolge,
    onSelectBolge,
    selectedReyonId,
    onSelectReyon,
    selectedDetayId,
    onSelectDetay,
    totalVisibleProducts
}) => {
    const { t } = useTranslation();

    const distinctKatlar = useMemo(() => {
        const set = new Set<number>();
        reyonlar.forEach((r) => {
            if (r.kat !== null && r.kat !== undefined) {
                set.add(r.kat);
            }
        });
        return Array.from(set).sort((a, b) => (a === -100 ? -1000 : a) - (b === -100 ? -1000 : b));
    }, [reyonlar]);

    const reyonlarInKat = useMemo(() => {
        if (selectedKat === 'all') return reyonlar;
        return reyonlar.filter((r) => r.kat === selectedKat);
    }, [reyonlar, selectedKat]);

    const distinctBolgeler = useMemo(() => {
        const set = new Set<string>();
        reyonlarInKat.forEach((r) => {
            if (r.bolge && r.bolge.trim()) {
                set.add(r.bolge.trim());
            }
        });
        return Array.from(set);
    }, [reyonlarInKat]);

    const visibleReyonlar = useMemo(() => {
        if (selectedBolge === 'all') return reyonlarInKat;
        return reyonlarInKat.filter((r) => (r.bolge || '').trim() === selectedBolge);
    }, [reyonlarInKat, selectedBolge]);

    const activeReyon = useMemo(
        () =>
            selectedReyonId === 'all'
                ? null
                : visibleReyonlar.find((r) => r.id === selectedReyonId) || null,
        [visibleReyonlar, selectedReyonId]
    );

    if (reyonlar.length === 0) return null;

    return (
        <div className="ssv-reyon-nav">
            {(distinctKatlar.length > 1 || distinctBolgeler.length > 1) && (
                <div className="ssv-reyon-subrow">
                    {distinctKatlar.length > 1 && (
                        <div className="ssv-pill-group">
                            <span className="ssv-pill-group-label">
                                <Building2 size={13} />
                                {t('sicak_satis.vitrin.floor_label', 'Kat')}:
                            </span>
                            <BaseButton
                                variant={selectedKat === 'all' ? 'primary' : 'outline'}
                                className={`ssv-pill-btn is-sm ${selectedKat === 'all' ? 'is-active' : ''}`}
                                text={t('sicak_satis.vitrin.all_label', 'Tümü')}
                                onClick={() => onSelectKat('all')}
                            />
                            {distinctKatlar.map((kat) => (
                                <BaseButton
                                    key={kat}
                                    variant={selectedKat === kat ? 'primary' : 'outline'}
                                    className={`ssv-pill-btn is-sm ${selectedKat === kat ? 'is-active' : ''}`}
                                    text={formatKatLabel(kat, t)}
                                    onClick={() => onSelectKat(kat)}
                                />
                            ))}
                        </div>
                    )}

                    {distinctBolgeler.length > 1 && (
                        <div className="ssv-pill-group">
                            <span className="ssv-pill-group-label">
                                <MapPin size={13} />
                                {t('sicak_satis.vitrin.zone_label', 'Bölge')}:
                            </span>
                            <BaseButton
                                variant={selectedBolge === 'all' ? 'primary' : 'outline'}
                                className={`ssv-pill-btn is-sm ${selectedBolge === 'all' ? 'is-active' : ''}`}
                                text={t('sicak_satis.vitrin.all_label', 'Tümü')}
                                onClick={() => onSelectBolge('all')}
                            />
                            {distinctBolgeler.map((bolge) => (
                                <BaseButton
                                    key={bolge}
                                    variant={selectedBolge === bolge ? 'primary' : 'outline'}
                                    className={`ssv-pill-btn is-sm ${selectedBolge === bolge ? 'is-active' : ''}`}
                                    text={bolge}
                                    onClick={() => onSelectBolge(bolge)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}

            <div className="ssv-reyon-strip" role="navigation" aria-label={t('sicak_satis.vitrin.reyons_aria', 'Mağaza reyonları')}>
                <BaseButton
                    variant={selectedReyonId === 'all' ? 'primary' : 'outline'}
                    className={`ssv-reyon-pill ${selectedReyonId === 'all' ? 'is-active' : ''}`}
                    text={`${t('sicak_satis.vitrin.all_reyons', 'Tüm Reyonlar')} (${totalVisibleProducts})`}
                    onClick={() => onSelectReyon('all')}
                />
                {visibleReyonlar.map((reyon, idx) => {
                    const count = filteredCountByReyonId.get(reyon.id) ?? 0;
                    const isSelected = selectedReyonId === reyon.id;
                    const orderNo = String(idx + 1).padStart(2, '0');
                    const rafSuffix =
                        reyon.rafKati && reyon.rafKati > 0
                            ? ` · ${t('sicak_satis.vitrin.shelf_level', '{{kat}}. Raf', { kat: reyon.rafKati })}`
                            : '';

                    return (
                        <BaseButton
                            key={reyon.id}
                            variant={isSelected ? 'primary' : 'outline'}
                            className={`ssv-reyon-pill ${isSelected ? 'is-active' : ''} ${count === 0 ? 'is-empty' : ''}`}
                            text={`${orderNo}. ${reyon.ad}${rafSuffix} (${count})`}
                            title={[
                                reyon.kat !== null && reyon.kat !== undefined ? formatKatLabel(reyon.kat, t) : '',
                                reyon.konumAdi || '',
                                reyon.bolge || ''
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                            onClick={() => onSelectReyon(reyon.id)}
                        />
                    );
                })}
            </div>

            {activeReyon && activeReyon.detaylar.length > 0 && (
                <div className="ssv-reyon-detail-strip">
                    <span className="ssv-pill-group-label">
                        <Compass size={13} />
                        {t('sicak_satis.vitrin.sub_shelf_label', 'Alt Bölüm')}:
                    </span>
                    <BaseButton
                        variant={selectedDetayId === 'all' ? 'primary' : 'outline'}
                        className={`ssv-pill-btn is-sm ${selectedDetayId === 'all' ? 'is-active' : ''}`}
                        text={t('sicak_satis.vitrin.all_label', 'Tümü')}
                        onClick={() => onSelectDetay('all')}
                    />
                    {activeReyon.detaylar.map((dt) => {
                        const isSelected = selectedDetayId === dt.id;
                        return (
                            <BaseButton
                                key={dt.id}
                                variant={isSelected ? 'primary' : 'outline'}
                                className={`ssv-pill-btn is-sm ${isSelected ? 'is-active' : ''}`}
                                text={`${formatDetayLabel(dt, t)} (${dt.urunSayisi})`}
                                onClick={() => onSelectDetay(dt.id)}
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default SicakSatisReyonNavigator;
