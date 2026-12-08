/**
 * Webakus ERP - Sıcak Satış & Teklif Sihirbazı Varsayılan Değerler ve Yardımcılar
 * (sicakSatisTeklifDefaultValue.ts)
 *
 * Başlıca Sorumlulukları:
 * - Safha 1 (Ürün Vitrini & Sepete Atma) için başlangıç form ve sepet state'ini üretmek.
 * - Mevcut kayıt düzenlenirken gelen SatisBelgesi verisini sepet satırlarına dönüştürmek
 *   ve sonraki safhalara ait alanları (cari, adres, ek teklif seçenekleri) veri kaybı olmadan korumak.
 * - Vitrin ürününü sepet kalemine çevirmek, sepet toplamlarını hesaplamak ve Türkçe arama
 *   normalizasyonu sağlamak.
 */

import { SicakSatisVitrinUrunDto } from '../dtos/SicakSatisVitrinDto';

export type SicakSatisVitrinMod = 'reyon' | 'katalog';

export interface SicakSatisSepetKalemi {
    id?: number | null;
    urunVeHizmetKartiId: number;
    kod: string;
    ureticiKodu?: string | null;
    barkod?: string | null;
    ad: string;
    markaAdi?: string | null;
    urunGrubuAdi?: string | null;
    birimAdi: string;
    miktar: number;
    kdvOrani: number;
    birimFiyatKdvDahil: number;
    anaResimUrl?: string | null;
    depoId?: number | null;
    magazaStok?: number;
    toplamSatilabilirStok?: number;
    teshirdeMi?: boolean;
    reyonAdi?: string | null;
    iskonto1Oran?: number;
    iskonto1Tutar?: number;
    iskonto2Oran?: number;
    iskonto2Tutar?: number;
    birimAlisMaliyeti?: number;
    birimBshFiyatFarki?: number;
}

export interface SicakSatisSepetOzeti {
    kalemSayisi: number;
    toplamAdet: number;
    kdvHaricToplam: number;
    kdvToplam: number;
    genelToplam: number;
}

export interface SicakSatisTeklifDraftState {
    belgeNo: string;
    tarih: string;
    gecerlilikTarihi: string;
    paraBirimi: string;
    secenekId?: number | null;
    secenekAdi: string;
    kalemler: SicakSatisSepetKalemi[];
}

export const KATALOG_SAYFA_BOYUTU = 24;

const toIsoDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const addDaysIso = (baseIso: string, days: number): string => {
    const d = new Date(baseIso);
    if (Number.isNaN(d.getTime())) {
        const now = new Date();
        now.setDate(now.getDate() + days);
        return toIsoDate(now);
    }
    d.setDate(d.getDate() + days);
    return toIsoDate(d);
};

export const normalizeTurkishSearch = (text?: string | null): string => {
    if (!text) return '';
    return text
        .replace(/İ/g, 'i')
        .replace(/I/g, 'i')
        .replace(/ı/g, 'i')
        .replace(/Ç/g, 'c')
        .replace(/ç/g, 'c')
        .replace(/Ğ/g, 'g')
        .replace(/ğ/g, 'g')
        .replace(/Ö/g, 'o')
        .replace(/ö/g, 'o')
        .replace(/Ş/g, 's')
        .replace(/ş/g, 's')
        .replace(/Ü/g, 'u')
        .replace(/ü/g, 'u')
        .toLowerCase()
        .trim();
};

export const formatMoneyTr = (value: number): string => {
    return (Number.isFinite(value) ? value : 0).toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
};

export const formatQtyTr = (value: number): string => {
    const num = Number.isFinite(value) ? value : 0;
    return Number.isInteger(num)
        ? num.toLocaleString('tr-TR')
        : num.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
};

const mapServerKalemToSepet = (k: any): SicakSatisSepetKalemi => {
    const miktar = Math.max(1, Number(k.miktar || 1));
    const kdvOrani = Number(k.kdvOrani ?? 20);
    const kdvDahilTutar = Number(k.kdvDahilTutar || 0);
    const listeFiyati = Number(k.listeFiyati || 0);
    const kdvHaricFiyat = Number(k.kdvHaricFiyat || 0);

    let birimFiyatKdvDahil = listeFiyati;
    if (birimFiyatKdvDahil <= 0 && kdvDahilTutar > 0) {
        birimFiyatKdvDahil = Math.round((kdvDahilTutar / miktar) * 100) / 100;
    } else if (birimFiyatKdvDahil <= 0 && kdvHaricFiyat > 0) {
        birimFiyatKdvDahil = Math.round(kdvHaricFiyat * (1 + kdvOrani / 100) * 100) / 100;
    }

    return {
        id: k.id ?? null,
        urunVeHizmetKartiId: Number(k.urunVeHizmetKartiId),
        kod: k.urunVeHizmetKodu || '',
        barkod: k.barkod ?? null,
        ad: k.urunVeHizmetAdi || '',
        birimAdi: k.birimAdi || 'Adet',
        miktar,
        kdvOrani,
        birimFiyatKdvDahil,
        depoId: k.depoId ?? null,
        iskonto1Oran: Number(k.iskonto1Oran || 0),
        iskonto1Tutar: Number(k.iskonto1Tutar || 0),
        iskonto2Oran: Number(k.iskonto2Oran || 0),
        iskonto2Tutar: Number(k.iskonto2Tutar || 0),
        birimAlisMaliyeti: Number(k.birimAlisMaliyeti || 0),
        birimBshFiyatFarki: Number(k.birimBshFiyatFarki || 0)
    };
};

