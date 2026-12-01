/**
 * Webakus ERP - Sıcak Satış Kompakt Belge & Geçerlilik Şeridi (SicakSatisBelgeBanner.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Stepper altında tek satırda Teklif No, Geçerlilik Aralığı (Tarih - Son Geçerlilik), eşleşen fiyat listesi
 *   ve Para Birimi özetini sunar.
 * - Tıklandığında (veya ActionMenu'den açıldığında) satır içi genişleyerek:
 *   - BaseInput (Teklif No - otomatik numarada kilitli)
 *   - DateRangeInput (Teklif Tarihi & Son Geçerlilik Tarihi — Tarih Aralığı Standardı)
 *   - ParaBirimiSelector (Para Birimi)
 *   alanlarını düzenlemeye açar.
 * - Geçerli satış fiyat listesinin bitiş tarihini otomatik tespit edip geçerlilik tarihine uygular.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
    FileText,
    Calendar,
    Clock,
    Sparkles,
    RefreshCw,
    ChevronDown,
    ChevronUp,
    Coins,
    AlertCircle
} from 'lucide-react';
import {
    BaseInput,
    BaseButton,
    DateRangeInput,
    ParaBirimiSelector,
    FieldError
} from '@akalin/ui';
import httpClient from '../services/httpClient';
import { SicakSatisTeklifFormData } from '../defaults/sicakSatisTeklifDefaultValue';
import { SicakSatisBaglamDto } from '../dtos/SatisBelgeleriDto';

export interface SicakSatisBelgeBannerProps {
    formData: SicakSatisTeklifFormData;
    onMasterChange: (field: string, value: any) => void;
    errors: Record<string, string>;
    baglam: SicakSatisBaglamDto;
    currencySymbol: string;
    isExpanded: boolean;
    onToggleExpanded: () => void;
    isEditMode?: boolean;
}

interface MatchedPriceListInfo {
    id: number;
    belgeNo: string;
    tanimAdi: string;
    bitisTarihi?: string | null;
    kampanyaMi: boolean;
}

export const SicakSatisBelgeBanner: React.FC<SicakSatisBelgeBannerProps> = ({
    formData,
    onMasterChange,
    errors,
    baglam,
    currencySymbol,
    isExpanded,
    onToggleExpanded,
    isEditMode = false
}) => {
    const { t } = useTranslation();

    const [priceLists, setPriceLists] = useState<any[]>([]);
    const [matchedPriceList, setMatchedPriceList] = useState<MatchedPriceListInfo | null>(null);
    const [hasManualEdit, setHasManualEdit] = useState<boolean>(isEditMode);
    const autoSyncedDateRef = useRef<string | null>(null);

    // Aktif fiyat listelerini çek
    useEffect(() => {
        let isMounted = true;
        httpClient
            .get<any[]>('/api/FiyatListeleri')
            .then((res) => {
                if (!isMounted) return;
                setPriceLists(Array.isArray(res.data) ? res.data : []);
            })
            .catch((err) => {
                console.error('Fiyat listeleri yüklenirken hata oluştu:', err);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    // Teklif tarihine göre geçerli satış fiyat listesini tespit et ve geçerlilik tarihini öner
    useEffect(() => {
        if (!priceLists || priceLists.length === 0 || !formData.tarih) return;

        const offerDate = formData.tarih;

        const matching = priceLists.filter((list) => {
            const isSales = list.fiyatListesiTanimi?.fiyatTuru !== 2;
            if (!isSales) return false;

            if (list.baslangicTarihi) {
                const startStr = list.baslangicTarihi.split('T')[0];
                if (startStr > offerDate) return false;
            }
            if (list.bitisTarihi) {
                const endStr = list.bitisTarihi.split('T')[0];
                if (endStr < offerDate) return false;
            }
            return true;
        });

        matching.sort((a, b) => {
            if (a.kampanyaMi && !b.kampanyaMi) return -1;
            if (!a.kampanyaMi && b.kampanyaMi) return 1;
            return (b.id || 0) - (a.id || 0);
        });

        const bestMatch = matching[0];
        if (bestMatch) {
            const tanimAdi = bestMatch.fiyatListesiTanimi?.ad || bestMatch.belgeNo || '';
            const bitisDateStr = bestMatch.bitisTarihi ? bestMatch.bitisTarihi.split('T')[0] : null;

            setMatchedPriceList({
                id: bestMatch.id,
                belgeNo: bestMatch.belgeNo,
                tanimAdi,
                bitisTarihi: bitisDateStr,
                kampanyaMi: !!bestMatch.kampanyaMi
            });

            if (
                bitisDateStr &&
                !isEditMode &&
                (!formData.gecerlilikTarihi ||
                    (!hasManualEdit &&
                        (!autoSyncedDateRef.current || formData.gecerlilikTarihi === autoSyncedDateRef.current)))
            ) {
                autoSyncedDateRef.current = bitisDateStr;
                if (formData.gecerlilikTarihi !== bitisDateStr) {
                    onMasterChange('gecerlilikTarihi', bitisDateStr);
                }
            }
        } else {
            setMatchedPriceList(null);
        }
    }, [formData.tarih, priceLists, hasManualEdit, isEditMode]);

    const handleApplyPriceListDate = () => {
        if (matchedPriceList?.bitisTarihi) {
            const dateStr = matchedPriceList.bitisTarihi.split('T')[0];
            autoSyncedDateRef.current = dateStr;
            setHasManualEdit(false);
            onMasterChange('gecerlilikTarihi', dateStr);
        }
    };

    const durationDays = useMemo(() => {
        if (!formData.tarih || !formData.gecerlilikTarihi) return null;
        const start = new Date(formData.tarih).getTime();
        const end = new Date(formData.gecerlilikTarihi).getTime();
        return Math.round((end - start) / (1000 * 60 * 60 * 24));
    }, [formData.tarih, formData.gecerlilikTarihi]);

    const formatDisplayDate = (d?: string | null) => {
        if (!d) return '-';
        try {
            const parts = d.split('T')[0].split('-');
            if (parts.length === 3) {
                return `${parts[2]}.${parts[1]}.${parts[0]}`;
            }
            return new Date(d).toLocaleDateString('tr-TR');
        } catch {
            return d;
        }
    };

    const hasMetaError = Boolean(errors.belgeNo || errors.tarih || errors.gecerlilikTarihi);
    const displayDocNo =
        formData.belgeNo ||
        (baglam.otomatikNumaraVerilsinMi
            ? t('orders.auto_number_placeholder', '[OTOMATIK]')
            : t('sicak_satis.not_set', 'Girilmedi'));

    return (
        <div className={`sicak-satis-doc-banner ${isExpanded ? 'is-expanded' : ''} ${hasMetaError ? 'has-error' : ''}`}>
            {/* TEK SATIRLIK ÖZET ŞERİDİ */}
            <div className="sicak-satis-doc-banner-summary" onClick={onToggleExpanded}>
                <div className="sicak-satis-doc-banner-chips">
                    <div className="sicak-satis-doc-meta-item">
                        <FileText size={14} className="sicak-satis-doc-meta-icon" />
                        <span className="sicak-satis-doc-meta-label sicak-satis-doc-hide-mobile">
                            {t('sicak_satis.quote_no', 'Teklif No')}:
                        </span>
                        <strong className="sicak-satis-doc-meta-value">{displayDocNo}</strong>
                    </div>

                    <span className="sicak-satis-doc-meta-sep" />

                    <div className="sicak-satis-doc-meta-item">
                        <Calendar size={14} className="sicak-satis-doc-meta-icon sicak-satis-doc-hide-mobile" />
                        <span className="sicak-satis-doc-meta-label sicak-satis-doc-hide-mobile">
                            {t('sicak_satis.validity_range_short', 'Geçerlilik')}:
                        </span>
                        <strong className="sicak-satis-doc-meta-value sicak-satis-doc-date-range-text">
                            {formatDisplayDate(formData.tarih)} – {formatDisplayDate(formData.gecerlilikTarihi)}
                        </strong>
                        {durationDays !== null && (
                            <span
                                className={`sicak-satis-validity-status-pill ${
                                    durationDays >= 0 ? 'valid' : 'expired'
                                }`}
                            >
                                {durationDays >= 0 ? (
                                    <>
                                        <Clock size={11} />
                                        <span>
                                            {t('sicak_satis.validity_days_badge', '{{days}} Gün', {
                                                days: durationDays
                                            })}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <AlertCircle size={11} />
                                        <span>
                                            {t('sicak_satis.validity_expired_badge', 'Geçersiz Tarih')}
                                        </span>
                                    </>
                                )}
                            </span>
                        )}
                    </div>

                    {matchedPriceList && (
                        <>
                            <span className="sicak-satis-doc-meta-sep hide-on-tablet" />
                            <div className="sicak-satis-doc-meta-item hide-on-tablet">
                                <Sparkles size={13} className="sicak-satis-doc-meta-icon accent" />
                                <span className="sicak-satis-doc-meta-label">
                                    {t('sicak_satis.price_list_short', 'Fiyat Listesi')}:
                                </span>
                                <span className="sicak-satis-doc-meta-value">{matchedPriceList.tanimAdi}</span>
                            </div>
                        </>
                    )}

                    <span className="sicak-satis-doc-meta-sep" />

                    <div className="sicak-satis-doc-meta-item">
                        <Coins size={14} className="sicak-satis-doc-meta-icon sicak-satis-doc-hide-mobile" />
                        <strong className="sicak-satis-doc-meta-value">
                            {formData.paraBirimi || 'TRY'} ({currencySymbol})
                        </strong>
                    </div>
                </div>

                <div
                    className="sicak-satis-doc-banner-toggle"
                    onClick={(e) => e.stopPropagation()}
                >
                    <BaseButton
                        variant="outline"
                        className="sicak-satis-compact-btn"
                        onClick={onToggleExpanded}
                        icon={isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        iconPosition="right"
                        text={
                            isExpanded
                                ? t('sicak_satis.hide_doc_meta', 'Gizle')
                                : t('sicak_satis.edit_doc_meta', 'Belge Bilgileri')
                        }
                    />
                </div>
            </div>

            {/* AÇILIR DÜZENLEME PANELİ */}
            {isExpanded && (
                <div className="sicak-satis-doc-banner-editor">
                    <div className="sicak-satis-doc-editor-grid">
                        {/* 1. Teklif No */}
                        <div className="sicak-satis-doc-editor-field">
                            <label className="sicak-satis-mini-label" htmlFor="teklifBelgeNo">
                                {t('sicak_satis.quote_no', 'Teklif No')}
                                {!baglam.otomatikNumaraVerilsinMi && <span className="text-danger"> *</span>}
                            </label>
                            <BaseInput
                                id="teklifBelgeNo"
                                name="belgeNo"
                                icon={<FileText size={15} />}
                                value={formData.belgeNo || ''}
                                onChange={(e) => onMasterChange('belgeNo', e.target.value)}
                                disabled={baglam.otomatikNumaraVerilsinMi}
                                error={Boolean(errors.belgeNo)}
                                placeholder={
                                    baglam.otomatikNumaraVerilsinMi
                                        ? t('orders.auto_number_placeholder', '[OTOMATIK]')
                                        : t('sicak_satis.quote_no_placeholder', 'Teklif No Giriniz')
                                }
                            />
                            <FieldError error={errors.belgeNo} />
                        </div>

                        {/* 2. Teklif Tarihi & Son Geçerlilik Tarihi (DateRangeInput Standardı) */}
                        <div className="sicak-satis-doc-editor-field sicak-satis-doc-editor-field-wide">
                            <div className="sicak-satis-field-header-row">
                                <label className="sicak-satis-mini-label">
                                    {t('sicak_satis.quote_date_range_label', 'Teklif Tarihi — Son Geçerlilik Tarihi')}
                                    <span className="text-danger"> *</span>
                                </label>
                                {hasManualEdit && matchedPriceList?.bitisTarihi && (
                                    <BaseButton
                                        variant="outline"
                                        className="sicak-satis-inline-link-btn"
                                        onClick={handleApplyPriceListDate}
                                        icon={<RefreshCw size={12} />}
                                        text={t(
                                            'sicak_satis.apply_price_list_date',
                                            'Fiyat Listesi Bitişini Uygula'
                                        )}
                                    />
                                )}
                            </div>
                            <DateRangeInput
                                baslangicTarihi={formData.tarih}
                                bitisTarihi={formData.gecerlilikTarihi}
                                baslangicName="tarih"
                                bitisName="gecerlilikTarihi"
                                placeholderBaslangic={t('common.date', 'Teklif Tarihi')}
                                placeholderBitis={t('sicak_satis.validity_end_date', 'Son Geçerlilik Tarihi')}
                                errorBaslangic={Boolean(errors.tarih)}
                                errorBitis={Boolean(errors.gecerlilikTarihi)}
                                onChange={(startDate, endDate) => {
                                    if (startDate !== formData.tarih) {
                                        onMasterChange('tarih', startDate);
                                    }
                                    if (endDate !== formData.gecerlilikTarihi) {
                                        setHasManualEdit(true);
                                        onMasterChange('gecerlilikTarihi', endDate);
                                    }
                                }}
                                required
                            />
                            <FieldError error={errors.tarih || errors.gecerlilikTarihi} />
                        </div>

                        {/* 3. Para Birimi */}
                        <div className="sicak-satis-doc-editor-field">
                            <label className="sicak-satis-mini-label">
                                {t('common.currency', 'Para Birimi')}
                            </label>
                            <ParaBirimiSelector
                                value={formData.paraBirimi || 'TRY'}
                                onChange={(val, raw) => {
                                    const code = raw?.kod || (typeof val === 'string' ? val : 'TRY');
                                    onMasterChange('paraBirimi', code);
                                }}
                                clearable={false}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SicakSatisBelgeBanner;
