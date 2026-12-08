/**
 * Webakus ERP - Sipariş Kampanya Analiz Modalı (SiparisKampanyaAnalizModal)
 * Siparişteki sepet kalemlerine göre uygulanabilir çoklu kampanyaları (Tekil Fiyat Farkı + Set/Bundle +
 * Koşullu Hediye + Üretici Kargolu Hediye + Kuponlu Aile Bakanlığı / Takas Programları) analiz eder ve uygular.
 */
import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseButton, BaseInput, BaseSwitch, TabLayout, BasePopup } from '@akalin/ui';
import {
    CheckCircle2,
    AlertCircle,
    Lightbulb,
    XCircle,
    Gift,
    Sparkles,
    Tag,
    ArrowRight,
    Loader2,
    Trash2,
    KeyRound,
    Truck,
    Banknote,
    Layers
} from 'lucide-react';
import { type SiparisKampanyaAnalizSonucuDto, type KampanyaDegerlendirmeSonucuDto } from '@akalin/product_module';

interface SiparisKampanyaAnalizModalProps {
    isOpen: boolean;
    onClose: () => void;
    analizSonucu: SiparisKampanyaAnalizSonucuDto | null;
    isLoading: boolean;
    onKampanyaUygula: (kampanya: KampanyaDegerlendirmeSonucuDto) => void;
    onCokluKampanyaUygula?: (kampanyalar: KampanyaDegerlendirmeSonucuDto[]) => void;
    uygulananKampanya?: KampanyaDegerlendirmeSonucuDto | null;
    uygulananKampanyaIdleri?: number[];
    onKampanyaKaldir?: (kampanya: KampanyaDegerlendirmeSonucuDto) => void;
    kuponKodu?: string;
    onKuponKoduChange?: (kod: string) => void;
    manuelAktifKampanyaIdleri?: number[];
    onManuelAktivasyonToggle?: (kampanyaId: number, active: boolean) => void;
}

