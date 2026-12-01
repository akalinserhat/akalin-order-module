/**
 * Webakus ERP - Sıcak Satış Sağ Kokpit Paneli: Ödeme/POS Simülatörü & Pazarlık (SicakSatisPosTaksitPanel.tsx)
 *
 * Başlıca Sorumlulukları:
 * - 1. Adımın sağ sabit/sticky sütununda satıcının müşteriye anlık fiyat ve ödeme planı sunmasını sağlar:
 *   1. Ödeme Planı & POS / Taksit Simülatörü:
 *      - Nakit / Havale (1), Kredi Kartı / POS (2), Tüketici Kredisi (3)
 *      - Aktif POS cihazı seçimi (BaseDropdownSecici), taksit chip'leri ve aylık taksit tutarı
 *      - Vade farkını müşteriye yansıtma (BaseSwitch + YuzdelikInput) veya peşin fiyatına taksit
 *   2. Pazarlık, Kampanya & Müşteri Avantajları:
 *      - Uygulanabilir kampanya butonu ve seçili kampanyayı kaldırma
 *      - Liste toplamı, satır iskontoları, kampanya indirimi kırılımı
 *      - Ek pazarlık indirimi (CurrencyInput) & Hedef Net Tutar düz hesap yuvarlama + hızlı yuvarlama önerileri
 *      - Müşterinin toplam kazancı ve Nihai Ödenecek Tutar özeti
 */

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Tag,
    Sparkles,
    TrendingDown,
    Calculator,
    Gift,
    CreditCard,
    Banknote,
    Landmark,
    X,
    Check
} from 'lucide-react';
import {
    BaseButton,
    BaseDropdownSecici,
    BaseSwitch,
    CurrencyInput,
    YuzdelikInput,
    type DropdownOption
} from '@akalin/ui';
import { SicakSatisPosCihazDto } from '../dtos/SatisBelgeleriDto';
import { SicakSatisTeklifSecenegiState } from '../defaults/sicakSatisTeklifDefaultValue';

export interface SicakSatisPosTaksitPanelProps {
    activeSecenek: SicakSatisTeklifSecenegiState;
    currencySymbol: string;
    listeToplam: number;
    satirIskontoToplam: number;
    araToplam: number;
    netSatisToplam: number;
    vadeFarkiTutari: number;
    taksitliToplam: number;
    toplamMusteriKazanci: number;
    posCihazlari: SicakSatisPosCihazDto[];
    onEkPazarlikChange: (tutar: number) => void;
    onHedefNetTutarApply: (hedefNet: number) => void;
    onHedefNetInputChange: (val: string) => void;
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
    onOpenKampanyaModal: () => void;
    onKampanyaKaldir: () => void;
    uygulanabilirKampanyaSayisi: number;
}

const CONSUMER_LOAN_INSTALLMENTS = [6, 12, 18, 24, 36];

