/**
 * Webakus ERP - Sıcak Satış Hızlı Yeni Cari (Müşteri) Oluşturma Modalı (SicakSatisHizliCariModal.tsx)
 *
 * Başlıca Sorumlulukları:
 * - Satış temsilcisinin Sıcak Satış sihirbazından ayrılmadan saniyeler içinde yeni bir Bireysel veya Kurumsal
 *   müşteri (Cari) kartı oluşturup doğrudan aktif teklife bağlamasını sağlar.
 * - Tüm doğrulamalar saf validator fonksiyonları (`validateQuickCariField` / `validateQuickCariForm`) üzerinden yürütülür.
 * - Adres girişinde zorunlu `@akalin/ui` `AdresInput`, kimlik/vergi no girişinde `VergiKimlikInput`,
 *   telefon/e-posta girişinde `PhoneInput` ve `EmailInput` kullanılır.
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { User, Building2, CheckCircle2 } from 'lucide-react';
import {
    BasePopup,
    BaseButton,
    BaseInput,
    PhoneInput,
    EmailInput,
    VergiKimlikInput,
    AcikAdresAutocomplete,
    FieldError,
    type AcikAdresHierarchyPatch,
    type AdresValue
} from '@akalin/ui';
import {
    QuickCariDraft,
    createQuickCariDefaultDraft
} from '../defaults/sicakSatisTeklifDefaultValue';
import {
    validateQuickCariField,
    validateQuickCariForm
} from '../validators/sicakSatisTeklifValidation';

export interface SicakSatisHizliCariModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialName?: string;
    initialPhone?: string;
    initialAdres?: AdresValue;
    paraBirimi?: string;
    onCreated: (createdCari: any) => void;
}

export const SicakSatisHizliCariModal: React.FC<SicakSatisHizliCariModalProps> = ({
    isOpen,
    onClose,
    initialName = '',
    initialPhone = '',
    initialAdres,
    paraBirimi = 'TRY',
    onCreated
}) => {
    const { t } = useTranslation();
    const [draft, setDraft] = useState<QuickCariDraft>(() =>
        createQuickCariDefaultDraft(initialName, initialPhone, initialAdres)
    );
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setDraft(createQuickCariDefaultDraft(initialName, initialPhone, initialAdres));
            setErrors({});
        }
    }, [isOpen, initialName, initialPhone, initialAdres]);

    if (!isOpen) return null;

    const handleFieldChange = (field: keyof QuickCariDraft, value: any) => {
        setDraft((prev) => ({ ...prev, [field]: value }));
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const copy = { ...prev };
            delete copy[field];
            return copy;
        });
    };

    const handleFieldBlur = (field: keyof QuickCariDraft) => {
        const err = validateQuickCariField(field, draft, t);
        if (err) {
            setErrors((prev) => ({ ...prev, [field]: err }));
        }
    };

    const handleSave = async () => {
        const validationErrors = validateQuickCariForm(draft, t);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            toast.error(Object.values(validationErrors)[0]);
            return;
        }

        const hasAddress = Boolean(
            draft.adres?.ilId || draft.adres?.ilceId || draft.adres?.acikAdres?.trim()
        );

        const payload = {
            kod: '[OTOMATIK]',
            tipi: draft.tipi, // 1: Kurumsal, 2: Bireysel
            tur: 1, // CariTuru.Alici (Müşteri)
            unvan: draft.tipi === 1 ? draft.unvan.trim() : null,
            ad: draft.tipi === 2 ? draft.ad.trim() : null,
            ortaIsim: null,
            soyad: draft.tipi === 2 ? draft.soyad.trim() : null,
            tcKimlikNo: draft.tipi === 2 ? draft.tcKimlikNo.trim() || null : null,
            dogumTarihi: null,
            vergiDairesi: draft.tipi === 1 ? draft.vergiDairesi.trim() || null : null,
            vergiNo: draft.tipi === 1 ? draft.vergiNo.trim() || null : null,
            email: draft.email.trim() || null,
            telefon: draft.telefon.trim() || null,
            webSitesi: null,
            cariGrubuId: null,
            etiketler: null,
            paraBirimi: paraBirimi || 'TRY',
            vadeGun: null,
            riskLimiti: 0,
            tarih: new Date().toISOString(),
            adresler: hasAddress
                ? [
                      {
                          baslik: t('sicak_satis.quick_cari.default_address_title', 'Merkez / Teslimat Adresi'),
                          tipi: 3, // Fatura + Sevk
                          varsayilanMi: true,
                          adresId: null,
                          ilId: draft.adres?.ilId ? Number(draft.adres.ilId) : null,
                          ilAdi: draft.adres?.ilAdi || null,
                          ilceId: draft.adres?.ilceId ? Number(draft.adres.ilceId) : null,
                          ilceAdi: draft.adres?.ilceAdi || null,
                          acikAdres: draft.adres?.acikAdres?.trim() || null
                      }
                  ]
                : []
        };

        try {
            setIsSaving(true);
            const res = await axios.post('/api/Cari', payload);
            toast.success(t('sicak_satis.quick_cari.created_success', 'Yeni müşteri oluşturuldu ve teklife bağlandı.'));
            onCreated(res.data);
            onClose();
        } catch (err: any) {
            toast.error(
                err?.response?.data?.mesaj ||
                    err?.response?.data?.message ||
                    t('sicak_satis.quick_cari.create_error', 'Müşteri oluşturulurken bir hata oluştu.')
            );
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <BasePopup
            isOpen={isOpen}
            onClose={onClose}
            title={t('sicak_satis.quick_cari.modal_title', 'Hızlı Yeni Müşteri Oluştur')}
            modalSize="md"
            hideFooter={true}
        >
            <div className="sicak-satis-quick-cari-body">
                {/* Bireysel / Kurumsal Seçimi */}
                <div className="sicak-satis-quick-cari-type-row">
                    <BaseButton
                        variant={draft.tipi === 2 ? 'primary' : 'outline'}
                        className="flex-1 justify-center"
                        onClick={() => handleFieldChange('tipi', 2)}
                        icon={<User size={15} />}
                        text={t('sicak_satis.quick_cari.type_individual', 'Bireysel Müşteri')}
                    />
                    <BaseButton
                        variant={draft.tipi === 1 ? 'primary' : 'outline'}
                        className="flex-1 justify-center"
                        onClick={() => handleFieldChange('tipi', 1)}
                        icon={<Building2 size={15} />}
                        text={t('sicak_satis.quick_cari.type_corporate', 'Kurumsal Müşteri')}
                    />
                </div>

                {/* Form Alanları */}
                <div className="form-grid">
                    {draft.tipi === 2 ? (
                        <>
                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('sicak_satis.quick_cari.first_name', 'Ad')} <span className="text-danger">*</span>
                                </label>
                                <BaseInput
                                    name="ad"
                                    value={draft.ad}
                                    onChange={(e) => handleFieldChange('ad', e.target.value)}
                                    onBlur={() => handleFieldBlur('ad')}
                                    error={Boolean(errors.ad)}
                                    autoFocus
                                    placeholder={t('sicak_satis.quick_cari.first_name_placeholder', 'Ad giriniz...')}
                                />
                                <FieldError error={errors.ad} />
                            </div>

                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('sicak_satis.quick_cari.last_name', 'Soyad')} <span className="text-danger">*</span>
                                </label>
                                <BaseInput
                                    name="soyad"
                                    value={draft.soyad}
                                    onChange={(e) => handleFieldChange('soyad', e.target.value)}
                                    onBlur={() => handleFieldBlur('soyad')}
                                    error={Boolean(errors.soyad)}
                                    placeholder={t('sicak_satis.quick_cari.last_name_placeholder', 'Soyad giriniz...')}
                                />
                                <FieldError error={errors.soyad} />
                            </div>

                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('sicak_satis.quick_cari.tckn', 'T.C. Kimlik No')}
                                </label>
                                <VergiKimlikInput
                                    name="tcKimlikNo"
                                    typeMode="TCKN"
                                    disableTypeSelect={true}
                                    value={draft.tcKimlikNo}
                                    onChange={(e: any) =>
                                        handleFieldChange('tcKimlikNo', e?.target ? e.target.value : String(e || ''))
                                    }
                                    onBlur={() => handleFieldBlur('tcKimlikNo')}
                                />
                                <FieldError error={errors.tcKimlikNo} />
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="flex-col gap-6 col-span-2">
                                <label className="sicak-satis-mini-label">
                                    {t('sicak_satis.quick_cari.company_title', 'Firma / Ticari Ünvan')}{' '}
                                    <span className="text-danger">*</span>
                                </label>
                                <BaseInput
                                    name="unvan"
                                    value={draft.unvan}
                                    onChange={(e) => handleFieldChange('unvan', e.target.value)}
                                    onBlur={() => handleFieldBlur('unvan')}
                                    error={Boolean(errors.unvan)}
                                    autoFocus
                                    placeholder={t(
                                        'sicak_satis.quick_cari.company_title_placeholder',
                                        'Ticari ünvan giriniz...'
                                    )}
                                />
                                <FieldError error={errors.unvan} />
                            </div>

                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('Vergi Dairesi', 'Vergi Dairesi')}
                                </label>
                                <BaseInput
                                    name="vergiDairesi"
                                    value={draft.vergiDairesi}
                                    onChange={(e) => handleFieldChange('vergiDairesi', e.target.value)}
                                    placeholder={t('auto_vergi_dairesi_placeholder', 'Vergi dairesi...')}
                                />
                            </div>

                            <div className="flex-col gap-6">
                                <label className="sicak-satis-mini-label">
                                    {t('Vergi No', 'Vergi No')}
                                </label>
                                <VergiKimlikInput
                                    name="vergiNo"
                                    typeMode="VKN"
                                    disableTypeSelect={true}
                                    value={draft.vergiNo}
                                    onChange={(e: any) =>
                                        handleFieldChange('vergiNo', e?.target ? e.target.value : String(e || ''))
                                    }
                                    onBlur={() => handleFieldBlur('vergiNo')}
                                />
                                <FieldError error={errors.vergiNo} />
                            </div>
                        </>
                    )}

                    <div className="flex-col gap-6">
                        <label className="sicak-satis-mini-label">
                            {t('auto_telefon', 'Telefon')}
                        </label>
                        <PhoneInput
                            name="telefon"
                            value={draft.telefon}
                            onChange={(val) => handleFieldChange('telefon', val)}
                            placeholder={t('auto_telefon', 'Telefon')}
                        />
                    </div>

                    <div className={`flex-col gap-6 ${draft.tipi === 1 ? 'col-span-2' : ''}`}>
                        <label className="sicak-satis-mini-label">
                            {t('common.email', 'E-Posta')}
                        </label>
                        <EmailInput
                            name="email"
                            value={draft.email}
                            onChange={(e: any) =>
                                handleFieldChange('email', e?.target ? e.target.value : String(e || ''))
                            }
                            onBlur={() => handleFieldBlur('email')}
                            error={errors.email}
                            placeholder={t('sicak_satis.quick_cari.email_placeholder', 'ornek@eposta.com')}
                        />
                    </div>

                    <div className="col-span-2">
                        <AcikAdresAutocomplete
                            label={t('auto_adres', 'Adres')}
                            value={draft.adres?.acikAdres || draft.adres?.adres || ''}
                            ilId={draft.adres?.ilId ?? null}
                            ilceId={draft.adres?.ilceId ?? null}
                            ilAdi={draft.adres?.ilAdi ?? null}
                            ilceAdi={draft.adres?.ilceAdi ?? null}
                            adresKoyId={draft.adres?.adresKoyId ?? null}
                            adresMahalleId={draft.adres?.adresMahalleId ?? null}
                            adresCaddeSokakId={draft.adres?.adresCaddeSokakId ?? null}
                            adresDisKapiId={draft.adres?.adresDisKapiId ?? null}
                            adresIcKapiId={draft.adres?.adresIcKapiId ?? null}
                            rows={2}
                            onChange={(text) =>
                                handleFieldChange('adres', {
                                    ...(draft.adres || {}),
                                    acikAdres: text,
                                    adres: text
                                })
                            }
                            onSelectHierarchy={(patch: AcikAdresHierarchyPatch) =>
                                handleFieldChange('adres', {
                                    ...(draft.adres || {}),
                                    ilId: patch.adresIlId !== undefined ? patch.adresIlId : (draft.adres?.ilId ?? null),
                                    ilAdi: patch.ilAdi !== undefined ? patch.ilAdi : (draft.adres?.ilAdi ?? null),
                                    ilceId: patch.adresIlceId !== undefined ? patch.adresIlceId : (draft.adres?.ilceId ?? null),
                                    ilceAdi: patch.ilceAdi !== undefined ? patch.ilceAdi : (draft.adres?.ilceAdi ?? null),
                                    adresKoyId: patch.adresKoyId !== undefined ? patch.adresKoyId : (draft.adres?.adresKoyId ?? null),
                                    adresMahalleId: patch.adresMahalleId !== undefined ? patch.adresMahalleId : (draft.adres?.adresMahalleId ?? null),
                                    adresCaddeSokakId: patch.adresCaddeSokakId ?? null,
                                    adresDisKapiId: patch.adresDisKapiId ?? null,
                                    adresIcKapiId: patch.adresIcKapiId ?? null,
                                    acikAdres: patch.adres,
                                    adres: patch.adres
                                })
                            }
                        />
                    </div>
                </div>

                <div className="sicak-satis-quick-cari-footer">
                    <BaseButton
                        variant="outline"
                        onClick={onClose}
                        disabled={isSaving}
                        text={t('auto_iptal_2517', 'İptal')}
                    />
                    <BaseButton
                        variant="primary"
                        onClick={handleSave}
                        isSaving={isSaving}
                        loadingText={t('auto_isleniyor_3f1b', 'İşleniyor...')}
                        icon={<CheckCircle2 size={15} />}
                        text={t('sicak_satis.quick_cari.create_and_select', 'Oluştur ve Seç')}
                    />
                </div>
            </div>
        </BasePopup>
    );
};

export default SicakSatisHizliCariModal;
