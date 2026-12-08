/**
 * Webakus ERP - Kampanya Hakediş Uyumluluk & Mutabakat Takip Sayfası (KampanyaHakedisTakipPage.tsx)
 *
 * BSH / dağıtıcı kampanyalarından doğan bayi hakedişlerinin:
 * - Bireysel KVKK & BSH Kampanya Kodu / e-Fatura uyumluluğunu,
 * - Yaklaşan ileri teslim hakediş son tarihlerini (<= 7 gün uyarısı),
 * - Stok mutabakatlı bayiler için yıllık >= %75 nakliye/montaj oranını,
 * - Dönemsel mutabakat kapatma işlemlerini tek ekrandan yönetir.
 */
import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import {
    BadgeCheck,
    AlertTriangle,
    Clock,
    CheckCircle2,
    ShieldCheck,
    Truck,
    FileCheck2
} from 'lucide-react';
import {
    BaseListPage,
    DataTable,
    BasePopup,
    BaseInput,
    BaseSwitch,
    BaseDropdownSecici,
    BaseButton,
    ActionMenu
} from '@akalin/ui';
import {
    kampanyaHakedisService,
    KampanyaHakedisUyumlulukGuncelleDto
} from '../services/KampanyaHakedisService';
import {
    KampanyaHakedisOzetDto,
    KampanyaHakedisSatirDto
} from '../dtos/SatisBelgeleriDto';

