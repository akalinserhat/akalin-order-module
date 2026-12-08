/**
 * @akalin/order_module
 * Webakus ERP ekosistemi için bağımsız, yeniden kullanılabilir Sipariş Yönetimi ve Sıcak Satış/Teklif Modülü.
 */

import { createOrderModule } from './createOrderModule';

export * from './createOrderModule';
export { createOrderModule } from './createOrderModule';

export const SiparisYonetimiModule = createOrderModule();
export default SiparisYonetimiModule;

// Adapter & Servis Context
export * from './adapters/OrderServiceContext';

// Tipler ve DTO'lar
export * from './types';
export * from './definitions/entities';
export * from './dtos/SatisBelgeleriDto';
export * from './dtos/SicakSatisVitrinDto';

// Servisler
export { BaseService } from './services/BaseService';
export { default as httpClient } from './services/httpClient';
export * from './services/SatisBelgeleriService';
export * from './services/SicakSatisVitrinService';

// Varsayılan Değerler (Defaults)
export * from './defaults/sicakSatisTeklifDefaultValue';
export * from './defaults/siparisDefaultValue';

// Doğrulayıcılar (Validators)
export * from './validators/sicakSatisTeklifValidation';
export * from './validators/siparisValidation';

// Hook'lar
export * from './hooks/useSicakSatisTeklifAutoFocus';
export * from './hooks/useSiparisActionMenu';
export * from './hooks/useSiparisAutoFocus';
export * from './hooks/useHeaderCollapsible';

// Yardımcı Fonksiyonlar (Utils)
export * from './utils/currencyUtils';
export * from './utils/belgeUtils';

// Bileşenler ve Sayfalar
export { default as SiparisForm } from './components/SiparisForm';
export { default as SiparisSeciciList, SiparisSeciciModal, type SiparisSeciciListProps, type SiparisSeciciModalProps } from './components/SiparisSeciciList';
export { default as SicakSatisTeklifForm } from './components/SicakSatisTeklifForm';
export { default as SicakSatisVitrinToolbar } from './components/sicakSatis/SicakSatisVitrinToolbar';
export { default as SicakSatisReyonNavigator } from './components/sicakSatis/SicakSatisReyonNavigator';
export { default as SicakSatisUrunCard } from './components/sicakSatis/SicakSatisUrunCard';
export { default as SicakSatisSepetDrawer } from './components/sicakSatis/SicakSatisSepetDrawer';
export { default as SicakSatisSepetFooterBar } from './components/sicakSatis/SicakSatisSepetFooterBar';
export { default as SiparisKampanyaAnalizModal } from './components/SiparisKampanyaAnalizModal';

export { default as SiparislerPage } from './pages/Siparisler';
export { default as SiparisFormPage } from './pages/SiparisFormPage';
export { default as SicakSatisTeklifFormPage } from './pages/SicakSatisTeklifFormPage';
