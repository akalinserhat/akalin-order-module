/**
 * Webakus ERP - Kampanya Hakediş Uyumluluk & Mutabakat Takip Servisi (KampanyaHakedisService.ts)
 */
import httpClient from './httpClient';
import {
    KampanyaHakedisListeSonucuDto,
    KampanyaHakedisSatirDto
} from '../dtos/SatisBelgeleriDto';

export interface KampanyaHakedisFilterParams {
    durum?: number;
    sadeceYaklasanlar?: boolean;
    sadeceUyumlulukEksikler?: boolean;
    arama?: string;
    baslangicTarihi?: string;
    bitisTarihi?: string;
}

export interface KampanyaHakedisUyumlulukGuncelleDto {
    kvkkOnayiVarMi: boolean;
    bshKampanyaKodu?: string | null;
    divaFaturaNo?: string | null;
    faturaTuru?: number | null;
    nakliyeMontajTamamlandiMi: boolean;
    nakliyeMontajTarihi?: string | null;
    uyumlulukNotu?: string | null;
}

export interface KampanyaHakedisMutabakatKapatDto {
    kullanimIdleri: number[];
    mutabakatTarihi?: string;
    mutabakatTutari?: number;
}

class KampanyaHakedisService {
    private readonly basePath = '/api/KampanyaHakedisler';

    async getList(params?: KampanyaHakedisFilterParams): Promise<KampanyaHakedisListeSonucuDto> {
        const res = await httpClient.get<KampanyaHakedisListeSonucuDto>(this.basePath, { params });
        return res.data;
    }

    async uyumlulukGuncelle(id: number, dto: KampanyaHakedisUyumlulukGuncelleDto): Promise<KampanyaHakedisSatirDto> {
        const res = await httpClient.put<KampanyaHakedisSatirDto>(`${this.basePath}/${id}/uyumluluk`, dto);
        return res.data;
    }

    async mutabakatKapat(dto: KampanyaHakedisMutabakatKapatDto): Promise<{ guncellenenSayisi: number }> {
        const res = await httpClient.post<{ guncellenenSayisi: number }>(`${this.basePath}/mutabakat-kapat`, dto);
        return res.data;
    }
}

export const kampanyaHakedisService = new KampanyaHakedisService();