const formatMoney = (val?: number | null) =>
    Number(val || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const KampanyaHakedisTakipPage: React.FC = () => {
    const { t } = useTranslation();

    const [ozet, setOzet] = useState<KampanyaHakedisOzetDto | null>(null);
    const [filtreModu, setFiltreModu] = useState<string>('tumu');
    const [refreshKey, setRefreshKey] = useState<number>(0);

    // Uyumluluk Düzenleme Modalı
    const [editingRow, setEditingRow] = useState<KampanyaHakedisSatirDto | null>(null);
    const [editForm, setEditForm] = useState<KampanyaHakedisUyumlulukGuncelleDto>({
        kvkkOnayiVarMi: false,
        bshKampanyaKodu: '',
        divaFaturaNo: '',
        faturaTuru: 1,
        nakliyeMontajTamamlandiMi: false,
        nakliyeMontajTarihi: null,
        uyumlulukNotu: ''
    });
    const [isSavingModal, setIsSavingModal] = useState(false);

    const faturaTuruOptions = useMemo(() => [
        { id: '1', label: t('hakedis_fatura_efatura', 'e-Fatura') },
        { id: '2', label: t('hakedis_fatura_earsiv', 'e-Arşiv') },
        { id: '3', label: t('hakedis_fatura_yazarkasa', 'Yazar Kasa Fişi (Kapsam Dışı)') },
        { id: '99', label: t('hakedis_fatura_diger', 'Diğer') }
    ], [t]);

    const filtreOptions = useMemo(() => [
        { id: 'tumu', label: t('hakedis_filtre_tumu', 'Tüm Hakediş Kayıtları') },
        { id: 'uyumluluk_eksik', label: t('hakedis_filtre_uyumluluk_eksik', 'Uyumluluk Eksik (KVKK / Kod / Fatura)') },
        { id: 'yaklasan', label: t('hakedis_filtre_yaklasan', 'Son Tarihi Yaklaşanlar (≤ 7 Gün)') },
        { id: 'bekleyen', label: t('hakedis_filtre_bekleyen', 'Bekleyen / Hak Kazanılan') },
        { id: 'kapandi', label: t('hakedis_filtre_kapandi', 'Mutabakat Kapandı') }
    ], [t]);

    const handleFetchData = useCallback(async (params: any) => {
        const res = await kampanyaHakedisService.getList({
            arama: params?.search || params?.searchTerm || undefined,
            sadeceUyumlulukEksikler: filtreModu === 'uyumluluk_eksik',
            sadeceYaklasanlar: filtreModu === 'yaklasan',
            durum: filtreModu === 'kapandi' ? 4 : (filtreModu === 'bekleyen' ? 1 : undefined)
        });
        setOzet(res.ozet);
        const rows = res.satirlar || [];
        return { data: rows, totalCount: rows.length };
    }, [filtreModu]);

    const handleOpenEdit = useCallback((row: KampanyaHakedisSatirDto) => {
        setEditingRow(row);
        setEditForm({
            kvkkOnayiVarMi: row.kvkkOnayiVarMi,
            bshKampanyaKodu: row.bshKampanyaKodu || '',
            divaFaturaNo: row.divaFaturaNo || '',
            faturaTuru: row.faturaTuru ?? 1,
            nakliyeMontajTamamlandiMi: row.nakliyeMontajTamamlandiMi,
            nakliyeMontajTarihi: row.nakliyeMontajTarihi ? row.nakliyeMontajTarihi.substring(0, 10) : null,
            uyumlulukNotu: row.uyumlulukNotu || ''
        });
    }, []);

    const handleSaveUyumluluk = async () => {
        if (!editingRow) return;
        try {
            setIsSavingModal(true);
            await kampanyaHakedisService.uyumlulukGuncelle(editingRow.id, editForm);
            toast.success(t('hakedis_uyumluluk_guncellendi', 'Hakediş uyumluluk ve teslimat bilgileri güncellendi.'));
            setEditingRow(null);
            setRefreshKey((k) => k + 1);
        } catch (err: any) {
            toast.error(err?.response?.data?.message || t('Bir hata oluştu.'));
        } finally {
            setIsSavingModal(false);
        }
    };

    const handleMutabakatKapat = useCallback(async (row: KampanyaHakedisSatirDto) => {
        try {
            await kampanyaHakedisService.mutabakatKapat({
                kullanimIdleri: [row.id]
            });
            toast.success(t('hakedis_mutabakat_kapandi_toast', 'Hakediş mutabakatı başarıyla kapatıldı.'));
            setRefreshKey((k) => k + 1);
        } catch (err: any) {
            toast.error(err?.response?.data?.message || t('Bir hata oluştu.'));
        }
    }, [t]);

    const renderDurumChip = (row: KampanyaHakedisSatirDto) => {
        if (row.hakEdisMutabakatYapildiMi || row.hakedisDurumu === 4) {
            return <span className="chip chip-success text-11 font-medium">{t('hakedis_durum_kapandi', 'Mutabakat Kapandı')}</span>;
        }
        if (row.hakedisDurumu === 2) {
            return <span className="chip-danger text-11 font-medium">{t('hakedis_durum_eksik', 'Uyumluluk Eksik')}</span>;
        }
        if (row.hakedisDurumu === 3) {
            return <span className="chip-primary text-11 font-medium">{t('hakedis_durum_hak_kazanildi', 'Hak Kazanıldı')}</span>;
        }
        if (row.hakedisDurumu === 5) {
            return <span className="badge-secondary text-11 font-medium">{t('hakedis_durum_reddedildi', 'Reddedildi')}</span>;
        }
        return <span className="chip-warning text-11 font-medium">{t('hakedis_durum_bekliyor', 'Bekliyor')}</span>;
    };

    const columns = useMemo(() => [
        {
            key: 'satisBelgeNo',
            header: t('hakedis_col_belge', 'Satış / Diva No'),
            render: (row: KampanyaHakedisSatirDto) => (
                <div className="flex-col gap-2">
                    <span className="font-semibold text-primary">{row.satisBelgeNo}</span>
                    <span className="text-xs text-secondary">
                        {row.divaFaturaNo ? `Diva: ${row.divaFaturaNo}` : t('hakedis_diva_bekleniyor', 'Diva No girilmedi')}
                    </span>
                </div>
            )
        },
        {
            key: 'cariUnvan',
            header: t('hakedis_col_cari', 'Müşteri'),
            render: (row: KampanyaHakedisSatirDto) => (
                <div className="flex-col gap-2">
                    <span className="font-medium">{row.cariUnvan || '-'}</span>
                    <span className="text-xs text-secondary">
                        {row.kurumsalMi ? t('hakedis_kurumsal', 'Kurumsal (KVKK Muaf)') : (row.kvkkOnayiVarMi ? t('hakedis_kvkk_tamam', 'KVKK Onaylı') : t('hakedis_kvkk_eksik', 'KVKK Eksik!'))}
                    </span>
                </div>
            )
        },
        {
            key: 'kampanyaAdi',
            header: t('hakedis_col_kampanya', 'Kampanya'),
            render: (row: KampanyaHakedisSatirDto) => (
                <div className="flex-col gap-2">
                    <span className="font-medium">{row.kampanyaAdi}</span>
                    <span className="text-xs text-secondary">{row.kampanyaKodu}{row.kuponKodu ? ` • Kupon: ${row.kuponKodu}` : ''}</span>
                </div>
            )
        },
        {
            key: 'kazanilanFirmaHakEdisKdvHaric',
            header: t('hakedis_col_tutar', 'Hakediş (KDV Hariç)'),
            render: (row: KampanyaHakedisSatirDto) => (
                <div className="flex-col gap-2">
                    <span className="font-bold text-primary">₺{formatMoney(row.kazanilanFirmaHakEdisKdvHaric)}</span>
                    <span className="text-xs text-secondary">{t('KDV Dahil')}: ₺{formatMoney(row.kazanilanFirmaHakEdisKdvDahil)}</span>
                </div>
            )
        },
        {
            key: 'hakedisSonTarihi',
            header: t('hakedis_col_son_tarih', 'Son Tarih'),
            render: (row: KampanyaHakedisSatirDto) => (
                <div className="flex-col gap-2">
                    <span>{row.hakedisSonTarihi ? new Date(row.hakedisSonTarihi).toLocaleDateString('tr-TR') : '-'}</span>
                    {row.yaklasanSonTarihMi && (
                        <span className="chip-danger text-10 font-medium">
                            {row.kalanGun !== null && row.kalanGun !== undefined && row.kalanGun < 0
                                ? t('hakedis_suresi_gecti', 'Süresi Geçti!')
                                : `${row.kalanGun ?? 0} ${t('hakedis_gun_kaldi', 'gün kaldı!')}`}
                        </span>
                    )}
                </div>
            )
        },
        {
            key: 'nakliyeMontajTamamlandiMi',
            header: t('hakedis_col_nakliye', 'Nakliye / Montaj'),
            render: (row: KampanyaHakedisSatirDto) => (
                row.nakliyeMontajTamamlandiMi
                    ? <span className="chip chip-success text-11 font-medium">{t('hakedis_tamamlandi', 'Tamamlandı')}</span>
                    : <span className="badge-secondary text-11 font-medium">{t('hakedis_bekleniyor', 'Bekleniyor')}</span>
            )
        },
        {
            key: 'hakedisDurumu',
            header: t('hakedis_col_durum', 'Durum'),
            render: (row: KampanyaHakedisSatirDto) => (
                <div className="flex-col gap-2">
                    {renderDurumChip(row)}
                    {row.uyumlulukNotu && (
                        <span className="text-xs text-danger">{row.uyumlulukNotu}</span>
                    )}
                </div>
            )
        },
        {
            key: 'actions',
            header: '',
            render: (row: KampanyaHakedisSatirDto) => (
                <ActionMenu
                    actions={[
                        {
                            label: t('hakedis_action_uyumluluk', 'Uyumluluk / Nakliye Güncelle'),
                            icon: <ShieldCheck size={15} />,
                            onClick: () => handleOpenEdit(row)
                        },
                        ...(!row.hakEdisMutabakatYapildiMi ? [{
                            label: t('hakedis_action_mutabakat_kapat', 'Mutabakat Kapat'),
                            icon: <FileCheck2 size={15} />,
                            onClick: () => handleMutabakatKapat(row)
                        }] : [])
                    ]}
                />
            )
        }
    ], [t, handleOpenEdit, handleMutabakatKapat]);

    const kpiBanner = ozet ? (
        <div className="flex-col gap-12 mb-16">
            <div className="form-grid">
                <div className="sicak-satis-section-card">
                    <div className="text-xs text-secondary">{t('hakedis_kpi_toplam', 'Toplam Hakediş (KDV Hariç)')}</div>
                    <div className="font-bold text-primary text-18">₺{formatMoney(ozet.toplamKdvHaricHakedis)}</div>
                    <div className="text-xs text-secondary">
                        {t('hakedis_kpi_kapanan', 'Kapanan')}: ₺{formatMoney(ozet.mutabakatKapananKdvHaric)} • {t('hakedis_kpi_bekleyen', 'Bekleyen')}: ₺{formatMoney(ozet.bekleyenKdvHaric)}
                    </div>
                </div>

                <div className="sicak-satis-section-card">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-secondary">{t('hakedis_kpi_nakliye_orani', 'Yıllık Nakliye / Montaj Oranı (%75 Eşiği)')}</span>
                        <Truck size={16} className={ozet.yuzde75MahsupRiskiVarMi ? 'text-danger' : 'text-success'} />
                    </div>
                    <div className={`font-bold text-18 ${ozet.yuzde75MahsupRiskiVarMi ? 'text-danger' : 'text-success'}`}>
                        %{ozet.nakliyeMontajOraniYuzde}
                    </div>
                    <div className="text-xs text-secondary">
                        {ozet.yuzde75MahsupRiskiVarMi
                            ? t('hakedis_kpi_75_risk', 'DİKKAT: %75 eşiğinin altında! Yıl sonu mahsup riski var.')
                            : t('hakedis_kpi_75_guvenli', 'Hedef %75 eşiği sağlanıyor.')}
                    </div>
                </div>

                <div className="sicak-satis-section-card">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-secondary">{t('hakedis_kpi_uyumluluk_eksik', 'Uyumluluk Eksik (KVKK / Kod / Fatura)')}</span>
                        <AlertTriangle size={16} className="text-danger" />
                    </div>
                    <div className="font-bold text-danger text-18">{ozet.uyumlulukEksikSayisi}</div>
                </div>

                <div className="sicak-satis-section-card">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-secondary">{t('hakedis_kpi_yaklasan', 'Son Tarihi Yaklaşan İleri Teslim (≤ 7 Gün)')}</span>
                        <Clock size={16} className="text-warning" />
                    </div>
                    <div className="font-bold text-warning text-18">{ozet.yaklasanSonTarihSayisi}</div>
                </div>
            </div>
        </div>
    ) : null;

    return (
        <>
            <BaseListPage
                title={t('hakedis_sayfa_baslik', 'Kampanya Hakediş & Mutabakat Takibi')}
                subtitle={t('hakedis_sayfa_altbaslik', 'BSH / dağıtıcı kampanya hakediş uyumluluğu, yaklaşan son tarihler ve yıllık %75 nakliye/montaj oranı takibi.')}
                icon={<BadgeCheck size={24} />}
                disableAdd={true}
                disableEdit={true}
                disableDelete={true}
                hideDefaultActions={true}
                refreshKey={refreshKey}
                customHeaderActions={
                    <div className="w-full max-w-sm">
                        <BaseDropdownSecici
                            value={filtreModu}
                            onChange={(val: string) => {
                                setFiltreModu(val || 'tumu');
                                setRefreshKey((k) => k + 1);
                            }}
                            options={filtreOptions}
                        />
                    </div>
                }
                customRenderContent={() => (
                    <div className="flex-col gap-16">
                        {kpiBanner}
                        <DataTable
                            columns={columns as any}
                            fetchData={handleFetchData}
                            searchableFields={['satisBelgeNo', 'cariUnvan', 'kampanyaAdi', 'kampanyaKodu', 'divaFaturaNo']}
                            refreshKey={refreshKey}
                            emptyMessage={t('hakedis_liste_bos', 'Henüz kaydedilmiş kampanya hakediş kullanımı bulunmuyor.')}
                        />
                    </div>
                )}
            />

            {editingRow && (
                <BasePopup
                    isOpen={Boolean(editingRow)}
                    onClose={() => setEditingRow(null)}
                    title={`${t('hakedis_modal_baslik', 'Hakediş Uyumluluk & Nakliye Güncelle')} — ${editingRow.satisBelgeNo}`}
                    modalSize="md"
                    hideFooter={true}
                >
                    <div className="flex-col gap-16 p-12">
                        <div className="form-grid">
                            <div>
                                <label className="form-field-label">{t('hakedis_bsh_kampanya_kodu', 'BSH Kampanya Kodu')}</label>
                                <BaseInput
                                    value={editForm.bshKampanyaKodu || ''}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                        setEditForm({ ...editForm, bshKampanyaKodu: e.target.value })
                                    }
                                    placeholder={t('hakedis_bsh_kod_placeholder', 'Bireysel tüketici kampanya kodu')}
                                />
                            </div>
                            <div>
                                <label className="form-field-label">{t('hakedis_diva_fatura_no', '10 Haneli Diva Fatura No')}</label>
                                <BaseInput
                                    value={editForm.divaFaturaNo || ''}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                        setEditForm({ ...editForm, divaFaturaNo: e.target.value })
                                    }
                                    placeholder={t('hakedis_diva_no_placeholder', 'Örn: 26F0012345')}
                                />
                            </div>
                            <div className="col-span-full">
                                <label className="form-field-label">{t('hakedis_fatura_turu', 'Fatura Türü')}</label>
                                <BaseDropdownSecici
                                    value={(editForm.faturaTuru ?? 1).toString()}
                                    onChange={(val: string) =>
                                        setEditForm({ ...editForm, faturaTuru: parseInt(val) || 1 })
                                    }
                                    options={faturaTuruOptions}
                                />
                            </div>
                        </div>

                        <BaseSwitch
                            label={t('hakedis_kvkk_onayi_switch', 'Bireysel müşteri KVKK onayı alındı')}
                            checked={editForm.kvkkOnayiVarMi}
                            onChange={(e) => setEditForm({ ...editForm, kvkkOnayiVarMi: e.target.checked })}
                        />

                        <BaseSwitch
                            label={t('hakedis_nakliye_montaj_switch', 'Nakliye (Cosmos/Borusan/Mars/Horoz) veya Yetkili Servis Montajı tamamlandı')}
                            checked={editForm.nakliyeMontajTamamlandiMi}
                            onChange={(e) => setEditForm({ ...editForm, nakliyeMontajTamamlandiMi: e.target.checked })}
                        />

                        <div className="flex justify-end gap-8 pt-12">
                            <BaseButton
                                text={t('İptal')}
                                variant="secondary"
                                onClick={() => setEditingRow(null)}
                            />
                            <BaseButton
                                text={t('Kaydet')}
                                icon={<CheckCircle2 size={16} />}
                                variant="primary"
                                disabled={isSavingModal}
                                onClick={handleSaveUyumluluk}
                            />
                        </div>
                    </div>
                </BasePopup>
            )}
        </>
    );
};

export default KampanyaHakedisTakipPage;
