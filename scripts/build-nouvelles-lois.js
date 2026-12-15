// LES NOUVELLES LOIS, MOIS PAR MOIS — /nouvelles-lois (onglet « Law + »). Repris de DossierQuébec
// (14 déc. 2026, Martin : « fais pareil sur les autres sites dossier »).
//
// data/nouvelles-lois.json est tenu À LA MAIN, à partir du texte de 3e lecture (le texte adopté) publié
// par leg.bc.ca, jamais du projet tel que présenté. Une loi sanctionnée n'est pas toujours en vigueur :
// chaque loi porte ses `etapes`, une date par morceau. `date: null` = « by regulation » : bclaws.gov.bc.ca
// (où paraissent les règlements d'entrée en vigueur) est fermé aux robots, on ne peut donc PAS dire si ce
// règlement a été pris. Ces étapes disent « par règlement » et ne font jamais dire « pas encore en
// vigueur » à la boîte. Le statut se calcule ICI, à chaque build.
import { readFileSync } from 'node:fs';

const MOIS = { fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
const STATUTS = {
  vert: ['En vigueur', 'In force'], jaune: ['En vigueur en partie', 'Partly in force'],
  gris: ['Pas encore en vigueur', 'Not yet in force'], reglement: ['Date fixée par règlement', 'Date set by regulation'],
};
const h = (x) => String(x ?? '').replace(/(\d) (?=\d{3}(?!\d))/g, '$1 ').replace(/ (?=[:;»$?!])/g, ' ').replace(/« /g, '« ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const deux = (fr, en) => `<span class="fr-txt" lang="fr">${fr}</span><span class="en-txt">${en}</span>`;
const date = (iso, l) => {
  const [a, m, j] = iso.split('-').map(Number);
  return l === 'fr' ? `${j === 1 ? '1er' : j} ${MOIS.fr[m - 1]} ${a}` : `${MOIS.en[m - 1]} ${j}, ${a}`;
};
// Aujourd'hui à l'heure de Victoria : le robot tourne sur une machine à l'heure universelle.
const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver' }).format(new Date());

function quand(e, jour) {
  const dit = (l) => {
    const d = e.date && date(e.date, l);
    const debut = !e.date ? (l === 'fr' ? 'Par règlement' : 'By regulation')
      : e.date <= jour ? (l === 'fr' ? `Depuis le ${d}` : `Since ${d}`)
      : (l === 'fr' ? `Le ${d}` : `On ${d}`);
    return `<b>${debut}</b>${e[l] ? `${l === 'fr' ? ' ' : ''}: ${h(e[l])}` : ''}`;
  };
  return `<li class="${e.date && e.date <= jour ? 'nl-fait' : 'nl-avenir'}">${deux(dit('fr'), dit('en'))}</li>`;
}
function statut(l, jour) {
  const faites = l.etapes.filter((e) => e.date && e.date <= jour).length;
  const reglement = l.etapes.some((e) => !e.date);
  if (faites === l.etapes.length) return 'vert';
  if (faites) return 'jaune';
  return reglement && l.etapes.every((e) => !e.date) ? 'reglement' : 'gris';
}

function carte(l, b, jour) {
  const s = statut(l, jour);
  const slug = b ? `${b.num}-${b.legislature}-${b.introSession}` : null;
  // Le texte de 3e lecture : les pages /file/ de leg.bc.ca sont des coquilles vides pour un robot comme pour un lien
  // partagé ; l'API de l'Assemblée sert le texte lui-même (gov14-1.htm → 3rd_read/gov14-3.htm).
  const fichier = (b?.url || '').match(/\/(\d+)(?:st|nd|rd|th)-parliament\/(\d+)(?:st|nd|rd|th)-session\/file\/([a-z]+\d+)-1\.htm/);
  const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
  const adopte = fichier ? `https://api.lims.leg.bc.ca/pdms/ldp/${ordinal(Number(fichier[1]))}${ordinal(Number(fichier[2]))}/3rd_read/${fichier[3]}-3.htm` : b?.url;
  return `      <article class="nl-carte nl-${s}" id="loi-${l.num}">
        <p class="nl-meta"><span class="nl-statut">${deux(...STATUTS[s])}</span></p>
        <h3>${deux(h(l.fr.titre), h(l.en.titre))}</h3>
        <p>${deux(h(l.fr.texte), h(l.en.texte))}</p>
        <ul class="nl-quand">${l.etapes.map((e) => quand(e, jour)).join('')}</ul>
        <p class="nl-liens">${slug ? `<a class="nl-fiche" href="/projets-de-loi/${slug}">${deux(`Projet de loi ${l.num} →`, `Bill ${l.num} →`)}</a>` : ''}${adopte ? `<a href="${adopte}" target="_blank" rel="noopener">${deux('Le texte adopté ↗', 'The text as passed ↗')}</a>` : ''}${(l.sources || []).map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${deux(`${h(s.fr)} ↗`, `${h(s.en)} ↗`)}</a>`).join('')}</p>
        <p class="nl-sanction">${deux(`Sanctionnée le ${date(l.sanction, 'fr')} · ${h(l.chapitre)}`, `Royal Assent on ${date(l.sanction, 'en')} · ${h(l.chapitre)}`)}</p>
      </article>`;
}

// Rend le HTML posé par le repère <!--PRERENDU:nouvellesLois--> de gabarit.html.
export function nouvellesLois(bills) {
  const { lois, verifieLe } = JSON.parse(readFileSync('data/nouvelles-lois.json', 'utf8'));
  const jour = aujourdhui();
  const triees = [...lois].sort((a, b) => (a.sanction < b.sanction ? 1 : a.sanction > b.sanction ? -1 : Number(b.num) - Number(a.num)));
  const parNum = new Map(bills.filter((b) => b.status === 'sanctionne' && /Sanctionné le 2026/.test(b.note || '')).map((b) => [String(b.num), b]));

  // Une loi sanctionnée qui n'est pas dans le fichier : on avertit, sans arrêter la chaîne du jour.
  const connues = new Set(lois.map((l) => String(l.num)));
  for (const b of bills) {
    if (/Sanctionné le 2026/.test(b.note || '') && !connues.has(String(b.num))) console.warn(`⚠ nouvelles lois : le projet de loi ${b.num} (${b.note}) manque dans data/nouvelles-lois.json`);
  }

  const mois = [...new Set(triees.map((l) => l.sanction.slice(0, 7)))];
  const nom = (m, l) => MOIS[l][Number(m.slice(5)) - 1];
  const ancre = (m) => `${MOIS.en[Number(m.slice(5)) - 1].toLowerCase()}-${m.slice(0, 4)}`;
  const maj = (x) => x[0].toUpperCase() + x.slice(1);
  const compte = { vert: 0, jaune: 0, reglement: 0, gris: 0 };
  for (const l of triees) compte[statut(l, jour)]++;
  return `<p class="nl-compte">${Object.entries(compte).filter(([, n]) => n).map(([s, n]) => `<span class="nl-${s}"><b>${n}</b> ${deux(STATUTS[s][0].toLowerCase(), STATUTS[s][1].toLowerCase())}</span>`).join('')}</p>
    <nav class="nl-mois" aria-label="Months">${mois.map((m) => `<a href="#${ancre(m)}">${deux(`${maj(nom(m, 'fr'))} ${m.slice(0, 4)}`, `${nom(m, 'en')} ${m.slice(0, 4)}`)} <small>${triees.filter((l) => l.sanction.startsWith(m)).length}</small></a>`).join('')}</nav>
${mois.map((m) => `    <h2 class="nl-titre" id="${ancre(m)}">${deux(`${maj(nom(m, 'fr'))} ${m.slice(0, 4)}`, `${nom(m, 'en')} ${m.slice(0, 4)}`)}</h2>
    <div class="nl-liste">
${triees.filter((l) => l.sanction.startsWith(m)).map((l) => carte(l, parNum.get(String(l.num)), jour)).join('\n')}
    </div>`).join('\n')}
    <p class="regles-suite">${deux(
    `Sources : le texte adopté en 3e lecture de chaque loi et, au besoin, la loi qu’elle modifie, publiés par l’Assemblée législative (leg.bc.ca), lus le ${date(verifieLe, 'fr')}. « Par règlement » : la loi laisse au gouvernement le soin de fixer la date. Ces règlements paraissent sur BC Laws, que nous ne lisons pas. Les résumés sont rédigés par une IA. Le texte officiel fait toujours foi.`,
    `Sources: the text of each Act as passed at third reading and, where needed, the Act it amends, published by the Legislative Assembly (leg.bc.ca), read on ${date(verifieLe, 'en')}. “By regulation”: the Act lets the government set the date; those regulations are published on BC Laws, which we do not read. Summaries are written by an AI. The official text always prevails.`)}</p>`;
}