export const getSicakSatisTeklifDefaultValues = (
    initialData?: any,
    varsayilanGecerlilikGunu: number = 7,
    varsayilanSepetAdi: string = 'Sepet 1'
): SicakSatisTeklifDraftState => {
    const todayIso = toIsoDate(new Date());

    if (!initialData) {
        return {
            belgeNo: '',
            tarih: todayIso,
            gecerlilikTarihi: addDaysIso(todayIso, varsayilanGecerlilikGunu),
            paraBirimi: 'TRY',
            secenekId: null,
            secenekAdi: varsayilanSepetAdi,
            kalemler: []
        };
    }

    const secenekler = Array.isArray(initialData.teklifSecenekleri) ? initialData.teklifSecenekleri : [];
    const activeSecenek =
        secenekler.find((s: any) => s.id === initialData.secilenTeklifSecenegiId) || secenekler[0] || null;

    const rawKalemler = activeSecenek?.kalemler?.length
        ? activeSecenek.kalemler
        : Array.isArray(initialData.kalemler)
            ? initialData.kalemler
            : [];

    const tarihIso = initialData.tarih ? String(initialData.tarih).slice(0, 10) : todayIso;
    const gecerlilikIso = initialData.gecerlilikTarihi
        ? String(initialData.gecerlilikTarihi).slice(0, 10)
        : addDaysIso(tarihIso, varsayilanGecerlilikGunu);

    return {
        belgeNo: initialData.belgeNo || '',
        tarih: tarihIso,
        gecerlilikTarihi: gecerlilikIso,
        paraBirimi: initialData.paraBirimi || 'TRY',
        secenekId: activeSecenek?.id ?? null,
        secenekAdi: activeSecenek?.secenekAdi || varsayilanSepetAdi,
        kalemler: rawKalemler.map(mapServerKalemToSepet)
    };
};

export const mapVitrinUrunToSepetKalemi = (
    urun: SicakSatisVitrinUrunDto,
    depoId?: number | null,
    miktar: number = 1
): SicakSatisSepetKalemi => ({
    id: null,
    urunVeHizmetKartiId: urun.urunId,
    kod: urun.kod,
    ureticiKodu: urun.ureticiKodu ?? null,
    barkod: urun.barkod ?? null,
    ad: urun.ad,
    markaAdi: urun.markaAdi ?? null,
    urunGrubuAdi: urun.urunGrubuAdi ?? null,
    birimAdi: urun.birimAdi || 'Adet',
    miktar: Math.max(1, miktar),
    kdvOrani: Number(urun.kdvOrani ?? 20),
    birimFiyatKdvDahil: Number(urun.listeFiyatiKdvDahil || 0),
    anaResimUrl: urun.anaResimUrl ?? null,
    depoId: depoId ?? null,
    magazaStok: urun.magazaStok,
    toplamSatilabilirStok: urun.toplamSatilabilirStok,
    teshirdeMi: urun.teshirdeMi,
    reyonAdi: urun.reyonAdi ?? null
});

export const calculateSepetTotals = (kalemler: SicakSatisSepetKalemi[]): SicakSatisSepetOzeti => {
    let toplamAdet = 0;
    let kdvHaricToplam = 0;
    let genelToplam = 0;

    for (const k of kalemler) {
        const miktar = Math.max(0, Number(k.miktar || 0));
        const birimDahil = Math.max(0, Number(k.birimFiyatKdvDahil || 0));
        const kdvOrani = Math.max(0, Number(k.kdvOrani ?? 20));
        const satirDahil = Math.round(birimDahil * miktar * 100) / 100;
        const satirHaric = kdvOrani > 0 ? satirDahil / (1 + kdvOrani / 100) : satirDahil;

        toplamAdet += miktar;
        genelToplam += satirDahil;
        kdvHaricToplam += satirHaric;
    }

    const roundedGenel = Math.round(genelToplam * 100) / 100;
    const roundedHaric = Math.round(kdvHaricToplam * 100) / 100;
    const roundedKdv = Math.round((roundedGenel - roundedHaric) * 100) / 100;

    return {
        kalemSayisi: kalemler.length,
        toplamAdet,
        kdvHaricToplam: roundedHaric,
        kdvToplam: roundedKdv,
        genelToplam: roundedGenel
    };
};

