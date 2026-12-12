// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "dbb30d07ec",
"at": "2026-12-12T21:15:53+01:00",
"msg": "Egységes ügyfél-levél gomb minden kiküldő ablakban: Nyersanyag átadása (kattintható), fizetős javítás árajánlata (élő előnézet: tételek, gomb, aláírás; a levélben is a Lumos-gomb)"
},
{
"id": "d4e1d45787",
"at": "2026-12-12T21:12:55+01:00",
"msg": "Küldés az ügyfélnek jóváhagyásra: a nyers videólink nem látszik a szövegben; a gomb kompakt és kattintható (jóváhagyó oldal előnézete)"
},
{
"id": "31225efa8e",
"at": "2026-12-12T18:59:49+01:00",
"msg": "pCloud könnyített videóváltozatok szerveroldali lekérése (/api/pcvar)"
},
{
"id": "dd946cd1b9",
"at": "2026-12-12T18:40:32+01:00",
"msg": "Kiküldő ablak: a levél gombja táblázat nélkül (nem esik szét); a belső megjegyzés a levél alatt, külön szürke dobozban"
},
{
"id": "6c33798693",
"at": "2026-12-12T18:37:55+01:00",
"msg": "Kiküldő ablak: a levél gombja nem esik szét"
},
{
"id": "7ec274e147",
"at": "2026-12-12T18:36:38+01:00",
"msg": "Kiküldés jóváhagyásra: a szerkesztő alatt a levél valódi gombja – kattintva a jóváhagyó oldal előnézete nyílik (a nyers link nem látszik)"
},
{
"id": "57f8086808",
"at": "2026-12-12T18:34:29+01:00",
"msg": "Kiküldés az ügyfélnek jóváhagyásra: a szerkesztőben a nyers videólink helyett a jóváhagyó-oldal gomb jelölése látszik (a levélben is a gomb megy ki)"
},
{
"id": "823c1ce870",
"at": "2026-12-12T14:18:19+01:00",
"msg": "Megszakadt / fel nem töltött felvétel ablak: Vissza helyett Törlés (megerősítéssel)"
},
{
"id": "9880f52aec",
"at": "2026-12-12T14:16:12+01:00",
"msg": "Lehetőség ablak: az Értékesítő nem választható – aki felviszi, ő az értékesítő"
},
{
"id": "3a9947c1ba",
"at": "2026-12-12T14:15:05+01:00",
"msg": "Lehetőség ablak: Kapcsolattartó mellett az E-mail (＋ a másodlagoshoz, ami alapból rejtve), Honnan jött? a Telefon mellett"
},
{
"id": "c188a93971",
"at": "2026-12-12T14:13:57+01:00",
"msg": "Beszélgetés rögzítése: „📞🤝 Telefonhívás vagy személyes megbeszélés”"
},
{
"id": "774177fe83",
"at": "2026-12-12T14:13:13+01:00",
"msg": "Lehetőség ablak: Megnevezés és Cég egy sorban; Kapcsolattartó mellett a Honnan jött?"
},
{
"id": "44093d4674",
"at": "2026-12-12T14:09:57+01:00",
"msg": "Felvétel törlése: piros törlés gomb a megerősítő ablakban"
},
{
"id": "30888a6074",
"at": "2026-12-12T14:09:51+01:00",
"msg": "Felvétel törlése: arányos, kis megerősítő ablak (tableten is)"
},
{
"id": "6331af7e13",
"at": "2026-12-12T14:09:22+01:00",
"msg": "Felvétel törlése rögzítés közben: saját művelet (rec-discard) – ütközött a mentett felvételek törlésével"
},
{
"id": "a378090acf",
"at": "2026-12-12T14:08:42+01:00",
"msg": "Beszélgetés rögzítése: érzékenyebb hangszint-sáv (halk beszéd is látszik)"
},
{
"id": "e0abeccdd5",
"at": "2026-12-12T14:07:23+01:00",
"msg": "Értékesítés: a kártyán a kapcsolattartó neve sima szöveg (kattintásra a kártya nyílik)"
},
{
"id": "6f315a369c",
"at": "2026-12-12T14:06:17+01:00",
"msg": "Beszélgetés rögzítése: hangszint-sáv újraépítve (lebegőpontos minták, decibel-skála – halk iPad-mikrofonnál is mozog); Törlés gomb megerősítéssel"
},
{
"id": "4ace384669",
"at": "2026-12-12T14:03:57+01:00",
"msg": "Beszélgetés rögzítése: önbeálló hangszint-sáv (halk iPad-mikrofonnál is látszik a beszéd)"
},
{
"id": "dc4a453265",
"at": "2026-12-12T14:00:47+01:00",
"msg": "Beszélgetés rögzítése: a hangszintmérő a gombnyomáskor feloldott hangkörnyezetet használja (iPad/iPhone/Safari: mozog a sáv), érintésre újraébreszti"
},
{
"id": "c43c822964",
"at": "2026-12-12T13:57:57+01:00",
"msg": "Egymásra nyílt ablakok: az alsó ablak nem átlátszó"
},
{
"id": "4bc8412eec",
"at": "2026-12-12T13:55:18+01:00",
"msg": "Zárolt Alapadatok: a telefonszám és az e-mail másolása, valamint a Névjegy gomb használható marad"
},
{
"id": "4f53561afb",
"at": "2026-12-12T13:53:16+01:00",
"msg": "Ár-lakat: szerződött projektnél a pénzügyi mezők (érték, extrák, értékesítő/jutalék, keret, díjak) zárolva; a fejléc-lakat oldja fel és zárja vissza"
},
{
"id": "e1006c144d",
"at": "2026-12-12T13:37:55+01:00",
"msg": "Kulcs banki feladás: a zárolt Raiffeisen-számla kikerült (beállítás, feladás, kimaradók)"
},
{
"id": "612cbd72db",
"at": "2026-12-12T13:21:27+01:00",
"msg": "Ügyfél-jóváhagyás: a 3. munkanapon emlékeztető pontos határidővel, az 5. munkanap után automatikus elfogadás; „a(z)” helyett mindenhol a kiejtés szerinti névelő (levelek, ablakok, üzenetek)"
},
{
"id": "ebd83830bc",
"at": "2026-12-12T13:02:58+01:00",
"msg": "Díjösszesítő hónapon belüli kiküldésnél: teljesítés a kiküldés napja, válasz- és számlázási határidő attól számítva (+4 / +7 nap)"
},
{
"id": "cd5b4d0468",
"at": "2026-12-12T10:05:54+01:00",
"msg": "Bérkalkulátor: a projekt összegének csúszkája 1 000 Ft-tól (1 000-esével), kis összegnél a bér csúszkája is finomabb lépésű"
},
{
"id": "11631f1564",
"at": "2026-12-12T09:36:57+01:00",
"msg": "Ismétlésbiztos írás az egész appban: kérésazonosító minden íráshoz (egyszer fut le, hálózati hiba után biztonságosan újraküldhető), GET-tel érkező írás POST-ra terelve, READ_RE-ből kikerültek az írások (rawNotify stb.), ügyféldöntések párhuzamos védelme, csúszó munkamenet, önfrissítés visszatéréskor"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
