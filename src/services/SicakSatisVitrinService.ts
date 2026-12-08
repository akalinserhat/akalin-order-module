/**
 * Webakus ERP - Sıcak Satış & Teklif Vitrini API Servisi (SicakSatisVitrinService.ts)
 *
 * Başlıca Sorumlulukları:
 * - Mağaza reyon sırası vitrin verisini (/api/SicakSatisVitrin/reyonlar) çekmek.
 * - Filtreli ve sayfalı tüm ürün kataloğunu (/api/SicakSatisVitrin/katalog) sorgulamak.
 * - Barkod, ürün kodu veya üretici kodu ile birebir ürün (/api/SicakSatisVitrin/barkod) bulmak.
 */

import httpClient from './httpClient';
import {
    SicakSatisVitrinKatalogQuery,
    SicakSatisVitrinKatalogResponseDto,
    SicakSatisVitrinReyonResponseDto,
    SicakSatisVitrinUrunDto
} from '../dtos/SicakSatisVitrinDto';

class SicakSatisVitrinService {
    private readonly baseUrl = '/api/SicakSatisVitrin';

    async getReyonVitrini(depoId?: number | null): Promise<SicakSatisVitrinReyonResponseDto> {
        const params: Record<string, number> = {};
        if (depoId && depoId > 0) {
            params.depoId = depoId;
        }
        const res = await httpClient.get<SicakSatisVitrinReyonResponseDto>(`${this.baseUrl}/reyonlar`, { params });
        return res.data;
    }

    async getKatalog(query: SicakSatisVitrinKatalogQuery): Promise<SicakSatisVitrinKatalogResponseDto> {
        const params: Record<string, string | number | boolean> = {
            sayfa: query.sayfa ?? 1,
            sayfaBoyutu: query.sayfaBoyutu ?? 24,
            siralama: query.siralama ?? 'reyon'
        };

        if (query.depoId && query.depoId > 0) params.depoId = query.depoId;
        if (query.arama && query.arama.trim()) params.arama = query.arama.trim();
        if (query.aramaTipi && query.aramaTipi.trim()) params.aramaTipi = query.aramaTipi.trim();
        if (query.barkod && query.barkod.trim()) params.barkod = query.barkod.trim();
        if (query.grupId && query.grupId > 0) params.grupId = query.grupId;
        if (query.markaId && query.markaId > 0) params.markaId = query.markaId;
        if (query.sadeceStoktakiler) params.sadeceStoktakiler = true;
        if (query.sadeceTeshir) params.sadeceTeshir = true;

        const res = await httpClient.get<SicakSatisVitrinKatalogResponseDto>(`${this.baseUrl}/katalog`, { params });
        return res.data;
    }

    async findByBarkod(kod: string, depoId?: number | null): Promise<SicakSatisVitrinUrunDto | null> {
        const trimmed = kod.trim();
        if (!trimmed) return null;

        const params: Record<string, string | number> = { kod: trimmed };
        if (depoId && depoId > 0) params.depoId = depoId;

        try {
            const res = await httpClient.get<SicakSatisVitrinUrunDto>(`${this.baseUrl}/barkod`, { params });
            return res.data;
        } catch (err: any) {
            if (err?.response?.status === 404) {
                return null;
            }
            throw err;
        }
    }
}

export const sicakSatisVitrinService = new SicakSatisVitrinService();