const SicakSatisPosTaksitPanel: React.FC<SicakSatisPosTaksitPanelProps> = ({
    activeSecenek,
    currencySymbol,
    listeToplam,
    satirIskontoToplam,
    araToplam,
    netSatisToplam,
    vadeFarkiTutari,
    taksitliToplam,
    toplamMusteriKazanci,
    posCihazlari,
    onEkPazarlikChange,
    onHedefNetTutarApply,
    onHedefNetInputChange,
    onOdemeTuruChange,
    onPosTaksitSelect,
    onToggleVadeFarkiYansit,
    onMusteriVadeFarkiOranChange,
    onOpenKampanyaModal,
    onKampanyaKaldir,
    uygulanabilirKampanyaSayisi
}) => {
    const { t } = useTranslation();

    const formatMoney = (val: number) =>
        (val || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const kazancOrani = listeToplam > 0 ? Math.min(100, (toplamMusteriKazanci / listeToplam) * 100) : 0;

    // Seçili POS Cihazı
    const selectedPos = useMemo(() => {
        if (!posCihazlari || posCihazlari.length === 0) return null;
        return (
            posCihazlari.find((p) => p.posCihazId === activeSecenek.secilenPosCihazId) ||
            posCihazlari[0]
        );
    }, [posCihazlari, activeSecenek.secilenPosCihazId]);

    const posDropdownOptions = useMemo<DropdownOption[]>(() => {
        return (posCihazlari || []).map((pos) => ({
            id: pos.posCihazId,
            label: (
                <div className="flex-row items-center justify-between gap-8 w-full">
                    <span className="font-semibold text-primary">{pos.posCihazAdi}</span>
                    {pos.bankaAdi && pos.bankaAdi !== pos.posCihazAdi && (
                        <span className="text-11 text-secondary">{pos.bankaAdi}</span>
                    )}
                </div>
            ),
            searchText: `${pos.posCihazAdi} ${pos.bankaAdi || ''}`,
            rawValue: pos
        }));
    }, [posCihazlari]);

    const handlePosDeviceChange = (posId: any) => {
        const found = posCihazlari.find((p) => Number(p.posCihazId) === Number(posId));
        if (!found) return;
        const matchingTaksit =
            found.taksitler?.find((tk) => tk.taksitSayisi === activeSecenek.secilenTaksitSayisi) ||
            found.taksitler?.[0];

        const bankaOran = Number(matchingTaksit?.bankaKesintiOrani || 0);
        const musteriOran = activeSecenek.vadeFarkiniMusteriyeYansit
            ? Number(matchingTaksit?.musteriVadeFarkiOrani || bankaOran)
            : Number(matchingTaksit?.musteriVadeFarkiOrani || 0);

        onPosTaksitSelect(
            found.posCihazId,
            found.posCihazAdi,
            matchingTaksit?.taksitSayisi || 1,
            musteriOran,
            bankaOran,
            activeSecenek.vadeFarkiniMusteriyeYansit
        );
    };

    // Düz hesap hızlı yuvarlama önerileri (netSatisToplam > 200 ise en yakın temiz tutarlar)
    const quickRoundTargets = useMemo(() => {
        const kampanyaSonrasi = Math.max(0, araToplam - (activeSecenek.kampanyaIndirimTutari || 0));
        if (kampanyaSonrasi < 200) return [];
        const candidates = new Set<number>();
        const stepSmall = kampanyaSonrasi >= 10000 ? 500 : 100;
        const stepLarge = kampanyaSonrasi >= 20000 ? 1000 : 500;

        const r1 = Math.floor(netSatisToplam / stepSmall) * stepSmall;
        const r2 = Math.floor(netSatisToplam / stepLarge) * stepLarge;
        const r3 = r2 > stepLarge ? r2 - stepLarge : 0;

        [r1, r2, r3].forEach((val) => {
            if (val > 0 && val < netSatisToplam && val <= kampanyaSonrasi) {
                candidates.add(val);
            }
        });

        return Array.from(candidates).sort((a, b) => b - a).slice(0, 3);
    }, [araToplam, activeSecenek.kampanyaIndirimTutari, netSatisToplam]);

    const hedefNetNumeric = Number(activeSecenek.hedefNetTutarInput) || 0;
    const isInstallmentMode = activeSecenek.odemeTuru === 2 || activeSecenek.odemeTuru === 3;
    const finalPayable = isInstallmentMode ? taksitliToplam : netSatisToplam;
    const monthlyPayment =
        isInstallmentMode && activeSecenek.secilenTaksitSayisi > 1
            ? finalPayable / activeSecenek.secilenTaksitSayisi
            : finalPayable;

    return (
        <div className="sicak-satis-right-cockpit">
            {/* 1. ÖDEME PLANI & POS / TAKSİT SİMÜLATÖRÜ KARTI */}
            <div className="sicak-satis-panel-card">
                <div className="sicak-satis-panel-header compact">
                    <div className="sicak-satis-panel-title-group">
                        <span className="sicak-satis-panel-icon primary">
                            <CreditCard size={16} />
                        </span>
                        <div>
                            <h4 className="sicak-satis-panel-title">
                                {t('sicak_satis.payment_and_pos_title', 'Ödeme & Taksit Planı')}
                            </h4>
                            <p className="sicak-satis-panel-subtitle">
                                {t(
                                    'sicak_satis.payment_and_pos_subtitle',
                                    'Ödeme türü ve taksit seçimi kârlılığı anlık hesaplar'
                                )}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Ödeme Türü Seçimi (Nakit / Kredi Kartı / Tüketici Kredisi) */}
                <div className="sicak-satis-payment-type-grid">
                    <BaseButton
                        variant={activeSecenek.odemeTuru === 1 ? 'primary' : 'outline'}
                        className={`sicak-satis-pay-type-btn ${activeSecenek.odemeTuru === 1 ? 'is-active' : ''}`}
                        onClick={() => onOdemeTuruChange(1)}
                        icon={<Banknote size={15} />}
                        text={t('sicak_satis.payment_cash_short', 'Nakit / Havale')}
                    />
                    <BaseButton
                        variant={activeSecenek.odemeTuru === 2 ? 'primary' : 'outline'}
                        className={`sicak-satis-pay-type-btn ${activeSecenek.odemeTuru === 2 ? 'is-active' : ''}`}
                        onClick={() => onOdemeTuruChange(2)}
                        icon={<CreditCard size={15} />}
                        text={t('sicak_satis.payment_card_short', 'Kredi Kartı')}
                    />
                    <BaseButton
                        variant={activeSecenek.odemeTuru === 3 ? 'primary' : 'outline'}
                        className={`sicak-satis-pay-type-btn ${activeSecenek.odemeTuru === 3 ? 'is-active' : ''}`}
                        onClick={() => onOdemeTuruChange(3)}
                        icon={<Landmark size={15} />}
                        text={t('sicak_satis.payment_loan_short', 'Kredi')}
                    />
                </div>

                {/* KREDİ KARTI / POS SİMÜLATÖRÜ */}
                {activeSecenek.odemeTuru === 2 && (
                    <div className="sicak-satis-pos-body">
                        {posCihazlari.length > 0 ? (
                            <>
                                <div className="sicak-satis-pos-select-row">
                                    <label className="sicak-satis-mini-label">
                                        {t('sicak_satis.pos_terminal_label', 'POS Cihazı / Banka')}
                                    </label>
                                    <BaseDropdownSecici
                                        id="sicakSatisPosSecici"
                                        value={selectedPos?.posCihazId ?? null}
                                        options={posDropdownOptions}
                                        displayText={
                                            selectedPos
                                                ? `${selectedPos.posCihazAdi}${selectedPos.bankaAdi && selectedPos.bankaAdi !== selectedPos.posCihazAdi ? ` (${selectedPos.bankaAdi})` : ''}`
                                                : ''
                                        }
                                        onChange={handlePosDeviceChange}
                                        clearable={false}
                                        autoFocusNext={false}
                                        placeholder={t('sicak_satis.select_pos_placeholder', 'POS seçiniz...')}
                                    />
                                </div>

                                {/* Taksit Seçenekleri Chip Izgarası */}
                                {selectedPos && selectedPos.taksitler && selectedPos.taksitler.length > 0 && (
                                    <div className="sicak-satis-installment-grid">
                                        {selectedPos.taksitler.map((taksit) => {
                                            const isSelected =
                                                activeSecenek.secilenTaksitSayisi === taksit.taksitSayisi;
                                            const effectiveVadeOran = activeSecenek.vadeFarkiniMusteriyeYansit
                                                ? Number(taksit.musteriVadeFarkiOrani || taksit.bankaKesintiOrani || 0)
                                                : Number(taksit.musteriVadeFarkiOrani || 0);
                                            const simTotal = netSatisToplam * (1 + effectiveVadeOran / 100);
                                            const simMonthly =
                                                taksit.taksitSayisi > 1 ? simTotal / taksit.taksitSayisi : simTotal;

                                            return (
                                                <BaseButton
                                                    key={taksit.taksitSayisi}
                                                    variant={isSelected ? 'primary' : 'outline'}
                                                    className={`sicak-satis-taksit-chip ${isSelected ? 'is-selected' : ''}`}
                                                    onClick={() => {
                                                        const bankaOran = Number(taksit.bankaKesintiOrani || 0);
                                                        const musteriOran = activeSecenek.vadeFarkiniMusteriyeYansit
                                                            ? Number(taksit.musteriVadeFarkiOrani || bankaOran)
                                                            : Number(taksit.musteriVadeFarkiOrani || 0);
                                                        onPosTaksitSelect(
                                                            selectedPos.posCihazId,
                                                            selectedPos.posCihazAdi,
                                                            taksit.taksitSayisi,
                                                            musteriOran,
                                                            bankaOran,
                                                            activeSecenek.vadeFarkiniMusteriyeYansit
                                                        );
                                                    }}
                                                >
                                                    <div className="sicak-satis-taksit-chip-inner">
                                                        <div className="sicak-satis-taksit-chip-top">
                                                            <strong>
                                                                {taksit.taksitSayisi === 1
                                                                    ? t('sicak_satis.single_payment', 'Tek Çekim')
                                                                    : t('sicak_satis.installment_count_label', '{{count}} Taksit', {
                                                                          count: taksit.taksitSayisi
                                                                      })}
                                                            </strong>
                                                            {isSelected && <Check size={12} />}
                                                        </div>
                                                        <span className="sicak-satis-taksit-chip-monthly">
                                                            {taksit.taksitSayisi > 1
                                                                ? `${formatMoney(simMonthly)} ${currencySymbol}/${t('sicak_satis.month_short', 'Ay')}`
                                                                : `${formatMoney(simTotal)} ${currencySymbol}`}
                                                        </span>
                                                    </div>
                                                </BaseButton>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Vade Farkını Müşteriye Yansıtma Anahtarı */}
                                <div className="sicak-satis-vade-reflect-box">
                                    <BaseSwitch
                                        checked={Boolean(activeSecenek.vadeFarkiniMusteriyeYansit)}
                                        onChange={(e) => onToggleVadeFarkiYansit(e.target.checked)}
                                        label={
                                            <span className="sicak-satis-vade-switch-label">
                                                {t(
                                                    'sicak_satis.reflect_maturity_diff',
                                                    'Vade farkını müşteriye yansıt'
                                                )}
                                            </span>
                                        }
                                    />

                                    {activeSecenek.vadeFarkiniMusteriyeYansit && (
                                        <div className="sicak-satis-vade-rate-row">
                                            <span className="sicak-satis-mini-label">
                                                {t('sicak_satis.customer_maturity_rate', 'Müşteri Vade Farkı (%)')}
                                            </span>
                                            <div className="sicak-satis-vade-input-wrap">
                                                <YuzdelikInput
                                                    value={activeSecenek.musteriVadeFarkiOrani || 0}
                                                    onChange={(e) =>
                                                        onMusteriVadeFarkiOranChange(
                                                            Math.max(0, Number(e.target.value || 0))
                                                        )
                                                    }
                                                    decimalPlaces={2}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="sicak-satis-pos-empty-hint">
                                {t(
                                    'sicak_satis.no_pos_configured_hint',
                                    'Tanımlı aktif POS cihazı bulunamadı. Tek çekim olarak hesaplanıyor.'
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* TÜKETİCİ KREDİSİ PLANI */}
                {activeSecenek.odemeTuru === 3 && (
                    <div className="sicak-satis-pos-body">
                        <div className="sicak-satis-installment-grid">
                            {CONSUMER_LOAN_INSTALLMENTS.map((ay) => {
                                const isSelected = activeSecenek.secilenTaksitSayisi === ay;
                                const simTotal =
                                    netSatisToplam * (1 + (activeSecenek.musteriVadeFarkiOrani || 0) / 100);
                                return (
                                    <BaseButton
                                        key={ay}
                                        variant={isSelected ? 'primary' : 'outline'}
                                        className={`sicak-satis-taksit-chip ${isSelected ? 'is-selected' : ''}`}
                                        onClick={() =>
                                            onPosTaksitSelect(
                                                null,
                                                t('sicak_satis.payment_loan_short', 'Tüketici Kredisi'),
                                                ay,
                                                activeSecenek.musteriVadeFarkiOrani || 0,
                                                0,
                                                activeSecenek.musteriVadeFarkiOrani > 0
                                            )
                                        }
                                    >
                                        <div className="sicak-satis-taksit-chip-inner">
                                            <div className="sicak-satis-taksit-chip-top">
                                                <strong>
                                                    {t('sicak_satis.loan_month_option', '{{count}} Ay', { count: ay })}
                                                </strong>
                                                {isSelected && <Check size={12} />}
                                            </div>
                                            <span className="sicak-satis-taksit-chip-monthly">
                                                {formatMoney(simTotal / ay)} {currencySymbol}/
                                                {t('sicak_satis.month_short', 'Ay')}
                                            </span>
                                        </div>
                                    </BaseButton>
                                );
                            })}
                        </div>

                        <div className="sicak-satis-vade-rate-row">
                            <span className="sicak-satis-mini-label">
                                {t('sicak_satis.loan_interest_rate', 'Kredi Vade Farkı (%)')}
                            </span>
                            <div className="sicak-satis-vade-input-wrap">
                                <YuzdelikInput
                                    value={activeSecenek.musteriVadeFarkiOrani || 0}
                                    onChange={(e) =>
                                        onMusteriVadeFarkiOranChange(Math.max(0, Number(e.target.value || 0)))
                                    }
                                    decimalPlaces={2}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* 2. PAZARLIK, KAMPANYA & ÖZET KARTI */}
            <div className="sicak-satis-panel-card">
                <div className="sicak-satis-panel-header compact">
                    <div className="sicak-satis-panel-title-group">
                        <span className="sicak-satis-panel-icon accent">
                            <Tag size={16} />
                        </span>
                        <div>
                            <h4 className="sicak-satis-panel-title">
                                {t('sicak_satis.bargaining_and_discounts', 'Pazarlık & Özet')}
                            </h4>
                        </div>
                    </div>

                    <BaseButton
                        variant="outline"
                        className={`sicak-satis-campaign-btn ${uygulanabilirKampanyaSayisi > 0 ? 'has-deals' : ''}`}
                        onClick={onOpenKampanyaModal}
                        icon={<Sparkles size={14} />}
                        text={
                            uygulanabilirKampanyaSayisi > 0
                                ? `${t('sicak_satis.campaigns_btn', 'Kampanyalar')} (${uygulanabilirKampanyaSayisi})`
                                : t('sicak_satis.campaigns_btn', 'Kampanyalar')
                        }
                    />
                </div>

                <div className="sicak-satis-discount-breakdown">
                    <div className="sicak-satis-breakdown-row">
                        <span className="sicak-satis-breakdown-label">
                            {t('sicak_satis.list_price_total', 'Liste Fiyatı Toplamı')}
                        </span>
                        <span className="sicak-satis-breakdown-value strikethrough">
                            {formatMoney(listeToplam)} {currencySymbol}
                        </span>
                    </div>

                    {satirIskontoToplam > 0 && (
                        <div className="sicak-satis-breakdown-row">
                            <span className="sicak-satis-breakdown-label">
                                {t('sicak_satis.line_discounts_total', 'Satır İskontoları')}
                            </span>
                            <span className="sicak-satis-breakdown-value discount">
                                -{formatMoney(satirIskontoToplam)} {currencySymbol}
                            </span>
                        </div>
                    )}

                    {(activeSecenek.kampanyaIndirimTutari > 0 || activeSecenek.uygulananKampanyaAdi) && (
                        <div className="sicak-satis-breakdown-row">
                            <span className="sicak-satis-breakdown-label flex-row items-center gap-6">
                                <Gift size={14} className="text-accent-primary" />
                                <span className="truncate">
                                    {activeSecenek.uygulananKampanyaAdi ||
                                        t('sicak_satis.campaign_discount', 'Kampanya İndirimi')}
                                </span>
                                <BaseButton
                                    variant="outline"
                                    className="sicak-satis-mini-remove-btn"
                                    onClick={onKampanyaKaldir}
                                    icon={<X size={12} />}
                                    title={t('sicak_satis.remove_campaign_tooltip', 'Kampanyayı kaldır')}
                                />
                            </span>
                            <span className="sicak-satis-breakdown-value discount">
                                -{formatMoney(activeSecenek.kampanyaIndirimTutari || 0)} {currencySymbol}
                            </span>
                        </div>
                    )}

                    {/* Ek Pazarlık & Düz Hesap */}
                    <div className="sicak-satis-bargain-stack">
                        <div className="sicak-satis-bargain-field">
                            <label className="sicak-satis-mini-label">
                                {t('sicak_satis.extra_bargain_discount', 'Ek Pazarlık İndirimi')}
                            </label>
                            <CurrencyInput
                                value={activeSecenek.ekPazarlikIndirimTutari || 0}
                                onChange={(e) => onEkPazarlikChange(Math.max(0, Number(e.target.value || 0)))}
                                suffix={currencySymbol}
                                decimalScale={2}
                                placeholder="0,00"
                            />
                        </div>

                        <div className="sicak-satis-bargain-field">
                            <label className="sicak-satis-mini-label flex-row items-center gap-4">
                                <Calculator size={12} />
                                <span>{t('sicak_satis.target_round_total', 'Hedef Net Tutar (Düz Hesap)')}</span>
                            </label>
                            <div
                                className="sicak-satis-round-input-group"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && hedefNetNumeric > 0) {
                                        e.preventDefault();
                                        onHedefNetTutarApply(hedefNetNumeric);
                                    }
                                }}
                            >
                                <CurrencyInput
                                    value={hedefNetNumeric}
                                    onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        onHedefNetInputChange(val > 0 ? String(val) : '');
                                    }}
                                    suffix={currencySymbol}
                                    decimalScale={2}
                                    placeholder={formatMoney(netSatisToplam)}
                                />
                                <BaseButton
                                    variant="primary"
                                    className="sicak-satis-apply-round-btn"
                                    onClick={() => {
                                        if (hedefNetNumeric > 0) {
                                            onHedefNetTutarApply(hedefNetNumeric);
                                        }
                                    }}
                                    disabled={hedefNetNumeric <= 0}
                                    title={t(
                                        'sicak_satis.apply_round_total_tooltip',
                                        'Sepet toplamını bu hedef tutara düz hesap yuvarla'
                                    )}
                                    text={t('sicak_satis.round_btn', 'Düz Yap')}
                                />
                            </div>

                            {quickRoundTargets.length > 0 && (
                                <div className="sicak-satis-quick-round-pills">
                                    {quickRoundTargets.map((target) => (
                                        <BaseButton
                                            key={target}
                                            variant="outline"
                                            className="sicak-satis-quick-round-pill"
                                            onClick={() => onHedefNetTutarApply(target)}
                                            text={`${target.toLocaleString('tr-TR')} ${currencySymbol}`}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {vadeFarkiTutari > 0 && (
                        <div className="sicak-satis-breakdown-row">
                            <span className="sicak-satis-breakdown-label">
                                {t('sicak_satis.maturity_diff_amount', 'Vade Farkı')} (%
                                {(activeSecenek.musteriVadeFarkiOrani || 0).toFixed(2)})
                            </span>
                            <span className="sicak-satis-breakdown-value">
                                +{formatMoney(vadeFarkiTutari)} {currencySymbol}
                            </span>
                        </div>
                    )}

                    {/* Müşterinin Toplam Kazancı */}
                    {toplamMusteriKazanci > 0 && (
                        <div className="sicak-satis-savings-banner compact">
                            <div className="sicak-satis-savings-left">
                                <TrendingDown size={18} className="sicak-satis-savings-icon" />
                                <div>
                                    <div className="sicak-satis-savings-title">
                                        {t('sicak_satis.customer_total_savings', 'Müşteri Kazancı')}
                                    </div>
                                    <div className="sicak-satis-savings-desc">
                                        {t('sicak_satis.customer_savings_rate', '%{{rate}} avantaj', {
                                            rate: kazancOrani.toFixed(1)
                                        })}
                                    </div>
                                </div>
                            </div>
                            <div className="sicak-satis-savings-amount">
                                {formatMoney(toplamMusteriKazanci)} {currencySymbol}
                            </div>
                        </div>
                    )}

                    {/* Nihai Ödenecek Tutar Kutusu */}
                    <div className="sicak-satis-net-total-box">
                        <div className="sicak-satis-net-total-top">
                            <span className="sicak-satis-net-label">
                                {isInstallmentMode && activeSecenek.secilenTaksitSayisi > 1
                                    ? t('sicak_satis.installment_final_total', 'Taksitli Toplam (KDV Dahil)')
                                    : t('sicak_satis.net_offer_amount', 'Net Teklif Tutarı (KDV Dahil)')}
                            </span>
                            <span className="sicak-satis-net-value">
                                {formatMoney(finalPayable)} {currencySymbol}
                            </span>
                        </div>
                        {isInstallmentMode && activeSecenek.secilenTaksitSayisi > 1 && (
                            <div className="sicak-satis-net-installment-sub">
                                <span>
                                    {activeSecenek.secilenPosCihazAdi ||
                                        (activeSecenek.odemeTuru === 3
                                            ? t('sicak_satis.payment_loan_short', 'Tüketici Kredisi')
                                            : t('sicak_satis.payment_card_short', 'Kredi Kartı'))}
                                </span>
                                <strong>
                                    {activeSecenek.secilenTaksitSayisi} x {formatMoney(monthlyPayment)}{' '}
                                    {currencySymbol} / {t('sicak_satis.month_short', 'Ay')}
                                </strong>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SicakSatisPosTaksitPanel;