const toServerKalemPayload = (k: SicakSatisSepetKalemi, fallbackDepoId?: number | null) => {
    const kdvOrani = Math.max(0, Number(k.kdvOrani ?? 20));
    const listeFiyati = Math.max(0, Number(k.birimFiyatKdvDahil || 0));
    const kdvHaricFiyat =
        kdvOrani > 0 ? Math.round((listeFiyati / (1 + kdvOrani / 100)) * 10000) / 10000 : listeFiyati;

    return {
        id: k.id ?? null,
        urunVeHizmetKartiId: k.urunVeHizmetKartiId,
        miktar: Math.max(1, Number(k.miktar || 1)),
        listeFiyati,
        kdvOrani,
        kdvHaricFiyat,
        iskonto1Oran: Number(k.iskonto1Oran || 0),
        iskonto1Tutar: Number(k.iskonto1Tutar || 0),
        iskonto2Oran: Number(k.iskonto2Oran || 0),
        iskonto2Tutar: Number(k.iskonto2Tutar || 0),
        valorTarihi: null,
        depoId: k.depoId ?? fallbackDepoId ?? null,
        kargoFirmasiId: null,
        teslimTarihi: null,
        birimAlisMaliyeti: Number(k.birimAlisMaliyeti || 0),
        birimBshFiyatFarki: Number(k.birimBshFiyatFarki || 0)
    };
};

/**
 * Mevcut teklifin henüz Safha 1 arayüzünde yer almayan alanlarını (cari, teslimat, fatura,
 * diğer teklif seçenekleri) koruyarak SatisBelgesiCreateDto / UpdateDto payload'ı oluşturur.
 */
