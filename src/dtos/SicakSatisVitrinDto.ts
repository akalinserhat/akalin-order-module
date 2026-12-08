/**
 * Webakus ERP - Sıcak Satış & Teklif Vitrini DTO Tanımları (SicakSatisVitrinDto.ts)
 *
 * Başlıca Sorumlulukları:
 * - Backend SicakSatisVitrinController uç noktalarının (reyonlar, katalog, barkod)
 *   istek ve yanıt veri sözleşmelerini tip güvenli olarak tanımlamak.
 */

export interface SicakSatisFiltreSecenekDto {
    id: number;
    ad: string;
}

export interface SicakSatisMagazaDto {
    id: number;
    kod: string;
    ad: string;
    tur: number;
    turAdi: string;
    reyonSayisi: number;
    urunSayisi: number;
}

export interface SicakSatisVitrinUrunDto {
    urunId: number;
    kod: string;
    ureticiKodu?: string | null;
    barkod?: string | null;
    ad: string;
    markaId?: number | null;
    markaAdi?: string | null;
    urunGrubuId: number;
    urunGrubuAdi?: string | null;
    birimAdi: string;
    kdvOrani: number;
    listeFiyatiKdvDahil: number;
    paraBirimi: string;
    anaResimUrl?: string | null;
    magazaStok: number;
    magazaDepoStok: number;
    toplamSatilabilirStok: number;
    toplamDepoStok: number;
    teshirdeMi: boolean;
    tedarikDurumu: number;
    reyonUrunId?: number | null;
    reyonId?: number | null;
    reyonAdi?: string | null;
    reyonDetayId?: number | null;
    reyonDetayAdi?: string | null;
    reyonSiraNo?: number | null;
    urunTuru: number;
}

export interface SicakSatisVitrinReyonDetayDto {
    id: number;
    ad?: string | null;
    yon?: number | null;
    yonAdi?: string | null;
    kat?: number | null;
    kapasite?: number | null;
    siraNo: number;
    urunSayisi: number;
}

export interface SicakSatisVitrinReyonDto {
    id: number;
    ad: string;
    konum?: number | null;
    konumAdi?: string | null;
    kat?: number | null;
    rafKati?: number | null;
    bolge?: string | null;
    kapasite?: number | null;
    siraNo: number;
    urunGrubuIds: number[];
    detaylar: SicakSatisVitrinReyonDetayDto[];
    urunler: SicakSatisVitrinUrunDto[];
}

export interface SicakSatisVitrinReyonResponseDto {
    magazalar: SicakSatisMagazaDto[];
    seciliDepoId?: number | null;
    reyonlar: SicakSatisVitrinReyonDto[];
    gruplar: SicakSatisFiltreSecenekDto[];
    markalar: SicakSatisFiltreSecenekDto[];
    toplamReyonUrunSayisi: number;
}

export interface SicakSatisVitrinKatalogQuery {
    depoId?: number | null;
    arama?: string;
    aramaTipi?: string;
    barkod?: string;
    grupId?: number | null;
    markaId?: number | null;
    sadeceStoktakiler?: boolean;
    sadeceTeshir?: boolean;
    siralama?: SicakSatisKatalogSiralama;
    sayfa?: number;
    sayfaBoyutu?: number;
}

export type SicakSatisKatalogSiralama =
    | 'reyon'
    | 'ad_artan'
    | 'ad_azalan'
    | 'fiyat_artan'
    | 'fiyat_azalan'
    | 'yeni';

export interface SicakSatisVitrinKatalogResponseDto {
    items: SicakSatisVitrinUrunDto[];
    totalCount: number;
    sayfa: number;
    sayfaBoyutu: number;
}