const formatMoney = (val?: number | null) =>
    Number(val || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SiparisKampanyaAnalizModal: React.FC<SiparisKampanyaAnalizModalProps> = ({
    isOpen,
    onClose,
    analizSonucu,
    isLoading,
    onKampanyaUygula,
    onCokluKampanyaUygula,
    uygulananKampanya,
    uygulananKampanyaIdleri,
    onKampanyaKaldir,
    kuponKodu = '',
    onKuponKoduChange,
    manuelAktifKampanyaIdleri = [],
    onManuelAktivasyonToggle
}) => {
    const { t } = useTranslation();
    const [activeTabId, setActiveTabId] = useState<string | number>('uygulanabilir');
    const [localKupon, setLocalKupon] = useState<string>(kuponKodu);

    const appliedIdSet = useMemo(() => {
        const ids = new Set<number>(uygulananKampanyaIdleri || []);
        if (uygulananKampanya?.kampanyaId) {
            ids.add(uygulananKampanya.kampanyaId);
        }
        return ids;
    }, [uygulananKampanya, uygulananKampanyaIdleri]);

    if (!isOpen) return null;

    const uygulanabilirler = analizSonucu?.uygulanabilirKampanyalar || [];
    const uygulanamayanlar = analizSonucu?.uygulanamayanKampanyalar || [];
    const opsiyonelProgramlar = analizSonucu?.opsiyonelProgramKampanyalari || [];

    const uygulanabilirSayisi = uygulanabilirler.length;
    const uygulanamayanSayisi = uygulanamayanlar.length;

    const onerilenKombinasyon = uygulanabilirler.filter((k) => k.onerilenKombinasyondaMi !== false);
    const hasMultiApply = Boolean(onCokluKampanyaUygula && onerilenKombinasyon.length > 0);

    const tabs = [
        {
            id: 'uygulanabilir',
            title: `${t('Uygulanabilir Kampanyalar')} (${uygulanabilirSayisi})`,
            icon: <CheckCircle2 size={16} />
        },
        {
            id: 'uygulanamayan',
            title: `${t('Fırsatlar & Eksik Şartlar')} (${uygulanamayanSayisi})`,
            icon: <AlertCircle size={16} />
        }
    ];

    const renderBenefitSummary = (kampanya: KampanyaDegerlendirmeSonucuDto) => {
        const hakEdisKh = Number(kampanya.kazanilanFirmaHakEdisKdvHaric ?? 0);
        const hakEdisKd = Number(kampanya.kazanilanFirmaHakEdisKdvDahil ?? kampanya.firmaHakEdisTutari ?? 0);
        const isUreticiKargo = kampanya.hediyeKargoSorumlusu === 2;

        let title = '';
        let icon = <Sparkles size={18} />;

        if (kampanya.aksiyonTipi === 4) {
            icon = <Banknote size={18} />;
            title = kampanya.fiyatFarkiKampanyaIsmi
                ? `${t('kampanya_bayi_hakedis_destegi', 'Bayi Hakediş Desteği')} (${kampanya.fiyatFarkiKampanyaIsmi})`
                : t('kampanya_bayi_hakedis_destegi', 'Bayi Hakediş Desteği');
        } else if (kampanya.aksiyonTipi === 6) {
            icon = <Sparkles size={18} />;
            title = t('kampanya_bilgilendirme_promosyon', 'Bilgilendirme / Garanti Promosyonu');
        } else if (kampanya.aksiyonTipi === 3) {
            icon = isUreticiKargo ? <Truck size={18} /> : <Gift size={18} />;
            title = `${t('Hediye Ürün')}: ${kampanya.secilenHediyeUrunAdi || kampanya.hediyeUrunVeHizmetAdi || '-'}`;
        } else if (kampanya.aksiyonTipi === 5) {
            icon = kampanya.secilenHediyeUrunAdi ? <Gift size={18} /> : <Sparkles size={18} />;
            title = kampanya.secilenHediyeUrunAdi
                ? `${t('kampanya_bedelsiz_hediye_secildi', 'Bedelsiz Hediye')}: ${kampanya.secilenHediyeUrunAdi}`
                : `${t('kampanya_alternatif_indirim', 'Alternatif Sabit İndirim')}: ${formatMoney(kampanya.aksiyonDegeri)} ₺ (${kampanya.kdvDahilMi ? t('KDV Dahil') : t('KDV Hariç')})`;
        } else if (kampanya.aksiyonTipi === 1) {
            title = `${t('İndirim Oranı')}: %${kampanya.aksiyonDegeri}`;
        } else {
            title = `${t('Sabit İndirim')}: ${formatMoney(kampanya.aksiyonDegeri)} ₺ (${kampanya.kdvDahilMi ? t('KDV Dahil') : t('KDV Hariç')})`;
        }

        return (
            <div className="kampanya-benefit-box">
                <div className="flex-col gap-4">
                    <div className="flex items-center gap-8">
                        {icon}
                        <span className="kampanya-benefit-title">{title}</span>
                    </div>
                    {isUreticiKargo && (
                        <span className="text-xs text-secondary">
                            {t('kampanya_uretici_kargo_notu', 'Üretici tarafından doğrudan kargolanır (Bayi stokundan düşmez).')}
                        </span>
                    )}
                    {hakEdisKh > 0 && (
                        <span className="text-xs font-medium text-primary">
                            {t('kampanya_bayi_hakedis_kdv_haric', 'Bayi Hakedişi')}: +{formatMoney(hakEdisKh)} ₺ ({t('KDV Hariç')})
                            {hakEdisKd > 0 ? ` / ${formatMoney(hakEdisKd)} ₺ (${t('KDV Dahil')})` : ''}
                        </span>
                    )}
                </div>
                <span className="kampanya-benefit-value">
                    {kampanya.kazanilanIndirimTutari > 0
                        ? `+${formatMoney(kampanya.kazanilanIndirimTutari)} ₺ ${t('İndirim')}`
                        : hakEdisKh > 0
                            ? `+${formatMoney(hakEdisKh)} ₺ ${t('Hakediş')}`
                            : t('kampanya_promosyon_aktif', 'Promosyon')}
                </span>
            </div>
        );
    };

    return (
        <BasePopup
            isOpen={isOpen}
            onClose={onClose}
            title={t('Sipariş Kampanya Analizi')}
            modalSize="lg"
            hideFooter={true}
        >
            <div className="flex-col gap-16">
                {/* Summary Bar */}
                <div className="kampanya-modal-summary">
                    <div className="kampanya-modal-summary-item">
                        <Tag size={16} />
                        <span>{t('Sepet Tutarı')}:</span>
                        <span className="kampanya-modal-summary-value">
                            {formatMoney(analizSonucu?.sepetTutari)} ₺
                        </span>
                    </div>
                    <div className="kampanya-modal-summary-item">
                        <Sparkles size={16} />
                        <span>{t('Aktif Kampanyalar')}:</span>
                        <span className="kampanya-modal-summary-value">
                            {analizSonucu?.toplamAktifKampanyaSayisi || 0}
                        </span>
                    </div>
                    <div className="kampanya-modal-summary-item">
                        <CheckCircle2 size={16} />
                        <span>{t('Kazanılabilir Avantaj')}:</span>
                        <span className="kampanya-modal-summary-value text-success">
                            {uygulanabilirSayisi} {t('Kampanya')}
                        </span>
                    </div>
                </div>

                {/* Kupon / Özel Program Aktivasyon Şeridi (Aile Bakanlığı e-Devlet Kodu / Eskiyi Getir Takas) */}
                {(onKuponKoduChange || opsiyonelProgramlar.length > 0) && (
                    <div className="kampanya-analiz-card">
                        <div className="flex items-center justify-between gap-12 flex-wrap">
                            <div className="flex items-center gap-8">
                                <KeyRound size={16} className="text-primary" />
                                <span className="font-semibold text-13">
                                    {t('kampanya_ozel_program_aktivasyon', 'Özel Program / Kupon Kodu Aktivasyonu')}
                                </span>
                            </div>
                            {onKuponKoduChange && (
                                <div className="flex items-center gap-8">
                                    <BaseInput
                                        type="text"
                                        value={localKupon}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLocalKupon(e.target.value)}
                                        placeholder={t('kampanya_kupon_kodu_placeholder', 'e-Devlet / Aile Bakanlığı Kodu...')}
                                    />
                                    <BaseButton
                                        text={t('kampanya_kodu_uygula', 'Kodu Uygula')}
                                        variant="secondary"
                                        className="btn-sm"
                                        onClick={() => onKuponKoduChange(localKupon.trim())}
                                    />
                                </div>
                            )}
                        </div>

                        {opsiyonelProgramlar.length > 0 && (
                            <div className="flex-col gap-8 mt-8">
                                {opsiyonelProgramlar.map((prog) => {
                                    const isManAktif = manuelAktifKampanyaIdleri.includes(prog.kampanyaId);
                                    return (
                                        <div key={prog.kampanyaId} className="flex items-center justify-between gap-12">
                                            <div className="flex-col">
                                                <span className="text-13 font-medium">{prog.kampanyaAdi}</span>
                                                <span className="text-xs text-secondary">
                                                    {prog.aktivasyonAciklamasi ||
                                                        (prog.aktivasyonTuru === 3
                                                            ? t('kampanya_kupon_bekleniyor', 'Bu kampanyayı aktive etmek için yukarıya e-Devlet indirim kodunu giriniz.')
                                                            : t('kampanya_manuel_onay_bekleniyor', 'Müşteri şartı doğrulandığında anahtarı açarak aktive edebilirsiniz.'))}
                                                </span>
                                            </div>
                                            {prog.aktivasyonTuru === 2 && onManuelAktivasyonToggle && (
                                                <BaseSwitch
                                                    label={t('kampanya_aktive_et', 'Aktive Et')}
                                                    checked={isManAktif}
                                                    onChange={(e) => onManuelAktivasyonToggle(prog.kampanyaId, e.target.checked)}
                                                />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* Çoklu Kampanya Önerilen Kombinasyon Uygula Barı */}
                {hasMultiApply && (
                    <div className="kampanya-benefit-box">
                        <div className="flex-col gap-4">
                            <div className="flex items-center gap-8">
                                <Layers size={18} className="text-primary" />
                                <span className="font-semibold text-14">
                                    {t('kampanya_onerilen_kombinasyon', 'Önerilen Uyumlu Kampanya Kombinasyonu')} ({onerilenKombinasyon.length})
                                </span>
                            </div>
                            <span className="text-xs text-secondary">
                                {t('kampanya_toplam_indirim', 'Müşteri İndirimi')}: <strong>{formatMoney(analizSonucu?.onerilenToplamMusteriIndirimi)} ₺</strong>
                                {' • '}
                                {t('kampanya_toplam_hakedis_kdv_haric', 'Bayi Hakedişi (KDV Hariç)')}: <strong>{formatMoney(analizSonucu?.onerilenToplamFirmaHakEdisKdvHaric)} ₺</strong>
                            </span>
                        </div>
                        <BaseButton
                            text={t('kampanya_tumunu_uygula', 'Tümünü Birlikte Uygula')}
                            icon={<Sparkles size={16} />}
                            variant="primary"
                            onClick={() => {
                                onCokluKampanyaUygula?.(onerilenKombinasyon);
                                onClose();
                            }}
                        />
                    </div>
                )}

                {/* Tabs */}
                <TabLayout
                    tabs={tabs}
                    activeTabId={activeTabId}
                    onChange={setActiveTabId}
                />

                {isLoading ? (
                    <div className="flex justify-center items-center p-32">
                        <Loader2 className="animate-spin text-primary" size={32} />
                    </div>
                ) : (
                    <div className="kampanya-analiz-grid">
                        {/* Tab 1: Uygulanabilir Kampanyalar */}
                        {activeTabId === 'uygulanabilir' && (
                            <>
                                {uygulanabilirSayisi === 0 ? (
                                    <div className="flex-col items-center justify-center p-32 text-center gap-8">
                                        <AlertCircle size={40} className="text-secondary opacity-50" />
                                        <h4 className="m-0 font-semibold">{t('Uygulanabilir kampanya bulunamadı')}</h4>
                                        <p className="text-secondary text-xs m-0">
                                            {t('Mevcut sepetiniz için henüz tüm şartları karşılanan bir kampanya yok. Fırsatlar sekmesine göz atarak eksik şartları tamamlayabilirsiniz.')}
                                        </p>
                                    </div>
                                ) : (
                                    uygulanabilirler.map((kampanya) => {
                                        const isApplied = appliedIdSet.has(kampanya.kampanyaId);
                                        return (
                                            <div key={kampanya.kampanyaId} className="kampanya-analiz-card">
                                                <div className="kampanya-card-header-row">
                                                    <div>
                                                        <h4 className="m-0 font-semibold">{kampanya.kampanyaAdi}</h4>
                                                        <span className="text-secondary text-xs">
                                                            {kampanya.kampanyaKodu} • {kampanya.belgeAdi}
                                                            {kampanya.hakedisSonTarihi
                                                                ? ` • ${t('kampanya_son_tarih_kisa', 'Hakediş Son')}: ${new Date(kampanya.hakedisSonTarihi).toLocaleDateString('tr-TR')}`
                                                                : ''}
                                                        </span>
                                                    </div>
                                                    {isApplied ? (
                                                        <span className="kampanya-badge-applied">
                                                            <Sparkles size={14} />
                                                            {t('Siparişe Uygulandı')}
                                                        </span>
                                                    ) : (
                                                        <span className="kampanya-badge-success">
                                                            <CheckCircle2 size={14} />
                                                            {t('Şartlar Sağlandı')}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Benefit Summary */}
                                                {renderBenefitSummary(kampanya)}

                                                {kampanya.ayniFaturaZorunluMu && (
                                                    <div className="text-xs text-warning">
                                                        {t('kampanya_ayni_fatura_uyari', 'Not: Bu set kampanyasındaki tüm ürünler aynı faturada kesilmelidir.')}
                                                    </div>
                                                )}

                                                {/* Kurallar Listesi */}
                                                {kampanya.kuralDurumlari.length > 0 && (
                                                    <div className="flex-col gap-6">
                                                        <span className="text-xs font-semibold text-secondary">{t('Karşılanan Kurallar')}:</span>
                                                        <ul className="kampanya-neden-list">
                                                            {kampanya.kuralDurumlari.map((kural, idx) => (
                                                                <li key={`${kural.kuralId}_${idx}`} className="kampanya-neden-item text-success">
                                                                    <CheckCircle2 size={14} />
                                                                    <span>{kural.aciklama}</span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}

                                                {/* Action Button */}
                                                <div className="flex justify-end gap-8 mt-8">
                                                    {isApplied ? (
                                                        <BaseButton
                                                            text={t('Kampanyayı Kaldır')}
                                                            icon={<Trash2 size={16} />}
                                                            variant="danger"
                                                            onClick={() => {
                                                                onKampanyaKaldir && onKampanyaKaldir(kampanya);
                                                            }}
                                                        />
                                                    ) : (
                                                        <BaseButton
                                                            text={t('Siparişe Uygula')}
                                                            icon={<ArrowRight size={16} />}
                                                            variant="primary"
                                                            onClick={() => {
                                                                onKampanyaUygula(kampanya);
                                                                if (!onCokluKampanyaUygula) {
                                                                    onClose();
                                                                }
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </>
                        )}

                        {/* Tab 2: Uygulanamayan Kampanyalar & Fırsatlar */}
                        {activeTabId === 'uygulanamayan' && (
                            <>
                                {uygulanamayanSayisi === 0 ? (
                                    <div className="flex-col items-center justify-center p-32 text-center gap-8">
                                        <CheckCircle2 size={40} className="text-success" />
                                        <h4 className="m-0 font-semibold">{t('Tebrikler!')}</h4>
                                        <p className="text-secondary text-xs m-0">
                                            {t('Tüm aktif kampanyaların koşullarını başarıyla sağladınız.')}
                                        </p>
                                    </div>
                                ) : (
                                    uygulanamayanlar.map((kampanya) => (
                                        <div key={kampanya.kampanyaId} className="kampanya-analiz-card">
                                            <div className="kampanya-card-header-row">
                                                <div>
                                                    <h4 className="m-0 font-semibold">{kampanya.kampanyaAdi}</h4>
                                                    <span className="text-secondary text-xs">{kampanya.kampanyaKodu} • {kampanya.belgeAdi}</span>
                                                </div>
                                                <span className="kampanya-badge-warning">
                                                    <AlertCircle size={14} />
                                                    %{kampanya.ilerlemeYuzdesi} {t('Tamamlandı')}
                                                </span>
                                            </div>

                                            {/* Progress Bar */}
                                            <div className="flex-col gap-4">
                                                <div className="kampanya-progress-bar">
                                                    <div
                                                        className="kampanya-progress-fill"
                                                        style={{ width: `${kampanya.ilerlemeYuzdesi}%` }}
                                                    />
                                                </div>
                                            </div>

                                            {/* Neden Sağlanamadı */}
                                            {kampanya.saglanamayanNedenler.length > 0 && (
                                                <div className="flex-col gap-6">
                                                    <span className="text-xs font-semibold text-secondary">{t('Neden Yararlanılamıyor?')}:</span>
                                                    <ul className="kampanya-neden-list">
                                                        {kampanya.saglanamayanNedenler.map((neden, idx) => (
                                                            <li key={idx} className="kampanya-neden-item text-danger">
                                                                <XCircle size={14} />
                                                                <span>{neden}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {/* Nasıl Yararlanırım? */}
                                            {kampanya.nasilYararlanilirOnerileri.length > 0 && (
                                                <div className="kampanya-oneri-box">
                                                    <Lightbulb size={20} className="text-primary flex-shrink-0 mt-2" />
                                                    <div className="flex-col gap-4">
                                                        <span className="text-xs font-bold text-primary">{t('Nasıl Yararlanabilirsiniz?')}:</span>
                                                        {kampanya.nasilYararlanilirOnerileri.map((oneri, idx) => (
                                                            <span key={idx} className="kampanya-oneri-text">
                                                                • {oneri}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </BasePopup>
    );
};

export default SiparisKampanyaAnalizModal;