export const buildSicakSatisDraftPayload = (
    draft: SicakSatisTeklifDraftState,
    ozet: SicakSatisSepetOzeti,
    selectedDepoId?: number | null,
    initialData?: any
) => {
    const kalemPayloads = draft.kalemler.map((k) => toServerKalemPayload(k, selectedDepoId));

    const existingSecenekler = Array.isArray(initialData?.teklifSecenekleri)
        ? initialData.teklifSecenekleri
        : [];
    const primaryExisting =
        existingSecenekler.find((s: any) => s.id === draft.secenekId) || existingSecenekler[0] || null;

    const primarySecenekPayload = {
        id: primaryExisting?.id ?? null,
        secenekAdi: draft.secenekAdi,
        siraNo: primaryExisting?.siraNo ?? 1,
        uygulananKampanyaId: primaryExisting?.uygulananKampanyaId ?? null,
        uygulananKampanyaAdi: primaryExisting?.uygulananKampanyaAdi ?? null,
        kampanyaIndirimTutari: Number(primaryExisting?.kampanyaIndirimTutari || 0),
        kampanyaFirmaHakEdisTutari: Number(primaryExisting?.kampanyaFirmaHakEdisTutari || 0),
        ekPazarlikIndirimTutari: Number(primaryExisting?.ekPazarlikIndirimTutari || 0),
        odemeTuru: primaryExisting?.odemeTuru ?? 1,
        secilenPosCihazId: primaryExisting?.secilenPosCihazId ?? null,
        secilenPosCihazAdi: primaryExisting?.secilenPosCihazAdi ?? null,
        secilenTaksitSayisi: primaryExisting?.secilenTaksitSayisi ?? 1,
        musteriVadeFarkiOrani: Number(primaryExisting?.musteriVadeFarkiOrani || 0),
        musteriVadeFarkiTutari: Number(primaryExisting?.musteriVadeFarkiTutari || 0),
        bankaKesintiOrani: Number(primaryExisting?.bankaKesintiOrani || 0),
        bankaKesintiTutari: Number(primaryExisting?.bankaKesintiTutari || 0),
        listeToplam: ozet.genelToplam,
        satirIskontoToplam: Number(primaryExisting?.satirIskontoToplam || 0),
        netSatisToplam: ozet.genelToplam,
        musteriOdemeToplam: ozet.genelToplam,
        toplamAlisMaliyeti: Number(primaryExisting?.toplamAlisMaliyeti || 0),
        toplamBshFiyatFarki: Number(primaryExisting?.toplamBshFiyatFarki || 0),
        netKarTutari: Number(primaryExisting?.netKarTutari || 0),
        netKarOrani: Number(primaryExisting?.netKarOrani || 0),
        kalemler: kalemPayloads,
        uygulananKampanyalar: primaryExisting?.uygulananKampanyalar ?? []
    };

    const otherSecenekler = existingSecenekler
        .filter((s: any) => !primaryExisting || s.id !== primaryExisting.id)
        .map((s: any, idx: number) => ({
            id: s.id ?? null,
            secenekAdi: s.secenekAdi,
            siraNo: s.siraNo ?? idx + 2,
            uygulananKampanyaId: s.uygulananKampanyaId ?? null,
            uygulananKampanyaAdi: s.uygulananKampanyaAdi ?? null,
            kampanyaIndirimTutari: Number(s.kampanyaIndirimTutari || 0),
            kampanyaFirmaHakEdisTutari: Number(s.kampanyaFirmaHakEdisTutari || 0),
            ekPazarlikIndirimTutari: Number(s.ekPazarlikIndirimTutari || 0),
            odemeTuru: s.odemeTuru ?? 1,
            secilenPosCihazId: s.secilenPosCihazId ?? null,
            secilenPosCihazAdi: s.secilenPosCihazAdi ?? null,
            secilenTaksitSayisi: s.secilenTaksitSayisi ?? 1,
            musteriVadeFarkiOrani: Number(s.musteriVadeFarkiOrani || 0),
            musteriVadeFarkiTutari: Number(s.musteriVadeFarkiTutari || 0),
            bankaKesintiOrani: Number(s.bankaKesintiOrani || 0),
            bankaKesintiTutari: Number(s.bankaKesintiTutari || 0),
            listeToplam: Number(s.listeToplam || 0),
            satirIskontoToplam: Number(s.satirIskontoToplam || 0),
            netSatisToplam: Number(s.netSatisToplam || 0),
            musteriOdemeToplam: Number(s.musteriOdemeToplam || 0),
            toplamAlisMaliyeti: Number(s.toplamAlisMaliyeti || 0),
            toplamBshFiyatFarki: Number(s.toplamBshFiyatFarki || 0),
            netKarTutari: Number(s.netKarTutari || 0),
            netKarOrani: Number(s.netKarOrani || 0),
            kalemler: Array.isArray(s.kalemler)
                ? s.kalemler.map((k: any) => toServerKalemPayload(mapServerKalemToSepet(k), k.depoId))
                : [],
            uygulananKampanyalar: s.uygulananKampanyalar ?? []
        }));

    return {
        cariId: initialData?.cariId ?? null,
        islemTuru: initialData?.islemTuru ?? 1,
        belgeNo: draft.belgeNo || null,
        tarih: draft.tarih ? `${draft.tarih}T00:00:00Z` : new Date().toISOString(),
        gecerlilikTarihi: draft.gecerlilikTarihi ? `${draft.gecerlilikTarihi}T23:59:59Z` : null,
        aciklama: initialData?.aciklama ?? null,
        disSistemId: initialData?.disSistemId ?? null,
        siparisNotu: initialData?.siparisNotu ?? null,
        paraBirimi: draft.paraBirimi || 'TRY',
        faturaUnvan: initialData?.faturaUnvan ?? null,
        vergiDairesi: initialData?.vergiDairesi ?? null,
        vergiNo: initialData?.vergiNo ?? null,
        faturaAdresiId: initialData?.faturaAdresiId ?? null,
        teslimAlacakKisi: initialData?.teslimAlacakKisi ?? null,
        nakliyeTelefon: initialData?.nakliyeTelefon ?? null,
        sevkAdresiId: initialData?.sevkAdresiId ?? null,
        faturaAdresMetni: initialData?.faturaAdresMetni ?? null,
        sevkAdresMetni: initialData?.sevkAdresMetni ?? null,
        faturaAdresDetay: null,
        sevkAdresDetay: null,
        iskonto1Oran: Number(initialData?.iskonto1Oran || 0),
        iskonto2Oran: Number(initialData?.iskonto2Oran || 0),
        kalemler: kalemPayloads,
        teklifSecenekleri: [primarySecenekPayload, ...otherSecenekler],
        kvkkOnayiVarMi: Boolean(initialData?.kvkkOnayiVarMi),
        bshKampanyaKodu: initialData?.bshKampanyaKodu ?? null,
        divaFaturaNo: initialData?.divaFaturaNo ?? null,
        faturaTuru: initialData?.faturaTuru ?? null,
        aileBakanligiKuponKodu: initialData?.aileBakanligiKuponKodu ?? null,
        eskiyiGetirFormOnayi: Boolean(initialData?.eskiyiGetirFormOnayi)
    };
};
