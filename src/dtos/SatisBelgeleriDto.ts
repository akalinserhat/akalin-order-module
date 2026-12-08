import { BaseDto } from '../types';

export interface SicakSatisPosTaksitDto {
    taksitSayisi: number;
    aciklama: string;
    bankaKesintiOrani: number;
    musteriVadeFarkiOrani: number;
    vadeGunu: number;
}

export interface SicakSatisPosCihazDto {
    posCihazId: number;
    posCihazAdi: string;
    bankaId: number;
    bankaAdi: string;
    taksitler: SicakSatisPosTaksitDto[];
}

export interface SicakSatisBaglamDto {
    otomatikNumaraVerilsinMi: boolean;
    varsayilanGecerlilikGunu: number;
    kritikKarOrani: number;
    hedefKarOrani: number;
    yuksekKarOrani: number;
    posCihazlari: SicakSatisPosCihazDto[];
}

export interface SicakSatisUrunMaliyetDto {
    urunId: number;
    urunKodu: string;
    urunAdi: string;
    barkod?: string;
    birimAdi: string;
    kdvOrani: number;
    listeSatisFiyatiKdvDahil: number;
    birimAlisMaliyetiKdvHaric: number;
    alisMaliyetKaynagi: 'AlisFiyatListesi' | 'UrunKarti' | string;
    birimBshFiyatFarki: number;
    birimBshFiyatFarkiKdvDahil?: number;
    bshFiyatFarkiKampanyaIsmi?: string | null;
    satilabilirStokMiktari: number;
    toplamDepoMiktari: number;
    anaResimUrl?: string;
}

export interface SatisTeklifSecenegiKampanyaDto {
    id?: number;
    kampanyaId: number;
    kampanyaKodu: string;
    kampanyaAdi: string;
    kazanilanMusteriIndirimi: number;
    kazanilanFirmaHakEdisKdvDahil: number;
    kazanilanFirmaHakEdisKdvHaric: number;
    hediyeVerilenUrunKartiId?: number | null;
    hediyeKargoSorumlusu?: number | null;
    kuponKodu?: string | null;
}

export interface KampanyaHakedisSatirDto {
    id: number;
    satisBelgesiId: number;
    satisBelgeNo: string;
    satisTarihi: string;
    cariId?: number | null;
    cariUnvan?: string | null;
    kurumsalMi: boolean;
    kampanyaId: number;
    kampanyaKodu: string;
    kampanyaAdi: string;
    kampanyaBelgesiAdi?: string | null;
    kazanilanMusteriIndirimi: number;
    kazanilanFirmaHakEdisKdvDahil: number;
    kazanilanFirmaHakEdisKdvHaric: number;
    hakedisSonTarihi?: string | null;
    kalanGun?: number | null;
    yaklasanSonTarihMi: boolean;
    hakedisYontemi?: number | null;
    hakedisDurumu: number;
    kvkkOnayiVarMi: boolean;
    bshKampanyaKodu?: string | null;
    divaFaturaNo?: string | null;
    faturaTuru?: number | null;
    kuponKodu?: string | null;
    nakliyeMontajTamamlandiMi: boolean;
    nakliyeMontajTarihi?: string | null;
    hakEdisMutabakatYapildiMi: boolean;
    mutabakatTarihi?: string | null;
    mutabakatTutari?: number | null;
    uyumlulukNotu?: string | null;
}

export interface KampanyaHakedisOzetDto {
    toplamKayitSayisi: number;
    toplamKdvHaricHakedis: number;
    toplamKdvDahilHakedis: number;
    mutabakatKapananKdvHaric: number;
    bekleyenKdvHaric: number;
    uyumlulukEksikSayisi: number;
    yaklasanSonTarihSayisi: number;
    nakliyeMontajTamamlananSayisi: number;
    nakliyeMontajOraniYuzde: number;
    yuzde75MahsupRiskiVarMi: boolean;
}

export interface KampanyaHakedisListeSonucuDto {
    ozet: KampanyaHakedisOzetDto;
    satirlar: KampanyaHakedisSatirDto[];
}

export interface SatisBelgeleriDto extends BaseDto {
    belgeNo: string;
    belgeTuru: number;
    belgeTuruAdi: string;
    islemTuru: number;
    islemTuruAdi: string;
    cariId?: number | null;
    cariUnvan?: string | null;
    tarih: string;
    gecerlilikTarihi?: string | null;
    aciklama?: string | null;
    genelToplam?: number | null;
    paraBirimi: string;
    secilenTeklifSecenegiId?: number | null;
    teklifSecenekleri?: any[];
    kalemler?: any[];
    kvkkOnayiVarMi?: boolean;
    bshKampanyaKodu?: string | null;
    divaFaturaNo?: string | null;
    faturaTuru?: number | null;
    aileBakanligiKuponKodu?: string | null;
    eskiyiGetirFormOnayi?: boolean;
}

export interface SatisBelgeleriCreateDto extends Omit<SatisBelgeleriDto, 'id' | 'olusturulmaTarihi' | 'guncellenmeTarihi' | 'silindiMi'> {
    [key: string]: any;
}

export interface SatisBelgeleriUpdateDto extends Partial<SatisBelgeleriCreateDto> {
    id: number;
}
