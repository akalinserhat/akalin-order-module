/**
 * Webakus ERP - Sıcak Satış & Teklif Sihirbazı Sayfa Sarmalayıcısı (SicakSatisTeklifFormPage.tsx)
 *
 * Başlıca Sorumlulukları:
 * - /siparisler/teklif/yeni ve /siparisler/teklif/:id rotalarını karşılamak.
 * - Düzenleme modunda mevcut teklif detayını servis üzerinden yüklemek.
 * - Kaydedilmemiş değişiklik uyarısını (AlertDialog) ve liste aktif satır hafızasını
 *   (sessionStorage + location.state) yönetmek.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertDialog } from '@akalin/ui';
import { satisBelgeleriService } from '../services/SatisBelgeleriService';
import SicakSatisTeklifForm from '../components/SicakSatisTeklifForm';

export interface SicakSatisTeklifFormPageProps {
    headerCollapsible?: boolean;
    defaultHeaderCollapsed?: boolean;
}

const ACTIVE_ROW_STORAGE_KEY = 'webakus_active_row_/siparisler/teklif';

const persistActiveRow = (targetId?: string | number) => {
    if (!targetId) return;
    try {
        sessionStorage.setItem(ACTIVE_ROW_STORAGE_KEY, String(targetId));
    } catch {
        // Oturum depolama erişimi kısıtlıysa sessizce devam et
    }
};

const SicakSatisTeklifFormPage: React.FC<SicakSatisTeklifFormPageProps> = ({
    headerCollapsible = true,
    defaultHeaderCollapsed = false
}) => {
    const { t } = useTranslation();
    const { id } = useParams<{ id?: string }>();
    const navigate = useNavigate();

    const [initialData, setInitialData] = useState<any>(null);
    const [loading, setLoading] = useState(Boolean(id));
    const [isFormDirty, setIsFormDirty] = useState(false);
    const [alertDialog, setAlertDialog] = useState<{
        isOpen: boolean;
        type: 'info' | 'error' | 'warning' | 'confirm' | 'success';
        title: string;
        message: string;
        onConfirm: (() => void) | null;
        confirmText: string;
    }>({
        isOpen: false,
        type: 'info',
        title: '',
        message: '',
        onConfirm: null,
        confirmText: t('common.ok', 'Tamam')
    });

    const handleFormClose = useCallback(() => {
        const exitAction = () => {
            persistActiveRow(id);
            navigate('/siparisler/teklif', { state: { selectedId: id } });
        };

        if (isFormDirty) {
            setAlertDialog({
                isOpen: true,
                type: 'confirm',
                title: t('common.unsaved_changes', 'Kaydedilmemiş Değişiklikler'),
                message: t(
                    'common.unsaved_changes_confirm',
                    'Kaydedilmemiş değişiklikleriniz var. Çıkmak istediğinize emin misiniz?'
                ),
                confirmText: t('common.yes_exit', 'Evet, Çık'),
                onConfirm: exitAction
            });
        } else {
            exitAction();
        }
    }, [isFormDirty, id, navigate, t]);

    useEffect(() => {
        if (!id) {
            setInitialData(null);
            setLoading(false);
            return;
        }

        let active = true;
        setLoading(true);
        satisBelgeleriService
            .getById(Number(id))
            .then((data) => {
                if (!active) return;
                setInitialData(data);
                setLoading(false);
            })
            .catch(() => {
                if (!active) return;
                setAlertDialog({
                    isOpen: true,
                    type: 'error',
                    title: t('common.error', 'Hata'),
                    message: t('sicak_satis.load_details_error', 'Teklif detayları yüklenemedi.'),
                    onConfirm: () => navigate('/siparisler/teklif'),
                    confirmText: t('common.ok', 'Tamam')
                });
                setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [id, navigate, t]);

    if (loading) {
        return (
            <div className="flex-row items-center justify-center p-24 text-secondary">
                {t('common.loading', 'Yükleniyor...')}
            </div>
        );
    }

    return (
        <>
            <SicakSatisTeklifForm
                headerCollapsible={headerCollapsible}
                defaultHeaderCollapsed={defaultHeaderCollapsed}
                initialData={initialData}
                onSuccess={(returnedId?: any) => {
                    const finalId = returnedId || id;
                    persistActiveRow(finalId);
                    navigate('/siparisler/teklif', { state: { selectedId: finalId } });
                }}
                onCancel={handleFormClose}
                onDirtyChange={setIsFormDirty}
            />

            <AlertDialog
                isOpen={alertDialog.isOpen}
                onClose={() => setAlertDialog((prev) => ({ ...prev, isOpen: false }))}
                type={alertDialog.type}
                title={alertDialog.title}
                message={alertDialog.message}
                onConfirm={alertDialog.onConfirm || undefined}
                confirmText={alertDialog.confirmText}
            />
        </>
    );
};

export default SicakSatisTeklifFormPage;
